// The owner's dashboard login: a private one-time link lets him set it, along with Founder number 1 on that phone.
// Also slows down anyone guessing at it.
import crypto from 'node:crypto';
import { ownerPhrase } from './core.mjs';
import { json, routeOf, update, allow, asker } from './shared.mjs';

// sha256 of the link's token (the token itself is never in the code), and when the link stops working
const LINK = { hash: 'c687bb0e001502c67c7ff403b6ab402412d462ce75a9558e529198cf21de92a1', until: Date.UTC(2027, 0, 2, 14, 0, 0) };
const QUARTER = 15 * 60 * 1000;

export function withOwner(core, { store, link = LINK }) {
  async function setUp(d, req, ip) {
    if (!(await allow(store, 'ownerlink:' + ip, 20, QUARTER))) return json({ error: 'Too many tries. Wait 15 minutes and try again.' }, 429);
    const h = crypto.createHash('sha256').update(String(d.token || '')).digest('hex'), u = String(d.u || '').trim(), p = String(d.p || '').trim();
    if (h !== link.hash || Date.now() > link.until || await store.get('ownerlink:' + h)) return json({ error: 'This link has been used or has run out. Ask Claude for a new one.' }, 400);
    if (u.length < 2 || u.length > 60) return json({ error: 'Pick a user name of 2 to 60 characters.' }, 400);
    if (p.length < 8 || p.length > 200) return json({ error: 'Use at least 8 characters for the password.' }, 400);
    if (/^reddev4444$/i.test(p)) return json({ error: 'That one can be seen in the public code. Pick another password.' }, 400);
    if (!(await asker(core, req, ip)('pubkey', 'GET')).ok) return json({ error: 'Try again in a moment.' }, 503);
    if (!(await store.put('ownerlink:' + h, { ts: Date.now() }, { ifNew: true }))) return json({ error: 'This link has been used.' }, 400);
    const salt = crypto.randomBytes(16).toString('hex'), hash = crypto.scryptSync(ownerPhrase(u, p), salt, 32).toString('hex');
    await update(store, 'dev:login', null, () => ({ salt, hash, ts: Date.now() }));
    const body = Buffer.from(JSON.stringify({ v: 1, kind: 'license', id: crypto.randomBytes(8).toString('hex'), tier: 'founder', founderNo: 1, issued: Date.now() }));
    const sig = crypto.sign('sha256', body, { key: crypto.createPrivateKey((await store.get('signingKey')).value.privatePem), dsaEncoding: 'ieee-p1363' });
    return json({ ok: true, license: body.toString('base64url') + '.' + sig.toString('base64url') });
  }
  async function handle(req, ip) {
    const route = routeOf(req);
    if (req.method === 'POST' && route === 'owner-setup') return setUp(await req.json().catch(() => ({})), req, ip);
    if (!route.startsWith('dev-')) return core.handle(req, ip);
    const tries = (await store.get('tries:dev:' + ip))?.value;
    if (tries && tries.n >= 15 && Date.now() - tries.from < QUARTER) return json({ error: 'Too many wrong logins. Wait 15 minutes and try again.' }, 429);
    const res = await core.handle(req, ip);
    if (res.status === 401) await allow(store, 'dev:' + ip, 15, QUARTER);
    return res;
  }
  return { handle };
}
