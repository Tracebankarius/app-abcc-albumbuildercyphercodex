// Small helpers shared by the add-on services (members, contest).
export const json = (obj, status = 200, headers = {}) =>
  new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });
export const str = (v, n) => String(v ?? '').trim().slice(0, n);
export const routeOf = (req) => new URL(req.url).pathname.replace(/^\/api\//, '').replace(/\/$/, '');

// A username can be anything you can see: letters, numbers, symbols, emoji, up to 40 long. What's left out is invisible
// or text-flipping characters, which could pass one person off as another, and anything shaped like an email address.
export const NAME_HINT = 'Pick a username of up to 40 characters. Letters, numbers, symbols and emojis are all fine. An email address is not.';
export const goodName = (n) => n.length <= 40 && /[\p{L}\p{N}\p{P}\p{S}]/u.test(n)
  && !/[\p{Cc}\p{Cs}\p{Co}\p{Zl}\p{Zp}\u00AD\u115F\u1160\u200B\u200E\u200F\u202A-\u202E\u2060\u2066-\u2069\u2800\u3164\uFEFF\uFFA0]/u.test(n) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(n);

// Read-modify-write on one record, retried if someone else wrote first.
export async function update(store, key, fallback, fn) {
  for (let i = 0; i < 30; i++) {
    const cur = await store.get(key);
    const value = fn(cur ? cur.value : fallback);
    if (await store.put(key, value, cur ? { ifMatch: cur.etag } : { ifNew: true })) return value;
  }
  throw new Error('store busy, try again');
}
// Ask the main service, so its lockout, seat counts and login stay in one place.
export function asker(core, req, ip) {
  const { origin } = new URL(req.url);
  return (route, method, body) => core.handle(new Request(origin + '/api/' + route, {
    method, headers: { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }), ip);
}
// Counts tries in a time window; false once there have been too many.
export async function allow(store, key, max, ms) {
  const now = Date.now();
  const v = await update(store, 'tries:' + key, { n: 0, from: now }, (c) => (now - c.from > ms ? { n: 1, from: now } : { ...c, n: c.n + 1 }));
  return v.n <= max;
}
