// ABCC number + payment core logic (used by netlify/functions/api.mjs).
// Secrets are read from Netlify environment variables, never from the page:
//   STRIPE_SECRET_KEY      (sk_test_... first, sk_live_... later)
//   STRIPE_WEBHOOK_SECRET  (whsec_..., from the Stripe webhook endpoint)
import crypto from 'node:crypto';

const TIERS = {
  lifetime: { amount: 333,   name: 'ABCC Lifetime' },
  founder:  { amount: 3300,  name: 'ABCC Founders Edition' },
  artist:   { amount: 9900,  name: 'ABCC Artist' },
  guardian: { amount: 33300, name: 'ABCC Guardian' },
};
const FIRST_HUNDRED = 100;

// Seat caps for the two limited tiers — a seat only counts against the cap while
// its holder has been "active" (posted in a forum, or newly issued) within the
// last 12 months; past that, the title stays with them but the seat reopens for
// someone else to purchase (Red's call: "you still keep your title, but the
// actual position will be offered again").
const SEATS = { artist: 33, guardian: 12 };
const SEAT_WINDOW_MS = 365 * 24 * 60 * 60 * 1000;

// Six forum rooms, matching Red's spec: a Lifetime hall, an Artists room, a
// Guardians room, a shared Artists+Guardians room, one open to everyone, and
// a private Founders room. Founders can read every room (they "watch") but
// only write in Everyone, Lifetime Hall and their own Founders room — not in
// the Artists/Guardians seat-holder rooms.
const ROOMS = {
  everyone:         { name: 'Everyone',            read: null, write: null },
  lifetime:         { name: 'Lifetime Hall',       read: ['lifetime', 'founder', 'artist', 'guardian'], write: ['lifetime', 'founder', 'artist', 'guardian'] },
  artists:          { name: 'Artists Room',        read: ['artist', 'founder'],            write: ['artist'] },
  guardians:        { name: 'Guardians Room',      read: ['guardian', 'founder'],          write: ['guardian'] },
  artistsGuardians: { name: 'Artists & Guardians', read: ['artist', 'guardian', 'founder'], write: ['artist', 'guardian'] },
  founders:         { name: 'Founders Room',       read: ['founder'],                       write: ['founder'] },
};
const POST_LIMIT = 200; // keep each room's stored history bounded

/* ---------- small helpers ---------- */
const b64u = (buf) => Buffer.from(buf).toString('base64url');
const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

/* ---------- store (Netlify Blobs in production, memory in tests) ---------- */
export function memoryStore() {
  const m = new Map(); let ver = 0;
  return {
    async get(k) { await Promise.resolve(); const r = m.get(k); return r ? { value: JSON.parse(r.v), etag: String(r.e) } : null; },
    async put(k, v, { ifNew, ifMatch } = {}) {
      await new Promise(r => setImmediate(r));
      const cur = m.get(k);
      if (ifNew && cur) return false;
      if (ifMatch && (!cur || String(cur.e) !== ifMatch)) return false;
      m.set(k, { v: JSON.stringify(v), e: ++ver }); return true;
    },
  };
}
async function netlifyStore() {
  const { getStore } = await import('@netlify/blobs');
  const s = getStore({ name: 'abcc', consistency: 'strong' });
  return {
    async get(k) {
      const r = await s.getWithMetadata(k, { type: 'json', consistency: 'strong' });
      return r ? { value: r.data, etag: r.etag } : null;
    },
    async put(k, v, { ifNew, ifMatch } = {}) {
      const opt = {}; if (ifNew) opt.onlyIfNew = true; if (ifMatch) opt.onlyIfMatch = ifMatch;
      const r = await s.setJSON(k, v, opt); return !!r.modified;
    },
  };
}

async function nextCount(store, key) {
  for (let i = 0; i < 30; i++) {
    const cur = await store.get(key);
    const n = (cur ? cur.value.n : 0) + 1;
    const ok = cur ? await store.put(key, { n }, { ifMatch: cur.etag }) : await store.put(key, { n }, { ifNew: true });
    if (ok) return n;
  }
  throw new Error('counter busy, try again');
}

