// The site went back to a blank page on 1 January 2027. Everything from before is still in the
// first store and nothing writes to it any more. What people paid for, and what was sent in,
// comes across the first time it's asked for; accounts, albums, numbers and posts start empty.
import crypto from 'node:crypto';
import { netlifyStore, verifyToken } from './core.mjs';
import { json, routeOf, asker } from './shared.mjs';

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

// Number 1 is kept for the site owner (Founder number 1), stamped with the moment he chose:
// 01:01:20.27 GMT on 01/01/2027. Everyone else starts from number 2.
export const FIRST_STAMP = Date.UTC(2027, 0, 1, 1, 1, 20, 270);
export function withFirst(core, { store }) {
  async function handle(req, ip) {
    if (req.method !== 'POST' || routeOf(req) !== 'mint') return core.handle(req, ip);
    const d = await req.clone().json().catch(() => ({})), keys = await store.get('signingKey');
    const lic = keys && d.license ? verifyToken(keys.value.publicJwk, d.license) : null;
    if (!lic || lic.kind !== 'license') return core.handle(req, ip);
    await store.put('mintCounter', { n: 1, ts: FIRST_STAMP }, { ifNew: true });
    const { albumHash } = d, seen = 'h:' + lic.id + ':' + albumHash;
    if (lic.founderNo !== 1 || !/^[0-9a-f]{64}$/.test(albumHash) || await store.get(seen)) return core.handle(req, ip);
    const open = await asker(core, req, ip)('status', 'GET'); if (!open.ok) return open; // locked out
    if (!(await store.put('mint:1', { licId: lic.id, albumHash, ts: FIRST_STAMP }, { ifNew: true })) && (await store.get('mint:1')).value.albumHash !== albumHash) return core.handle(req, ip);
    const body = Buffer.from(JSON.stringify({ v: 1, kind: 'receipt', ts: FIRST_STAMP, mint: 1, albumHash, first100: true, founder: true, founderNo: 1 }));
    const receipt = body.toString('base64url') + '.' + crypto.sign('sha256', body, { key: crypto.createPrivateKey(keys.value.privatePem), dsaEncoding: 'ieee-p1363' }).toString('base64url');
    await store.put(seen, { receipt, mint: 1 }, { ifNew: true });
    return json({ receipt });
  }
  return { handle };
}
