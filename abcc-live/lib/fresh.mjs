// The site went back to a blank page on 1 January 2027. Everything from before is still in the
// first store and nothing writes to it any more. What people paid for, and what was sent in,
// comes across the first time it's asked for; accounts, albums, numbers and posts start empty.
import crypto from 'node:crypto';
import { netlifyStore, verifyToken } from './core.mjs';
import { promisify } from 'node:util';
import { json, str, routeOf, asker, update, allow } from './shared.mjs';

const CARRIED = /^(signingKey$|lic:|badge:|handle:|seats:|(founder|artist|guardian)Counter$|codes:index$|code:|codeused:|contact:list$|guardian:applications$|artist:applications$|artist:art:|blocked:|appeals$|analytics:log$)/;
export function freshStart(now, before) {
  const get = async (k) => {
    const here = await now.get(k);
    if (here || !CARRIED.test(k)) return here;
    const old = await before.get(k);
    if (!old) return null;
    await now.put(k, old.value, { ifNew: true }); // if someone else brought it over first, theirs stands
    return now.get(k);
  };
  return { get, put: async (k, v, o = {}) => (o.ifNew && CARRIED.test(k) && await get(k) ? false : now.put(k, v, o)) };
}
export async function siteStore() {
  const { getStore } = await import('@netlify/blobs');
  const s = getStore({ name: 'abcc-2027', consistency: 'strong' });
  return freshStart({
    async get(k) { const r = await s.getWithMetadata(k, { type: 'json', consistency: 'strong' }); return r ? { value: r.data, etag: r.etag } : null; },
    async put(k, v, { ifNew, ifMatch } = {}) { return !!(await s.setJSON(k, v, { ...(ifNew ? { onlyIfNew: true } : {}), ...(ifMatch ? { onlyIfMatch: ifMatch } : {}) })).modified; },
  }, await netlifyStore());
}

// Number 1 is kept for the site owner (Founder number 1) and pressed for real at the moment he chose:
// 20:27:01.01 in Brisbane on 01/01/2027. He loads the album beforehand and it waits; netlify/functions/
// moment-press.mjs watches the clock and presses it. The stamp is read off the clock as it's pressed, never
// typed in, so if anything ran late it would say so. Until then nobody else is given a number, so this really is
// the first; anything pressed earlier in the day gets its number, and its real time, straight afterwards.
export const MOMENT = Date.UTC(2027, 0, 1, 10, 27, 1, 10);
const isHash = (v) => /^[0-9a-f]{64}$/.test(v), seenKey = (w) => 'h:' + w.licId + ':' + w.albumHash;

