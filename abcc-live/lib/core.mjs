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

// Front-cover tier badge: a rune plus a stacked row of stars, stamped
// top-left on every album cover, same size the badge preview showed Red.
// Final picks: Lifetime = Jera alone, Founders = Othala + 1 silver star,
// Artists = Ansuz + 2 silver stars, Guardians = Dagaz + 3 silver stars.
// Gold stars are reserved separately as a manual award Red hands out
// himself — not part of any paid tier's badge.
const BADGE_RUNES = { lifetime: 5827, founder: 5855, artist: 5800, guardian: 5854 };
const BADGE_STARS = {
  lifetime: { count: 0, color: null },
  founder:  { count: 1, color: 'silver' },
  artist:   { count: 2, color: 'silver' },
  guardian: { count: 3, color: 'silver' },
};
// Trace's own personal albums (his own authorship, not a paid tier) use
// Tiwaz as his signature mark — handled separately wherever his own
// albums are rendered, not through the tier-badge system above.
const PERSONAL_RUNE = 5839; // Tiwaz — reserved for Trace's own albums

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

// A short, pre-written message the locked-out visitor is handed to explain
// themselves. Red's own words, verbatim.
const APPEAL_PREFILL = "I was trying to do something I shouldn't have been doing to your website, and now my IP address is locked out. Here is why I think that should be undone, even though I don't deserve it.";

// The dashboard login. It's set by the owner himself (lib/owner.mjs) and only a salted scrypt
// of it is kept, in the store, so nothing about it is in this public code.
export const ownerPhrase = (u, p) => String(u || '').trim().toLowerCase() + '\n' + String(p || '').trim();
async function checkDev(store, u, p) {
  const rec = (await store.get('dev:login'))?.value;
  if (!rec) return false;
  const h = await new Promise((ok, no) => crypto.scrypt(ownerPhrase(u, p).slice(0, 400), rec.salt, 32, (e, k) => (e ? no(e) : ok(k))));
  return crypto.timingSafeEqual(h, Buffer.from(rec.hash, 'hex'));
}

/* ---------- Access codes — Red mints these himself from the dev dashboard.
   Separate from the public paid licenses: each one grants a named effect,
   can carry an optional expiry, and tracks how many times it's been used. */
const CODE_KINDS = ['full_access', 'founder_access', 'artist_access', 'guardian_access', 'lifetime_access', 'beta_tester'];
async function mintCode(store, { kind, expiresAt, note }) {
  if (!CODE_KINDS.includes(kind)) throw new Error('unknown code kind');
  const code = crypto.randomBytes(4).toString('hex').toUpperCase();
  const rec = { code, kind, note: String(note || '').slice(0, 200), expiresAt: expiresAt || null, createdAt: Date.now(), active: true, uses: 0, lastUsedAt: null };
  await store.put('code:' + code, rec, { ifNew: true });
  await update(store, 'codes:index', { list: [] }, (cur) => ({ list: [...cur.list, code] }));
  return rec;
}
async function listCodes(store) {
  const idx = await store.get('codes:index');
  const codes = idx ? idx.value.list : [];
  const out = [];
  for (const c of codes) { const r = await store.get('code:' + c); if (r) out.push(r.value); }
  return out.reverse();
}
async function setCodeActive(store, code, active) {
  const rec = await store.get('code:' + code); if (!rec) return null;
  const v = { ...rec.value, active: !!active };
  await store.put('code:' + code, v, { ifMatch: rec.etag });
  return v;
}
async function redeemCode(store, code) {
  const rec = await store.get('code:' + code);
  if (!rec || !rec.value.active) return null;
  if (rec.value.expiresAt && Date.now() > rec.value.expiresAt) return null;
  const v = { ...rec.value, uses: rec.value.uses + 1, lastUsedAt: Date.now() };
  await store.put('code:' + code, v, { ifMatch: rec.etag });
  return v;
}