// Optimistic read-modify-write against one JSON blob, retried on conflict —
// the same shape as nextCount, generalised to any transform function.
async function update(store, key, fallback, fn) {
  for (let i = 0; i < 30; i++) {
    const cur = await store.get(key);
    const value = fn(cur ? cur.value : fallback);
    const ok = cur ? await store.put(key, value, { ifMatch: cur.etag }) : await store.put(key, value, { ifNew: true });
    if (ok) return value;
  }
  throw new Error('store busy, try again');
}

/* ---------- seats (Artists / Guardians) ---------- */
async function getSeatMap(store, tier) {
  const rec = await store.get('seats:' + tier);
  return rec ? rec.value : {};
}
function activeSeatCount(map, now = Date.now()) {
  return Object.values(map).filter(ts => now - ts < SEAT_WINDOW_MS).length;
}
async function seatStatus(store, tier) {
  const map = await getSeatMap(store, tier);
  const taken = activeSeatCount(map);
  return { taken, max: SEATS[tier], left: Math.max(0, SEATS[tier] - taken) };
}
// Marks a licence as "active" for seat-keeping purposes (new issue, or a forum
// post). Does not enforce the cap itself — issueLicense checks that separately
// before this is ever called for a brand-new seat.
async function touchSeat(store, tier, licId) {
  await update(store, 'seats:' + tier, {}, (map) => ({ ...map, [licId]: Date.now() }));
}

