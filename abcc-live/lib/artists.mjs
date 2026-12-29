// Artist applications. Wraps the main service (lib/core.mjs): an Artist seat
// can't simply be bought. Someone applies with samples of their own work, Red
// accepts, and only then can that application open the AU$99 payment.
// An accepted, unpaid application holds one of the 33 seats.
import crypto from 'node:crypto';
import { TIERS } from './core.mjs';

const APPS = 'artist:applications';
const MAX_APPS = 200;
const QUESTIONS = ['experience', 'intentions', 'excites', 'brings', 'weaknesses']; // wording lives in guardians.js
const MAX_ART = 3;
const MAX_ART_B64 = 1_200_000; // the page shrinks pictures well below this
const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const s = (v, n) => String(v || '').trim().slice(0, n);

export function withArtists(core, { store, stripe, siteUrl }) {
  const getApps = async () => (await store.get(APPS))?.value.list || [];
  async function update(fn) {
    for (let i = 0; i < 30; i++) {
      const cur = await store.get(APPS);
      const value = { list: fn(cur ? cur.value.list : []) };
      if (await store.put(APPS, value, cur ? { ifMatch: cur.etag } : { ifNew: true })) return;
    }
    throw new Error('store busy, try again');
  }
  async function change(id, fn) {
    let out = null;
    await update((list) => { out = null; return list.map(a => (a.id === id ? (out = fn(a) || a) : a)); });
    return out;
  }
  async function find(ref) {
    const [id, key] = String(ref || '').split('.');
    return (id && key && (await getApps()).find(a => a.id === id && a.key === key)) || null;
  }
  const markPaid = (session) => change(String(session.metadata?.application || ''), (a) => (
    a.sessions.includes(session.id) && (!a.paidSession || a.paidSession === session.id)
      ? { ...a, status: 'paid', paidSession: session.id } : null));
  const isArtistPayment = (x) => x && x.payment_status === 'paid' && x.amount_total === TIERS.artist.amount;

  async function apply(d, ip) {
    const name = s(d.name, 60), email = s(d.email, 200), link = s(d.link, 300);
    const answers = Object.fromEntries(QUESTIONS.map(k => [k, s(d.answers?.[k], 500)]));
    const art = Array.isArray(d.art) ? d.art : [];
    if (!name) throw new Error('Please add your name.');
    if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email)) throw new Error('Please add a working email so you can get an answer.');
    if (QUESTIONS.some(k => answers[k].length < 10)) throw new Error('Please answer every question. A sentence is enough.');
    if (link && !/^https?:\/\/[^\s<>"']+$/i.test(link)) throw new Error('The link should start with https://');
    if (!art.length) throw new Error('Please add at least one piece of your artwork.');
    if (art.length > MAX_ART) throw new Error('Three pictures is the most you can send.');
    for (const b of art) {
      if (typeof b !== 'string' || b.length > MAX_ART_B64 || !/^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(b)) throw new Error('One of those pictures could not be read. Please try a different one.');
    }
    if (d.ownWork !== true) throw new Error('Please confirm the artwork is your own.');
    const app = { id: crypto.randomBytes(6).toString('hex'), key: crypto.randomBytes(16).toString('hex'),
      name, email, link, answers, artCount: art.length, ip: ip || 'unknown', ts: Date.now(), status: 'pending', sessions: [] };
    const check = (list) => {
      const waiting = list.filter(a => a.status === 'pending');
      if (waiting.some(a => a.email.toLowerCase() === email.toLowerCase())) throw new Error('There is already an application waiting from that email.');
      if (waiting.filter(a => a.ip === app.ip).length >= 3 || list.length >= MAX_APPS) throw new Error('Applications are paused right now. Please try again later.');
    };
    check(await getApps());
    for (let i = 0; i < art.length; i++) await store.put('artist:art:' + app.id + ':' + i, { b64: art[i] }, { ifNew: true });
    await update((list) => { check(list); return [...list, app]; });
    return app.id + '.' + app.key;
  }

  async function handle(req, ip) {
    const url = new URL(req.url);
    const route = url.pathname.replace(/^\/api\//, '').replace(/\/$/, '');
    if (req.method !== 'POST') return core.handle(req, ip);
    const mine = ['artist-apply', 'artist-status', 'dev-artist-list', 'dev-artist-art', 'dev-artist-decide'].includes(route);
    if (!mine && !['checkout', 'claim', 'webhook'].includes(route)) return core.handle(req, ip);

    const raw = await req.text();
    // Re-ask the main service, so its lockout and login rules stay in one place.
    const ask = (r, method, body) => core.handle(new Request(url.origin + '/api/' + r, { method, body, headers: req.headers }), ip);
    try {
      if (route === 'webhook') {
        const res = await ask('webhook', 'POST', raw);
        if (res.ok) { const x = JSON.parse(raw).data?.object; if (isArtistPayment(x)) await markPaid(x); }
        return res;
      }
      const d = JSON.parse(raw);
      if (!mine && !(route === 'checkout' && d.tier === 'artist') && route !== 'claim') return ask(route, 'POST', raw);

      const status = await ask('status', 'GET');
      if (!status.ok) return status; // locked out
      const left = (await status.json()).artistSeats.left;
      const openSeats = async () => Math.max(0, left - (await getApps()).filter(a => a.status === 'approved').length);

      if (route === 'claim') {
        if (typeof d.session_id === 'string' && /^cs_[A-Za-z0-9_]+$/.test(d.session_id)) {
          const x = await stripe.getSession(d.session_id);
          if (isArtistPayment(x)) {
            const app = await markPaid(x);
            if (!app || app.paidSession !== x.id) return json({ error: 'This payment is not linked to an accepted Artist application. Please contact the site owner.' }, 409);
          }
        }
        return ask('claim', 'POST', raw);
      }
      if (route === 'checkout') {
        const app = await find(d.application);
        if (!app || app.status !== 'approved') return json({ error: 'Artist seats are by application. You can pay once yours is accepted.' }, 403);
        const base = siteUrl || url.origin;
        const session = await stripe.createSession({
          mode: 'payment',
          success_url: base + '/?paid={CHECKOUT_SESSION_ID}',
          cancel_url: base + '/?paid=cancelled',
          'line_items[0][quantity]': '1',
          'line_items[0][price_data][currency]': 'aud',
          'line_items[0][price_data][unit_amount]': String(TIERS.artist.amount),
          'line_items[0][price_data][product_data][name]': TIERS.artist.name,
          'metadata[tier]': 'artist',
          'metadata[application]': app.id,
          customer_email: app.email,
        });
        const saved = await change(app.id, (a) => (a.status === 'approved' ? { ...a, sessions: [...a.sessions, session.id] } : null));
        if (!saved || !saved.sessions.includes(session.id)) return json({ error: 'That application is no longer open for payment.' }, 409);
        return json({ url: session.url });
      }
      if (route === 'artist-apply') {
        try { return json({ ok: true, ref: await apply(d, ip) }); }
        catch (e) { return json({ error: String(e.message || e) }, 400); }
      }
      if (route === 'artist-status') {
        const app = await find(d.ref);
        return app ? json({ status: app.status, name: app.name }) : json({ error: 'unknown application' }, 404);
      }
      // ----- Red only from here down -----
      const login = await ask('dev-contacts', 'POST', JSON.stringify({ u: d.u, p: d.p }));
      if (!login.ok) return login;
      if (route === 'dev-artist-list') {
        const applications = (await getApps()).map(({ key, ip: _ip, sessions, paidSession, ...a }) => ({ ...a, ref: a.id + '.' + key }));
        return json({ applications, open: await openSeats() });
      }
      if (route === 'dev-artist-art') {
        const rec = await store.get('artist:art:' + s(d.id, 40) + ':' + (Number(d.n) | 0));
        return rec ? json({ b64: rec.value.b64 }) : json({ error: 'not found' }, 404);
      }
      if (d.accept && await openSeats() <= 0) return json({ error: 'All 33 seats are taken or being held.' }, 409);
      const app = await change(String(d.id || ''), (a) => (a.status === 'paid' ? null : { ...a, status: d.accept ? 'approved' : 'declined' }));
      return app ? json({ ok: true, status: app.status }) : json({ error: 'unknown application' }, 404);
    } catch (e) {
      return json({ error: String(e.message || e) }, 500);
    }
  }
  return { handle };
}