/* ---------- Handles — member display names, Red's dedup rule: the first
   claimant of a name keeps it plain, the 2nd-99th get "#2".."#99" appended,
   and the 100th becomes "Sir Big Head <name>" with no number; repeats of
   THAT title then number the same way ("Sir Big Head <name> #2", etc). */
async function claimHandle(store, raw) {
  const base = String(raw || '').trim().slice(0, 60);
  if (!base) throw new Error('empty handle');
  const n = await nextCount(store, 'handle:' + base.toLowerCase());
  if (n <= 99) return n === 1 ? base : base + ' #' + n;
  const idx = n - 99;
  return idx === 1 ? ('Sir Big Head ' + base) : ('Sir Big Head ' + base + ' #' + idx);
}

/* ---------- Contact messages — a visitor can message Red directly ---------- */
async function addContactMessage(store, { email, message, clientIp }) {
  const clean = String(message || '').trim().slice(0, 2000);
  if (!clean) throw new Error('empty message');
  const em = String(email || '').trim().slice(0, 200);
  await update(store, 'contact:list', { list: [] }, (cur) => ({
    list: [...cur.list, { email: em, message: clean, ip: clientIp || 'unknown', ts: Date.now() }].slice(-500),
  }));
}

/* ---------- Site analytics — dev-only to read. Red's call: log everything
   that could conceivably be useful later, even if it looks superfluous now —
   IP, page, event, referrer, browser/UA, language, timezone, screen and
   viewport size, and a per-browser session id so visits can be grouped into
   one visitor's path through the site rather than loose unconnected clicks.
   Nothing here identifies a real person beyond what any ordinary site
   analytics tool records (no cross-site tracking, no fingerprinting beyond
   these plain, visible metrics). */
async function trackEvent(store, { event, path, clientIp, meta }) {
  const ev = String(event || '').trim().slice(0, 80) || 'unknown';
  const p = String(path || '').trim().slice(0, 200);
  const m = meta && typeof meta === 'object' ? meta : {};
  const entry = {
    event: ev, path: p, ip: clientIp || 'unknown', ts: Date.now(),
    ua: String(m.ua || '').slice(0, 300),
    referrer: String(m.referrer || '').slice(0, 300),
    lang: String(m.lang || '').slice(0, 40),
    tz: String(m.tz || '').slice(0, 60),
    screen: String(m.screen || '').slice(0, 40),
    viewport: String(m.viewport || '').slice(0, 40),
    sessionId: String(m.sessionId || '').slice(0, 80),
    tier: String(m.tier || '').slice(0, 40),
  };
  // Bounded, not unlimited — Netlify Blobs stores this as one JSON value, so
  // "everything, forever" would eventually break the write itself. 5000
  // entries is a deep, practical history; the summary below keeps the
  // useful shape of it even once older raw entries roll off.
  await update(store, 'analytics:log', { list: [] }, (cur) => ({
    list: [...cur.list, entry].slice(-5000),
  }));
}
function summarizeAnalytics(list) {
  const byEvent = {}, byPath = {}, byReferrer = {}, byUA = {};
  list.forEach(e => {
    byEvent[e.event] = (byEvent[e.event] || 0) + 1;
    if (e.path) byPath[e.path] = (byPath[e.path] || 0) + 1;
    if (e.referrer) byReferrer[e.referrer] = (byReferrer[e.referrer] || 0) + 1;
    if (e.ua) byUA[e.ua] = (byUA[e.ua] || 0) + 1;
  });
  const uniqueIPs = new Set(list.map(e => e.ip)).size;
  const uniqueSessions = new Set(list.map(e => e.sessionId).filter(Boolean)).size;
  return {
    totalEvents: list.length,
    uniqueVisitors: uniqueIPs,
    uniqueSessions,
    byEvent, byPath, byReferrer, byUA,
    recent: list.slice(-100).reverse(),
  };
}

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