export async function pressFirst(store, moment = MOMENT) {
  const sleep = (ms) => new Promise((z) => setTimeout(z, ms));
  while (moment - Date.now() > 1500) await sleep(Math.min(20000, moment - Date.now() - 1400));
  const w = (await store.get('first:waiting'))?.value, keys = await store.get('signingKey'), taken = await store.get('mint:1');
  if (!keys) return null;
  while (Date.now() < moment - 25) await sleep(5);
  while (Date.now() < moment); // the last few hundredths are counted without a pause
  const ts = Date.now();
  await begin(store, ts); // the owner's membership and account start at the same press
  if (!w || taken) return null;
  if (!(await store.put('mint:1', { ...w, ts }, { ifNew: true }))) return null;
  await store.put('mintCounter', { n: 1, ts }, { ifNew: true });
  return ts;
}
const scrypt = promisify(crypto.scrypt), sha = (v) => crypto.createHash('sha256').update(v).digest('hex');
// The sign-up he filled in beforehand becomes a real account now, and not before.
async function begin(store, ts) {
  await store.put('owner:joined', { ts }, { ifNew: true });
  const up = (await store.get('first:signup'))?.value;
  if (!up) return;
  await store.put(up.key, { ...up.acct, created: (await store.get('owner:joined')).value.ts }, { ifNew: true });
  await store.put('licowner:' + up.licId, { key: up.key }, { ifNew: true });
}
async function signUp(store, lic, d) {
  const name = str(d.name, 40).replace(/\s+/g, ' '), password = String(d.password || '');
  if (!/^[\p{L}\p{N}][\p{L}\p{N} _.'-]{1,39}$/u.test(name)) return json({ error: 'Pick a name of 2 to 40 letters or numbers.', field: 'name' }, 400);
  if (password.length < 8 || password.length > 200) return json({ error: 'Use at least 8 characters for the password.', field: 'password' }, 400);
  const key = 'acct:' + sha(name.toLowerCase());
  if (await store.get(key)) return json({ error: 'That name is taken. Try another.', field: 'name' }, 409);
  const salt = crypto.randomBytes(16).toString('hex'), token = crypto.randomBytes(32).toString('hex');
  const recovery = crypto.randomBytes(10).toString('hex').toUpperCase().match(/.{4}/g).join('-');
  const acct = { name, salt, hash: (await scrypt(password, salt, 32)).toString('hex'), recovery: sha(recovery), ver: 1, license: d.license };
  await store.put('sess:' + sha(token), { key, ver: 1, ts: Date.now() }, { ifNew: true }); // opens nothing until the account exists
  await update(store, 'first:signup', null, () => ({ key, acct, licId: lic.id }));
  return json({ ok: true, name, token, recovery });
}
function sign(keys, payload) {
  const body = Buffer.from(JSON.stringify(payload));
  return body.toString('base64url') + '.' + crypto.sign('sha256', body, { key: crypto.createPrivateKey(keys.value.privatePem), dsaEncoding: 'ieee-p1363' }).toString('base64url');
}
export function withFirst(core, { store, moment = MOMENT }) {
  async function handle(req, ip) {
    const route = routeOf(req);
    if (req.method === 'GET' && route === 'first') {
      const done = (await store.get('mint:1'))?.value;
      return json({ at: moment, now: Date.now(), loaded: !!(await store.get('first:waiting')), signedUp: !!(await store.get('first:signup')), pressedAt: done ? done.ts : null, joinedAt: (await store.get('owner:joined'))?.value.ts || null });
    }
    if (req.method === 'POST' && route === 'first-owner') { // a phone that has lost Founder number 1 gets it back with the dashboard login
      if (!(await allow(store, 'owner:' + ip, 8, 15 * 60 * 1000))) return json({ error: 'Too many tries. Wait 15 minutes and try again.' }, 429);
      const d = await req.json().catch(() => ({})), ok = await asker(core, req, ip)('dev-contacts', 'POST', { u: d.u, p: d.p });
      if (!ok.ok) return json({ error: "That dashboard login isn't right." }, 401);
      await asker(core, req, ip)('pubkey', 'GET');
      return json({ license: sign(await store.get('signingKey'), { v: 1, kind: 'license', id: crypto.randomBytes(8).toString('hex'), tier: 'founder', founderNo: 1, issued: Date.now() }) });
    }
    if (req.method === 'POST' && route === 'first-signup') {
      const d = await req.json().catch(() => ({})), keys = await store.get('signingKey'), lic = keys && d.license ? verifyToken(keys.value.publicJwk, d.license) : null;
      if (!lic || lic.kind !== 'license' || lic.founderNo !== 1) return json({ error: 'This is for Founder number 1.' }, 403);
      if (Date.now() > moment - 1500 || await store.get('owner:joined')) return json({ error: 'The moment has passed. Make the account under You instead.' }, 409);
      const open = await asker(core, req, ip)('status', 'GET'); if (!open.ok) return open;
      return signUp(store, lic, d);
    }
    if (req.method !== 'POST' || route !== 'mint') return core.handle(req, ip);
    const d = await req.clone().json().catch(() => ({})), keys = await store.get('signingKey'), { albumHash } = d;
    const lic = keys && d.license ? verifyToken(keys.value.publicJwk, d.license) : null;
    if (!lic || lic.kind !== 'license') return core.handle(req, ip);
    const pass = async () => { if (Date.now() < moment) return json({ hold: true, at: moment }, 425); await store.put('mintCounter', { n: 1, ts: 0 }, { ifNew: true }); return core.handle(req, ip); };
    if (lic.founderNo !== 1 || !isHash(albumHash) || await store.get(seenKey({ licId: lic.id, albumHash }))) return pass();
    const open = await asker(core, req, ip)('status', 'GET'); if (!open.ok) return open; // locked out
    const me = { licId: lic.id, albumHash };
    let first = (await store.get('mint:1'))?.value, waiting = (await store.get('first:waiting'))?.value;
    if (!first) {
      // the latest album he loads is the one that waits; one that was only asking after itself never takes the place
      if (Date.now() < moment && !d.check) waiting = await update(store, 'first:waiting', null, () => me);
      if (waiting && waiting.albumHash !== albumHash) return pass();
      if (Date.now() < moment) return waiting ? json({ waiting: true, at: moment, now: Date.now() }, 425) : pass();
      await store.put('mint:1', { ...me, ts: Date.now() }, { ifNew: true }); // after the moment: the time it really is
      first = (await store.get('mint:1')).value; await begin(store, first.ts);
    }
    if (first.albumHash !== albumHash) return pass();
    await store.put('mintCounter', { n: 1, ts: first.ts }, { ifNew: true });
    const receipt = sign(keys, { v: 1, kind: 'receipt', ts: first.ts, mint: 1, albumHash, first100: true, founder: true, founderNo: 1 });
    await store.put(seenKey(me), { receipt, mint: 1 }, { ifNew: true });
    return json({ receipt });
  }
  return { handle };
}
