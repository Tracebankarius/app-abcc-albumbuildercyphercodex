// The members list in the developer dashboard: who has joined, and renaming or deleting them.
// Sits in front of everything that makes or opens an account. Names can only be changed from here.
import crypto from 'node:crypto';
import { json, str, routeOf, update, asker } from './shared.mjs';

const sha = (v) => crypto.createHash('sha256').update(v).digest('hex');
const keyOf = (n) => 'acct:' + sha(n.toLowerCase()), HOUR = 60 * 60 * 1000;
const read = (t) => { try { return JSON.parse(Buffer.from(String(t).split('.')[0], 'base64url')); } catch (e) { return null; } };
// What's left where an account used to be: nobody can sign in to it, and nothing about the person is kept.
const gone = () => ({ gone: true, name: '', salt: 'x', hash: crypto.randomBytes(32).toString('hex'), recovery: crypto.randomBytes(32).toString('hex'), ver: -1, license: null });

export function withPeople(core, { store }) {
  const get = async (k) => (await store.get(k))?.value;
  const note = (key) => update(store, 'members:index', { keys: [] }, (x) => (x.keys.includes(key) ? x : { keys: [...x.keys, key] }));
  // a membership whose account was deleted can go on a new one
  async function freeUp(token, key) {
    const id = read(token)?.id, own = id && await get('licowner:' + id);
    if (own && own.key !== key && (await get(own.key))?.gone) await update(store, 'licowner:' + id, null, () => ({ key }));
  }
  async function list() {
    const keys = (await get('members:index'))?.keys || [];
    const all = await Promise.all(keys.map(async (key) => ({ key, a: await get(key) })));
    return json({ members: all.filter(({ a }) => a && !a.gone).map(({ key, a }) => { const l = read(a.license); return {
      key, name: a.name, email: a.email || '', email2: a.email2 || '', tier: l?.tier || '', number: l?.founderNo || null, joined: a.created || null, seen: a.seen || null, verified: a.email ? !a.unverified : false, mine: !!a.mine }; }).sort((x, y) => (y.joined || 0) - (x.joined || 0)) });
  }
  async function change(d) {
    const key = str(d.key, 80), a = /^acct:[0-9a-f]{64}$/.test(key) && await get(key);
    if (!a || a.gone) return json({ error: "That member isn't there any more." }, 404);
    if (d.action === 'mine') { await update(store, key, null, (x) => ({ ...x, mine: !x.mine })); return json({ ok: true }); }
    if (d.action === 'delete') { await update(store, key, null, gone); return json({ ok: true }); }
    if (d.action !== 'rename') return json({ error: 'unknown' }, 400);
    const name = str(d.name, 40).replace(/\s+/g, ' '), to = keyOf(name);
    if (!/^[\p{L}\p{N}][\p{L}\p{N} _.'-]{1,39}$/u.test(name)) return json({ error: 'Use 2 to 40 letters or numbers.' }, 400);
    if (to === key) { await update(store, key, null, (x) => ({ ...x, name })); return json({ ok: true }); }
    if (!(await store.put(to, { ...a, name }, { ifNew: true }))) return json({ error: 'Someone has that exact name. Pick another.' }, 409);
    await note(to);
    const id = read(a.license)?.id;
    if (id) await update(store, 'licowner:' + id, null, () => ({ key: to }));
    if (a.email) await update(store, 'mail:' + sha(a.email), null, () => ({ key: to }));
    await update(store, key, null, gone); // their phone signs out; they come back in with their email or the new name
    return json({ ok: true });
  }
  async function handle(req, ip) {
    const route = routeOf(req);
    if (req.method !== 'POST' || !['account-create', 'account-login', 'account-me', 'first-signup', 'dev-members', 'dev-member-change'].includes(route)) return core.handle(req, ip);
    const d = await req.clone().json().catch(() => ({}));
    if (route.startsWith('dev-')) {
      const ok = await asker(core, req, ip)('dev-contacts', 'POST', { u: d.u, p: d.p });
      if (!ok.ok) return ok;
      return route === 'dev-members' ? list() : change(d);
    }
    const res = await core.handle(req, ip);
    if (!res.ok) return res;
    try {
      const out = await res.clone().json(), key = keyOf(out.name);
      await note(key);
      const a = await get(key);
      if (a && Date.now() - (a.seen || 0) > HOUR / 4) await update(store, key, null, (x) => ({ ...x, seen: Date.now() }));
      if (d.license && out.problem && a && !a.license) { // the old account behind this membership may have been deleted
        await freeUp(d.license, key);
        const again = await core.handle(new Request(new URL('/api/account-me', req.url), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: out.token || d.token, license: d.license }) }), ip);
        const now = again.ok ? await again.json() : null;
        if (now && now.license) return json({ ...out, license: now.license, problem: String(out.problem).replace('That membership already belongs to another account.', '').trim() || null });
      }
    } catch (e) { /* the list is a convenience: never in the way of someone signing in */ }
    return res;
  }
  return { handle };
}