// The next worldwide number and its timestamp, claimed in one step. Each stamp is
// at least a hundredth of a second after the one before, so numbers and times
// can never fall out of order, even when two people press at the same moment.
async function nextStamp(store, key) {
  for (let i = 0; i < 30; i++) {
    const cur = await store.get(key), was = cur ? cur.value : { n: 0 };
    const next = { n: was.n + 1, ts: Math.max(Date.now(), (Math.floor((was.ts || 0) / 10) + 1) * 10) };
    const ok = cur ? await store.put(key, next, { ifMatch: cur.etag }) : await store.put(key, next, { ifNew: true });
    if (ok) return next;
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

/* ---------- Guardian applications — a seat can't simply be bought. Someone
   applies, Red accepts, and only then can that application open a payment.
   `ref` (id.key) is the applicant's private handle on their application.
   An accepted, unpaid application holds one of the 12 seats. ---------- */
const APPS = 'guardian:applications';
const MAX_APPS = 500;
const APP_QUESTIONS = ['experience', 'intentions', 'excites', 'brings', 'weaknesses']; // wording lives in guardians.js
async function getApps(store) { return (await store.get(APPS))?.value.list || []; }
async function findApp(store, ref) {
  const [id, key] = String(ref || '').split('.');
  if (!id || !key) return null;
  return (await getApps(store)).find(a => a.id === id && a.key === key) || null;
}
async function changeApp(store, id, fn) {
  let out = null;
  await update(store, APPS, { list: [] }, (cur) => {
    out = null;
    return { list: cur.list.map(a => (a.id === id ? (out = fn(a) || a) : a)) };
  });
  return out;
}
async function openGuardianSeats(store) {
  const held = (await getApps(store)).filter(a => a.status === 'approved').length;
  return Math.max(0, (await seatStatus(store, 'guardian')).left - held);
}
async function applyGuardian(store, { name, email, answers, clientIp }) {
  const n = String(name || '').trim().slice(0, 60);
  const ans = Object.fromEntries(APP_QUESTIONS.map(k => [k, String(answers?.[k] || '').trim().slice(0, 500)]));
  const em = String(email || '').trim().slice(0, 200);
  if (!n) throw new Error('Please add your name.');
  if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(em)) throw new Error('Please add a working email so you can get an answer.');
  if (APP_QUESTIONS.some(k => ans[k].length < 10)) throw new Error('Please answer every question. A sentence is enough.');
  const app = { id: crypto.randomBytes(6).toString('hex'), key: crypto.randomBytes(16).toString('hex'),
    name: n, email: em, answers: ans, ip: clientIp || 'unknown', ts: Date.now(), status: 'pending', sessions: [] };
  await update(store, APPS, { list: [] }, (cur) => {
    const waiting = cur.list.filter(a => a.status === 'pending');
    if (waiting.some(a => a.email.toLowerCase() === em.toLowerCase())) throw new Error('There is already an application waiting from that email.');
    if (waiting.filter(a => a.ip === app.ip).length >= 5 || cur.list.length >= MAX_APPS) throw new Error('Applications are paused right now. Please try again later.');
    return { list: [...cur.list, app] };
  });
  return app.id + '.' + app.key;
}

/* ---------- IP lockout (security feature per Red's spec) -----------------
   Only Guardians Red has personally, specifically written permission for may
   change anything on the site. Nothing here plants code on anyone's machine —
   that was explicitly ruled out. All it does, server-side, to an IP that is
   caught attempting an action it has no permission for:
     1. blocks that one action
     2. locks the IP out of the whole /api surface, permanently
     3. hands back a flag the page turns into a message form, pre-filled with
        Red's own line, so the person can explain themselves and ask to be
        let back in
   Only Red (via the same hidden dev credential used elsewhere) can lift a
   lockout — nothing here auto-expires or auto-forgives. */
async function isBlocked(store, ip) {
  if (!ip) return false;
  const rec = await store.get('blocked:' + ip);
  return !!(rec && rec.value && rec.value.active);
}
async function blockIP(store, ip, reason) {
  if (!ip) return;
  await store.put('blocked:' + ip, { active: true, reason, ts: Date.now() });
  // Keep a running index of every IP ever blocked, so the dev dashboard can
  // list them and know whether any lockout is currently active (Red's red
  // pulsing-frame alert reads off this).
  await update(store, 'blocked:index', { ips: [] }, (cur) => (
    cur.ips.includes(ip) ? cur : { ips: [...cur.ips, ip] }
  ));
}
async function unblockIP(store, ip) {
  await store.put('blocked:' + ip, { active: false, ts: Date.now() });
}
// "Clear" is separate from "unblock": Red can silence the dashboard's red
// alert for an incident without letting the IP back in. Nothing is ever
// deleted — the record just gets an acknowledged flag, so the history stays
// stored permanently either way.
async function acknowledgeBlock(store, ip) {
  const rec = await store.get('blocked:' + ip);
  if (!rec) return null;
  const v = { ...rec.value, acknowledged: true, acknowledgedAt: Date.now() };
  await store.put('blocked:' + ip, v, { ifMatch: rec.etag });
  return v;
}
async function listBlocks(store) {
  const idx = await store.get('blocked:index');
  const ips = idx ? idx.value.ips : [];
  // Pull in any appeal message(s) submitted from the same IP, so Red sees any
  // way the person tried to contact him alongside the block itself.
  const appealsRec = await store.get('appeals');
  const appeals = appealsRec ? appealsRec.value.list : [];
  const out = [];
  for (const ip of ips) {
    const rec = await store.get('blocked:' + ip);
    if (rec) out.push({ ip, ...rec.value, appeals: appeals.filter(a => a.ip === ip) });
  }
  return out.sort((a, b) => b.ts - a.ts);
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
    if (tier === 'guardian') {
      // Only a payment page opened from an accepted application counts, once.
      const app = await changeApp(store, String(session.metadata?.application || ''), (a) => (
        a.sessions.includes(session.id) && (!a.paidSession || a.paidSession === session.id)
          ? { ...a, status: 'paid', paidSession: session.id } : null));
      if (!app || app.paidSession !== session.id) throw new Error('This payment is not linked to an accepted Guardian application. Please contact the site owner.');
    }
    if (tier === 'artist' || tier === 'guardian') {
      const status = await seatStatus(store, tier);
      if (tier === 'artist' && status.left <= 0) throw new Error('That tier is full right now — no seats open.');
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
  const isHex6 = (v) => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);

  function canRead(room, tier) {
    const def = ROOMS[room]; if (!def) return false;
    return !def.read || def.read.includes(tier);
  }
  function canWrite(room, tier) {
    const def = ROOMS[room]; if (!def) return false;
    return !def.write || def.write.includes(tier);
  }

  async function handle(req, clientIp) {
    const url = new URL(req.url);
    const route = url.pathname.replace(/^\/api\//, '').replace(/\/$/, '');
    try {
      // A previously-locked IP gets the same blocked response from every route
      // except the appeal message itself and Red's own dev-only recovery routes.
      if (clientIp && !['appeal', 'dev-appeals', 'dev-unblock', 'dev-blocks', 'dev-blocks-ack'].includes(route) && await isBlocked(store, clientIp)) {
        return json({ blocked: true, appealPrefill: APPEAL_PREFILL }, 423);
      }

      if (req.method === 'GET' && route === 'pubkey') return json({ jwk: (await getKeys(store)).jwk });
      if (req.method === 'GET' && route === 'status') {
        const mints = (await store.get('mintCounter'))?.value.n || 0;
        const founders = (await store.get('founderCounter'))?.value.n || 0;
        const artistSeats = await seatStatus(store, 'artist');
        const guardianSeats = await seatStatus(store, 'guardian');
        return json({ minted: mints, founders, firstHundredLeft: Math.max(0, FIRST_HUNDRED - mints), artistSeats, guardianSeats });
      }
      if (req.method === 'POST' && route === 'checkout') {
        const { tier, application } = await req.json();
        const t = TIERS[tier]; if (!t) return json({ error: 'unknown tier' }, 400);
        if (tier === 'artist') {
          const status = await seatStatus(store, tier);
          if (status.left <= 0) return json({ error: 'That tier has no open seats right now.' }, 409);
        }
        let app = null;
        if (tier === 'guardian') {
          app = await findApp(store, application);
          if (!app || app.status !== 'approved') return json({ error: 'Guardian seats are by application. You can pay once yours is accepted.' }, 403);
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
          ...(app ? { 'metadata[application]': app.id, customer_email: app.email } : {}),
        });
        if (app) {
          const saved = await changeApp(store, app.id, (a) => (a.status === 'approved' ? { ...a, sessions: [...a.sessions, session.id] } : null));
          if (!saved || !saved.sessions.includes(session.id)) return json({ error: 'That application is no longer open for payment.' }, 409);
        }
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
        const { n: mint, ts } = await nextStamp(store, 'mintCounter');
        const rec = await receipt({
          mint, ts, albumHash, first100: mint <= FIRST_HUNDRED,
          founder: lic.tier === 'founder', ...(lic.founderNo ? { founderNo: lic.founderNo } : {}),
        });
        await store.put('mint:' + mint, { licId: lic.id, albumHash, ts }, { ifNew: true });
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

      // ----- Cover badge: the "cover PIP" — a tier rune + stars whose colors
      // each member picks for themselves right after paying. Three choices
      // (main color, shadow color, glow intensity) are stored once per licence
      // and then permanently locked — no re-rolling later, by Red's call. -----
      if (req.method === 'GET' && route === 'badge') {
        const licToken = url.searchParams.get('license') || '';
        const lic = licToken ? await licenseFrom(licToken) : null;
        if (!lic) return json({ error: 'invalid license' }, 401);
        const rec = await store.get('badge:' + lic.id);
        return json({
          rune: BADGE_RUNES[lic.tier] ?? null,
          stars: BADGE_STARS[lic.tier] || { count: 0, color: null },
          set: !!rec,
          colors: rec ? rec.value : null,
        });
      }
      if (req.method === 'POST' && route === 'badge') {
        const { license, main, shadow, glow, handle } = await req.json();
        const lic = license ? await licenseFrom(license) : null;
        if (!lic) return json({ error: 'invalid license' }, 401);
        if (!isHex6(main) || !isHex6(shadow)) return json({ error: 'colors must be #rrggbb' }, 400);
        const g = Math.round(Number(glow));
        if (!Number.isFinite(g) || g < 10 || g > 100) return json({ error: 'glow must be 10-100' }, 400);
        const key = 'badge:' + lic.id;
        const existing = await store.get(key);
        if (existing) return json({ ok: true, locked: true, colors: existing.value }); // already chosen — permanent, by Red's call
        let assignedHandle = null;
        if (handle) { try { assignedHandle = await claimHandle(store, handle); } catch {} }
        const colors = { main, shadow, glow: g, handle: assignedHandle, ts: Date.now() };
        const won = await store.put(key, colors, { ifNew: true });
        const final = won ? colors : (await store.get(key)).value;
        return json({ ok: true, locked: true, colors: final });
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
        if (!canWrite(room, lic?.tier)) {
          // An attempt to post somewhere not permitted is exactly the kind of
          // unauthorized alteration Red's security feature targets: block,
          // don't just refuse.
          await blockIP(store, clientIp, 'unauthorized forum write: ' + room);
          return json({ blocked: true, appealPrefill: APPEAL_PREFILL }, 423);
        }
        const clean = String(text || '').trim().slice(0, 1200);
        if (!clean) return json({ error: 'empty post' }, 400);
        const who = String(name || (lic ? lic.tier : 'Guest')).trim().slice(0, 40) || 'Guest';
        const post = { name: who, text: clean, tier: lic?.tier || null, ts: Date.now() };
        await update(store, 'forum:' + room, { posts: [] }, (cur) => ({ posts: [...cur.posts, post].slice(-POST_LIMIT) }));
        if (lic && (lic.tier === 'artist' || lic.tier === 'guardian')) await touchSeat(store, lic.tier, lic.id);
        return json({ ok: true, post });
      }

      // ----- Guardian applications: apply, check the answer, and Red's decisions -----
      if (req.method === 'POST' && route === 'guardian-apply') {
        const { name, email, answers } = await req.json();
        try { return json({ ok: true, ref: await applyGuardian(store, { name, email, answers, clientIp }) }); }
        catch (e) { return json({ error: String(e.message || e) }, 400); }
      }
      if (req.method === 'POST' && route === 'guardian-status') {
        const app = await findApp(store, (await req.json()).ref);
        return app ? json({ status: app.status, name: app.name }) : json({ error: 'unknown application' }, 404);
      }
      if (req.method === 'POST' && route === 'dev-guardian-list') {
        const { u, p } = await req.json();
        if (!(await checkDev(store, u, p))) return json({ error: 'nope' }, 401);
        const applications = (await getApps(store)).map(a => ({ id: a.id, ref: a.id + '.' + a.key, name: a.name, email: a.email, answers: a.answers, ts: a.ts, status: a.status }));
        return json({ applications, open: await openGuardianSeats(store) });
      }
      if (req.method === 'POST' && route === 'dev-guardian-decide') {
        const { u, p, id, accept } = await req.json();
        if (!(await checkDev(store, u, p))) return json({ error: 'nope' }, 401);
        if (accept && await openGuardianSeats(store) <= 0) return json({ error: 'All 12 seats are taken or being held.' }, 409);
        const app = await changeApp(store, String(id || ''), (a) => (a.status === 'paid' ? null : { ...a, status: accept ? 'approved' : 'declined' }));
        if (!app) return json({ error: 'unknown application' }, 404);
        return json({ ok: true, status: app.status });
      }

      // ----- Handles: member display names, deduped per Red's "Sir Big Head" rule -----
      if (req.method === 'POST' && route === 'handle') {
        const { name } = await req.json();
        try { return json({ ok: true, handle: await claimHandle(store, name) }); }
        catch (e) { return json({ error: String(e.message || e) }, 400); }
      }

      // ----- Contact Red directly from the site -----
      if (req.method === 'POST' && route === 'contact') {
        const { email, message } = await req.json();
        try { await addContactMessage(store, { email, message, clientIp }); return json({ ok: true }); }
        catch (e) { return json({ error: String(e.message || e) }, 400); }
      }

      // ----- Analytics: fire-and-forget event log from the page -----
      if (req.method === 'POST' && route === 'track') {
        const { event, path, meta } = await req.json();
        await trackEvent(store, { event, path, clientIp, meta });
        return json({ ok: true });
      }

      // ----- Redeem one of Red's minted access codes -----
      if (req.method === 'POST' && route === 'redeem') {
        const { code } = await req.json();
        const rec = await redeemCode(store, String(code || '').toUpperCase());
        if (!rec) return json({ error: 'invalid or expired code' }, 400);
        return json({ ok: true, kind: rec.kind });
      }

      // ----- Red-only dev routes: mint/list/toggle codes, read contacts + analytics -----
      if (req.method === 'POST' && route === 'dev-codes-mint') {
        const { u, p, kind, expiresAt, note } = await req.json();
        if (!(await checkDev(store, u, p))) return json({ error: 'nope' }, 401);
        try { return json({ ok: true, code: await mintCode(store, { kind, expiresAt, note }) }); }
        catch (e) { return json({ error: String(e.message || e) }, 400); }
      }
      if (req.method === 'POST' && route === 'dev-codes-list') {
        const { u, p } = await req.json();
        if (!(await checkDev(store, u, p))) return json({ error: 'nope' }, 401);
        return json({ codes: await listCodes(store) });
      }
      if (req.method === 'POST' && route === 'dev-codes-toggle') {
        const { u, p, code, active } = await req.json();
        if (!(await checkDev(store, u, p))) return json({ error: 'nope' }, 401);
        const rec = await setCodeActive(store, code, active);
        if (!rec) return json({ error: 'unknown code' }, 404);
        return json({ ok: true, code: rec });
      }
      if (req.method === 'POST' && route === 'dev-contacts') {
        const { u, p } = await req.json();
        if (!(await checkDev(store, u, p))) return json({ error: 'nope' }, 401);
        const rec = await store.get('contact:list');
        return json({ messages: rec ? rec.value.list.slice().reverse() : [] });
      }
      if (req.method === 'POST' && route === 'dev-analytics') {
        const { u, p } = await req.json();
        if (!(await checkDev(store, u, p))) return json({ error: 'nope' }, 401);
        const rec = await store.get('analytics:log');
        return json(summarizeAnalytics(rec ? rec.value.list : []));
      }

      // ----- Lockout appeal message (the person explains themselves; only Red can lift it) -----
      if (req.method === 'POST' && route === 'appeal') {
        const { email, message } = await req.json();
        const clean = String(message || '').trim().slice(0, 2000);
        if (!clean) return json({ error: 'empty message' }, 400);
        const em = String(email || '').trim().slice(0, 200);
        await update(store, 'appeals', { list: [] }, (cur) => ({
          list: [...cur.list, { ip: clientIp || 'unknown', email: em, message: clean, ts: Date.now() }].slice(-200),
        }));
        return json({ ok: true });
      }
      // ----- Red-only: review appeals / lift a lockout (reuses the existing dev credential) -----
      if (req.method === 'POST' && route === 'dev-appeals') {
        const { u, p } = await req.json();
        if (!(await checkDev(store, u, p))) return json({ error: 'nope' }, 401);
        const rec = await store.get('appeals');
        return json({ appeals: rec ? rec.value.list.slice().reverse() : [] });
      }
      if (req.method === 'POST' && route === 'dev-unblock') {
        const { u, p, ip } = await req.json();
        if (!(await checkDev(store, u, p))) return json({ error: 'nope' }, 401);
        if (!ip) return json({ error: 'missing ip' }, 400);
        await unblockIP(store, ip);
        return json({ ok: true });
      }
      // ----- Red-only: has anyone tripped the lockout, and who's still blocked —
      // feeds the dashboard's red pulsing-frame alert and its unblock buttons. -----
      if (req.method === 'POST' && route === 'dev-blocks') {
        const { u, p } = await req.json();
        if (!(await checkDev(store, u, p))) return json({ error: 'nope' }, 401);
        const blocks = await listBlocks(store);
        return json({ blocks, activeCount: blocks.filter(b => b.active).length });
      }
      // ----- Red-only: clear the dashboard's red alert for one incident
      // without lifting the lockout itself; nothing is deleted. -----
      if (req.method === 'POST' && route === 'dev-blocks-ack') {
        const { u, p, ip } = await req.json();
        if (!(await checkDev(store, u, p))) return json({ error: 'nope' }, 401);
        if (!ip) return json({ error: 'missing ip' }, 400);
        const rec = await acknowledgeBlock(store, ip);
        if (!rec) return json({ error: 'unknown ip' }, 404);
        return json({ ok: true });
      }

      return json({ error: 'not found' }, 404);
    } catch (e) {
      return json({ error: String(e.message || e) }, 500);
    }
  }
  return { handle, issueLicense };
}

export { netlifyStore, TIERS, SEATS, ROOMS, BADGE_RUNES, BADGE_STARS, PERSONAL_RUNE };
