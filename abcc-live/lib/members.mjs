// Member accounts and access codes. An account keeps a person's membership so
// they can sign in on another phone and get it back. Albums stay on the device.
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { verifyToken } from './core.mjs';
import { json, str, routeOf, update, asker, allow } from './shared.mjs';

const scrypt = promisify(crypto.scrypt);
const RANK = { lifetime: 1, founder: 2, artist: 3, guardian: 4 };
// What each kind of dashboard code opens. Each code works for one person,
// except beta_tester, which can be shared until it's switched off.
const CODE_TIER = { full_access: 'founder', founder_access: 'founder', artist_access: 'artist', guardian_access: 'guardian', lifetime_access: 'lifetime', beta_tester: 'lifetime' };
const SHARED = ['beta_tester'];
const sha = (v) => crypto.createHash('sha256').update(v).digest('hex');
const QUARTER = 15 * 60 * 1000;

export function withMembers(core, { store }) {
  const hash = async (secret, salt) => (await scrypt(secret, salt, 32)).toString('hex');
  const same = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
  const acctKey = (name) => 'acct:' + sha(name.toLowerCase());

  async function readLicence(token) {
    const keys = await store.get('signingKey');
    const p = keys && token ? verifyToken(keys.value.publicJwk, token) : null;
    return p && p.kind === 'license' && RANK[p.tier] ? p : null;
  }
  async function signLicence(payload) {
    const key = crypto.createPrivateKey((await store.get('signingKey')).value.privatePem);
    const body = Buffer.from(JSON.stringify(payload));
    return body.toString('base64url') + '.' + crypto.sign('sha256', body, { key, dsaEncoding: 'ieee-p1363' }).toString('base64url');
  }
  async function openSession(key, ver) {
    const token = crypto.randomBytes(32).toString('hex');
    await store.put('sess:' + sha(token), { key, ver, ts: Date.now() }, { ifNew: true });
    return token;
  }
  async function whoIs(token) {
    const sess = token && (await store.get('sess:' + sha(String(token))))?.value;
    if (!sess || sess.dead) return null;
    const acct = (await store.get(sess.key))?.value;
    return acct && acct.ver === sess.ver ? { key: sess.key, acct } : null;
  }
  // Puts a membership on an account. One membership belongs to one account.
  async function attach(key, token) {
    const lic = await readLicence(token);
    if (!lic) return null;
    const owner = 'licowner:' + lic.id;
    if (!(await store.put(owner, { key }, { ifNew: true })) && (await store.get(owner)).value.key !== key) return 'That membership already belongs to another account.';
    const mine = await readLicence((await store.get(key)).value.license);
    if (!mine || RANK[lic.tier] >= RANK[mine.tier]) await update(store, key, null, (a) => ({ ...a, license: token }));
    return null;
  }

  async function create(d, ip) {
    const name = str(d.name, 40).replace(/\s+/g, ' '), password = String(d.password || '');
    if (!/^[\p{L}\p{N}][\p{L}\p{N} _.'-]{1,39}$/u.test(name)) return json({ error: 'Pick a name of 2 to 40 letters or numbers.' }, 400);
    if (password.length < 8 || password.length > 200) return json({ error: 'Use at least 8 characters for the password.' }, 400);
    if (!(await allow(store, 'new:' + ip, 10, QUARTER))) return json({ error: 'Too many new accounts from here. Try again in 15 minutes.' }, 429);
    const key = acctKey(name), salt = crypto.randomBytes(16).toString('hex');
    const recovery = newRecovery();
    const ok = await store.put(key, { name, salt, hash: await hash(password, salt), recovery: sha(recovery), ver: 1, created: Date.now(), license: null }, { ifNew: true });
    if (!ok) return json({ error: 'That name is taken. Try another.' }, 409);
    const problem = d.license ? await attach(key, d.license) : null;
    return json({ ok: true, name, token: await openSession(key, 1), recovery, license: (await store.get(key)).value.license, problem });
  }
  const newRecovery = () => crypto.randomBytes(10).toString('hex').toUpperCase().match(/.{4}/g).join('-');

  async function login(d, ip, recovering) {
    const key = acctKey(str(d.name, 40).replace(/\s+/g, ' '));
    if (!(await allow(store, 'in:' + key, 10, QUARTER)) || !(await allow(store, 'inip:' + ip, 40, QUARTER))) return json({ error: 'Too many tries. Wait 15 minutes and try again.' }, 429);
    const acct = (await store.get(key))?.value;
    if (recovering) {
      const password = String(d.password || '');
      if (password.length < 8 || password.length > 200) return json({ error: 'Use at least 8 characters for the new password.' }, 400);
      const code = str(d.recovery, 60).toUpperCase().replace(/[^0-9A-F]/g, '').match(/.{1,4}/g)?.join('-') || '';
      if (!acct || !same(sha(code), acct.recovery)) return json({ error: "That name and recovery code don't match." }, 401);
      const salt = crypto.randomBytes(16).toString('hex'), recovery = newRecovery(), h = await hash(password, salt);
      const now = await update(store, key, null, (a) => ({ ...a, salt, hash: h, recovery: sha(recovery), ver: a.ver + 1 }));
      return json({ ok: true, name: now.name, token: await openSession(key, now.ver), recovery, license: now.license });
    }
    const h = await hash(String(d.password || '').slice(0, 200), acct?.salt || 'none');
    if (!acct || !same(h, acct.hash)) return json({ error: "That name and password don't match." }, 401);
    const problem = d.license ? await attach(key, d.license) : null;
    return json({ ok: true, name: acct.name, token: await openSession(key, acct.ver), license: (await store.get(key)).value.license, problem });
  }

  async function redeem(d, ip, ask, seats) {
    const code = str(d.code, 20).toUpperCase();
    const bad = json({ error: "That code isn't right, or it's been used or switched off." }, 400);
    if (!(await allow(store, 'code:' + ip, 12, QUARTER))) return json({ error: 'Too many tries. Wait 15 minutes and try again.' }, 429);
    const rec = /^[0-9A-F]{8}$/.test(code) ? (await store.get('code:' + code))?.value : null;
    const tier = rec && CODE_TIER[rec.kind];
    if (!tier || !rec.active || (rec.expiresAt && Date.now() > rec.expiresAt)) return bad;
    const have = await readLicence(d.license);
    if (have && RANK[have.tier] >= RANK[tier]) return json({ error: 'You already have everything that code opens, so it was not used.' }, 409);
    if (seats[tier] !== undefined && seats[tier] <= 0) return json({ error: 'Every seat for that code is taken right now.' }, 409);
    if (!SHARED.includes(rec.kind) && !(await store.put('codeused:' + code, { ts: Date.now() }, { ifNew: true }))) return bad;
    if (!(await ask('redeem', 'POST', { code })).ok) return bad;
    if (!(await ask('pubkey', 'GET')).ok) return bad; // makes sure the signing key exists
    const id = crypto.randomBytes(8).toString('hex');
    const payload = { v: 1, kind: 'license', id, tier, issued: Date.now(), via: 'code' };
    const next = async (k) => (await update(store, k, { n: 0 }, (c) => ({ n: c.n + 1 }))).n;
    if (tier === 'founder') payload.founderNo = await next('founderCounter');
    if (tier === 'artist' || tier === 'guardian') {
      await update(store, 'seats:' + tier, {}, (m) => ({ ...m, [id]: Date.now() }));
      payload.seatNo = await next(tier + 'Counter');
    }
    return json({ ok: true, kind: rec.kind, license: await signLicence(payload) });
  }

  const ROUTES = ['account-create', 'account-login', 'account-recover', 'account-me', 'account-logout', 'redeem'];
  async function handle(req, ip) {
    const route = routeOf(req);
    if (req.method !== 'POST' || !ROUTES.includes(route)) return core.handle(req, ip);
    const ask = asker(core, req, ip);
    try {
      const d = await req.json();
      const status = await ask('status', 'GET');
      if (!status.ok) return status; // locked out
      if (route === 'account-create') return await create(d, ip);
      if (route === 'account-login') return await login(d, ip, false);
      if (route === 'account-recover') return await login(d, ip, true);
      if (route === 'redeem') {
        const s = await status.json();
        return await redeem(d, ip, ask, { artist: s.artistSeats.left, guardian: s.guardianSeats.left });
      }
      const me = await whoIs(d.token);
      if (!me) return json({ error: 'signed out' }, 401);
      if (route === 'account-logout') {
        await update(store, 'sess:' + sha(String(d.token)), {}, (x) => ({ ...x, dead: true }));
        return json({ ok: true });
      }
      const problem = d.license ? await attach(me.key, d.license) : null;
      return json({ ok: true, name: me.acct.name, license: (await store.get(me.key)).value.license, problem });
    } catch (e) {
      return json({ error: String(e.message || e) }, 500);
    }
  }
  return { handle };
}