/* ---------- signing (ECDSA P-256; the page verifies with WebCrypto) ---------- */
async function getKeys(store) {
  let rec = await store.get('signingKey');
  if (!rec) {
    const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
    await store.put('signingKey', {
      privatePem: privateKey.export({ type: 'pkcs8', format: 'pem' }),
      publicJwk: publicKey.export({ format: 'jwk' }),
    }, { ifNew: true });
    rec = await store.get('signingKey'); // whoever won the race
  }
  return { priv: crypto.createPrivateKey(rec.value.privatePem), jwk: rec.value.publicJwk };
}
function signToken(priv, payload) {
  const body = JSON.stringify(payload);
  const sig = crypto.sign('sha256', Buffer.from(body), { key: priv, dsaEncoding: 'ieee-p1363' });
  return b64u(body) + '.' + b64u(sig);
}
export function verifyToken(jwk, token) {
  try {
    const [p, s] = String(token).split('.');
    const body = Buffer.from(p, 'base64url');
    const ok = crypto.verify('sha256', body, { key: crypto.createPublicKey({ key: jwk, format: 'jwk' }), dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url'));
    return ok ? JSON.parse(body.toString()) : null;
  } catch { return null; }
}

/* ---------- Stripe (plain REST calls, no extra packages) ---------- */
export function realStripe(secretKey) {
  const call = async (method, path, form) => {
    const res = await fetch('https://api.stripe.com/v1' + path, {
      method,
      headers: { Authorization: 'Bearer ' + secretKey, ...(form ? { 'content-type': 'application/x-www-form-urlencoded' } : {}) },
      body: form ? new URLSearchParams(form).toString() : undefined,
    });
    const data = await res.json();
    if (!res.ok) throw new Error('Stripe: ' + (data.error?.message || res.status));
    return data;
  };
  return {
    createSession: (form) => call('POST', '/checkout/sessions', form),
    getSession: (id) => call('GET', '/checkout/sessions/' + encodeURIComponent(id)),
  };
}
export function verifyStripeSignature(rawBody, header, secret, nowSec = Math.floor(Date.now() / 1000), tolerance = 300) {
  const parts = Object.fromEntries(String(header || '').split(',').map(kv => kv.split('=')).filter(a => a.length === 2));
  if (!parts.t || !parts.v1) return false;
  if (Math.abs(nowSec - Number(parts.t)) > tolerance) return false;
  const expected = crypto.createHmac('sha256', secret).update(parts.t + '.' + rawBody).digest('hex');
  const a = Buffer.from(expected), b = Buffer.from(parts.v1);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/* ---------- core logic ---------- */
export function makeApi({ store, stripe, webhookSecret, siteUrl }) {
  async function issueLicense(session) {
    if (!session || session.payment_status !== 'paid') return null;
    const tier = Object.keys(TIERS).find(k => TIERS[k].amount === session.amount_total) || null;
    if (!tier || session.currency !== 'aud') return null;
    const key = 'lic:' + session.id;
    const existing = await store.get(key);
    if (existing) return existing.value.token;
    const { priv } = await getKeys(store);
    const licId = crypto.randomBytes(8).toString('hex');
    const payload = { v: 1, kind: 'license', id: licId, tier, issued: Date.now() };
    if (tier === 'founder') payload.founderNo = await nextCount(store, 'founderCounter');
    if (tier === 'artist' || tier === 'guardian') {
      const status = await seatStatus(store, tier);
      if (status.left <= 0) throw new Error('That tier is full right now — no seats open.');
      await touchSeat(store, tier, licId);
      payload.seatNo = await nextCount(store, tier + 'Counter');
    }
    const token = signToken(priv, payload);
    const won = await store.put(key, { token }, { ifNew: true });
    if (!won) return (await store.get(key)).value.token;
    return token;
  }
  async function licenseFrom(token) {
    const { jwk } = await getKeys(store);
    const p = verifyToken(jwk, token);
    return p && p.kind === 'license' ? p : null;
  }
  async function receipt(fields) {
    const { priv } = await getKeys(store);
    return signToken(priv, { v: 1, kind: 'receipt', ts: Date.now(), ...fields });
  }
  const isHash = (h) => typeof h === 'string' && /^[0-9a-f]{64}$/.test(h);

  function canRead(room, tier) {
    const def = ROOMS[room]; if (!def) return false;
    return !def.read || def.read.includes(tier);
  }
  function canWrite(room, tier) {
    const def = ROOMS[room]; if (!def) return false;
    return !def.write || def.write.includes(tier);
  }

  async function handle(req) {
    const url = new URL(req.url);
    const route = url.pathname.replace(/^\/api\//, '').replace(/\/$/, '');
    try {
      if (req.method === 'GET' && route === 'pubkey') return json({ jwk: (await getKeys(store)).jwk });
      if (req.method === 'GET' && route === 'status') {
        const mints = (await store.get('mintCounter'))?.value.n || 0;
        const founders = (await store.get('founderCounter'))?.value.n || 0;
        const artistSeats = await seatStatus(store, 'artist');
        const guardianSeats = await seatStatus(store, 'guardian');
        return json({ minted: mints, founders, firstHundredLeft: Math.max(0, FIRST_HUNDRED - mints), artistSeats, guardianSeats });
      }
      if (req.method === 'POST' && route === 'checkout') {
        const { tier } = await req.json();
        const t = TIERS[tier]; if (!t) return json({ error: 'unknown tier' }, 400);
        if (tier === 'artist' || tier === 'guardian') {
          const status = await seatStatus(store, tier);
          if (status.left <= 0) return json({ error: 'That tier has no open seats right now.' }, 409);
        }
        const base = siteUrl || url.origin;
        const session = await stripe.createSession({
          mode: 'payment',
          success_url: base + '/?paid={CHECKOUT_SESSION_ID}',
          cancel_url: base + '/?paid=cancelled',
          'line_items[0][quantity]': '1',
          'line_items[0][price_data][currency]': 'aud',
          'line_items[0][price_data][unit_amount]': String(t.amount),
          'line_items[0][price_data][product_data][name]': t.name,
          'metadata[tier]': tier,
        });
        return json({ url: session.url });
      }
      if (req.method === 'POST' && route === 'claim') {
        const { session_id } = await req.json();
        if (typeof session_id !== 'string' || !/^cs_[A-Za-z0-9_]+$/.test(session_id)) return json({ error: 'bad session' }, 400);
        let token;
        try { token = await issueLicense(await stripe.getSession(session_id)); }
        catch (e) { return json({ error: String(e.message || e) }, 409); }
        return token ? json({ license: token }) : json({ error: 'payment not completed' }, 402);
      }
      if (req.method === 'POST' && route === 'webhook') {
        const raw = await req.text();
        if (!verifyStripeSignature(raw, req.headers.get('stripe-signature'), webhookSecret)) return json({ error: 'bad signature' }, 400);
        const evt = JSON.parse(raw);
        if (evt.type === 'checkout.session.completed') { try { await issueLicense(evt.data.object); } catch {} }
        return json({ received: true });
      }
      if (req.method === 'POST' && route === 'mint') {
        const { license, albumHash } = await req.json();
        if (!isHash(albumHash)) return json({ error: 'bad albumHash' }, 400);
        const lic = await licenseFrom(license); if (!lic) return json({ error: 'invalid license' }, 401);
        const dedupe = 'h:' + lic.id + ':' + albumHash;
        const prior = await store.get(dedupe);
        if (prior) return json({ receipt: prior.value.receipt, repeat: true });
        const mint = await nextCount(store, 'mintCounter');
        const rec = await receipt({
          mint, albumHash, first100: mint <= FIRST_HUNDRED,
          founder: lic.tier === 'founder', ...(lic.founderNo ? { founderNo: lic.founderNo } : {}),
        });
        await store.put('mint:' + mint, { licId: lic.id, albumHash, ts: Date.now() }, { ifNew: true });
        await store.put(dedupe, { receipt: rec, mint }, { ifNew: true });
        return json({ receipt: rec });
      }
      if (req.method === 'POST' && route === 'copy') {
        const { copyOf, albumHash } = await req.json();
        if (!Number.isInteger(copyOf) || copyOf < 1 || !isHash(albumHash)) return json({ error: 'bad request' }, 400);
        const orig = await store.get('mint:' + copyOf);
        if (!orig || orig.value.albumHash !== albumHash) return json({ error: 'unknown original' }, 404);
        const copyIndex = await nextCount(store, 'copies:' + copyOf);
        return json({ receipt: await receipt({ copyOf, copyIndex, albumHash }) });
      }

      // ----- Forums: six rooms, gated by licence tier -----
      if (req.method === 'GET' && route === 'forum') {
        const room = url.searchParams.get('room');
        if (!ROOMS[room]) return json({ error: 'unknown room' }, 404);
        const licToken = url.searchParams.get('license') || '';
        const lic = licToken ? await licenseFrom(licToken) : null;
        if (!canRead(room, lic?.tier)) return json({ error: 'not your room' }, 403);
        const rec = await store.get('forum:' + room);
        return json({ room, name: ROOMS[room].name, posts: rec ? rec.value.posts : [] });
      }
      if (req.method === 'POST' && route === 'forum') {
        const { room, license, name, text } = await req.json();
        if (!ROOMS[room]) return json({ error: 'unknown room' }, 404);
        const lic = license ? await licenseFrom(license) : null;
        if (!canWrite(room, lic?.tier)) return json({ error: 'not your room' }, 403);
        const clean = String(text || '').trim().slice(0, 1200);
        if (!clean) return json({ error: 'empty post' }, 400);
        const who = String(name || (lic ? lic.tier : 'Guest')).trim().slice(0, 40) || 'Guest';
        const post = { name: who, text: clean, tier: lic?.tier || null, ts: Date.now() };
        await update(store, 'forum:' + room, { posts: [] }, (cur) => ({ posts: [...cur.posts, post].slice(-POST_LIMIT) }));
        if (lic && (lic.tier === 'artist' || lic.tier === 'guardian')) await touchSeat(store, lic.tier, lic.id);
        return json({ ok: true, post });
      }

      return json({ error: 'not found' }, 404);
    } catch (e) {
      return json({ error: String(e.message || e) }, 500);
    }
  }
  return { handle, issueLicense };
}

export { netlifyStore, TIERS, SEATS, ROOMS };
