// Shared albums. Someone with a membership puts an album online; it gets its own link,
// and the link's preview picture is the square front of the album. Files are kept in
// pieces small enough for one request each. An update goes up beside the old copy and
// only replaces it once every piece has arrived.
import crypto from 'node:crypto';
import { verifyToken } from './core.mjs';
import { json, str, routeOf, update, asker, allow } from './shared.mjs';

export const PIECE = 4_000_000;            // Netlify takes about 4.5 MB of raw file per request
const FILE_MAX = 60_000_000, ALBUM_MAX = 150_000_000, PER_MEMBER = 60, INDEX = 'shares:index';
const FILE = /^(front|cover|video|t([0-9]|1[0-2])|s[0-2]|b[0-7])$/;
const sha = (v) => crypto.createHash('sha256').update(String(v)).digest('hex');
const newId = () => Array.from(crypto.randomBytes(10), (b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
const num = (v) => (Number.isFinite(v) ? v : null);
const link = (v) => { try { const u = new URL(str(v, 400)); return u.protocol === 'https:' ? u.href : ''; } catch { return ''; } };

export async function netlifyMedia() {
  const { getStore } = await import('@netlify/blobs');
  const s = getStore({ name: 'abcc-media', consistency: 'strong' });
  return { put: (k, v) => s.set(k, v), get: (k) => s.get(k, { type: 'arrayBuffer' }), has: async (k) => !!(await s.getMetadata(k)), del: (k) => s.delete(k) };
}
export function memoryMedia() {
  const m = new Map();
  return { put: async (k, v) => { m.set(k, v); }, get: async (k) => m.get(k) || null, has: async (k) => m.has(k), del: async (k) => { m.delete(k); }, size: () => m.size };
}
export const readShare = async (store, id) => (/^[a-z0-9]{10}$/.test(String(id || '')) ? (await store.get('share:' + id))?.value || null : null);
const pieceKey = (id, ver, k, i) => `${id}/${ver}/${k}/${i}`;

function cleanMeta(m) {
  const list = (v, n, f) => (Array.isArray(v) ? v.slice(0, n).map(f) : []);
  const b = m.badge && typeof m.badge === 'object' ? m.badge : null, hex = (v) => (/^#[0-9a-f]{6}$/i.test(v) ? v : '#4dbdf0');
  return {
    title: str(m.title, 120) || 'Untitled', artist: str(m.artist, 120), notes: str(m.notes, 8000),
    lyrics: list(m.lyrics, 13, (v) => str(v, 8000)), trackNames: list(m.trackNames, 13, (v) => str(v, 120)), clips: list(m.clips, 13, link),
    secretPlays: list(m.secretPlays, 3, (v) => Math.max(1, Math.min(999, Math.floor(Number(v)) || 1))),
    founder: !!m.founder, isSingle: !!m.isSingle, first100: !!m.first100,
    badge: b ? { rune: num(b.rune), stars: Math.max(0, Math.min(3, num(b.stars) || 0)), main: hex(b.main), shadow: hex(b.shadow), glow: num(b.glow) || 60, seed: num(b.seed) || 0 } : null,
    mint: num(m.mint), buildNumber: num(m.buildNumber), createdAt: num(m.createdAt), mintTs: num(m.mintTs),
    albumHash: /^[0-9a-f]{64}$/.test(m.albumHash) ? m.albumHash : null,
    marks: list(m.marks, 40, (v) => ({ r: num(v?.r) ?? .6, ang: num(v?.ang) ?? 0, track: num(v?.track) ?? 0, at: num(v?.at) ?? .5 })),
  };
}
function cleanFiles(list) {
  const out = {}; let total = 0;
  for (const f of Array.isArray(list) ? list.slice(0, 32) : []) {
    const size = Math.floor(Number(f?.size));
    if (!FILE.test(f?.k) || !(size > 0)) throw new Error('One of those files could not be read.');
    if (size > FILE_MAX) throw new Error('One of those files is over 60 MB, which is too big to put online.');
    total += size;
    out[f.k] = { size, type: /^(audio|video|image)\/[\w.+-]{1,60}$/.test(f.type) ? f.type : 'application/octet-stream', parts: Math.ceil(size / PIECE) };
  }
  if (total > ALBUM_MAX) throw new Error('This album is over 150 MB, which is too big to put online.');
  if (!out.front || out.front.parts > 1 || !out.t0) throw new Error('The album needs a cover and at least one track.');
  return out;
}

export function withShares(core, { store, media }) {
  const wipe = async (id, ver, files) => { for (const [k, f] of Object.entries(files || {})) for (let i = 0; i < f.parts; i++) await media.del(pieceKey(id, ver, k, i)).catch(() => {}); };
  const owned = (rec, key) => rec && key && sha(key) === rec.keyHash;
  async function stop(rec, removed) {
    await update(store, 'share:' + rec.id, null, (r) => ({ ...r, live: false, pending: null, removed: r.removed || removed }));
    await update(store, INDEX, { list: [] }, (c) => ({ list: c.list.filter((x) => x.id !== rec.id) }));
    await wipe(rec.id, rec.ver, rec.files); if (rec.pending) await wipe(rec.id, rec.pending.ver, rec.pending.files);
  }

  const GETS = ['share-get', 'share-file'], POSTS = ['share-start', 'share-part', 'share-done', 'share-stop', 'dev-share-list', 'dev-share-stop'];
  async function handle(req, ip) {
    const route = routeOf(req);
    if (!(req.method === 'GET' ? GETS : req.method === 'POST' ? POSTS : []).includes(route)) return core.handle(req, ip);
    const q = new URL(req.url).searchParams;
    try {
      if (route === 'share-get') {
        const rec = await readShare(store, q.get('id'));
        return rec?.live ? json({ id: rec.id, ver: rec.ver, meta: rec.meta, files: rec.files }) : json({ error: 'That album is not online.' }, 404);
      }
      if (route === 'share-file') {
        const rec = await readShare(store, q.get('id')), k = q.get('k'), i = Number(q.get('i')), f = FILE.test(k) && rec?.files?.[k];
        const data = rec?.live && f && String(rec.ver) === q.get('v') && Number.isInteger(i) && i >= 0 && i < f.parts ? await media.get(pieceKey(rec.id, rec.ver, k, i)) : null;
        if (!data) return json({ error: 'not found' }, 404);
        // always handed over as plain data, so nothing uploaded can ever run as a page
        return new Response(data, { headers: { 'content-type': 'application/octet-stream', 'x-content-type-options': 'nosniff', 'content-disposition': 'attachment', 'cache-control': 'private, max-age=86400' } });
      }
      if (route === 'share-part') {
        const rec = await readShare(store, q.get('id')), k = q.get('k'), i = Number(q.get('i'));
        if (!owned(rec, req.headers.get('x-share-key'))) return json({ error: 'not yours' }, 403);
        const f = FILE.test(k) && rec.pending?.files[k];
        if (!f || !Number.isInteger(i) || i < 0 || i >= f.parts) return json({ error: 'unexpected piece' }, 400);
        const data = await req.arrayBuffer();
        if (data.byteLength !== (i === f.parts - 1 ? f.size - PIECE * (f.parts - 1) : PIECE)) return json({ error: 'That piece arrived incomplete.' }, 400);
        const head = new Uint8Array(data.slice(0, 3));
        if (k === 'front' && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) return json({ error: 'The cover picture could not be read.' }, 400);
        await media.put(pieceKey(rec.id, rec.pending.ver, k, i), data);
        return json({ ok: true });
      }
      const d = await req.json(), ask = asker(core, req, ip);
      if (route.startsWith('dev-')) {
        const login = await ask('dev-contacts', 'POST', { u: d.u, p: d.p });
        if (!login.ok) return login;
        if (route === 'dev-share-list') return json({ albums: ((await store.get(INDEX))?.value.list || []).slice(-200).reverse().map(({ id, title, artist, ts, size }) => ({ id, title, artist, ts, size })) });
        const rec = await readShare(store, d.id); if (!rec) return json({ error: 'unknown album' }, 404);
        await stop(rec, true); return json({ ok: true });
      }
      const open = await ask('status', 'GET');
      if (!open.ok) return open; // locked out
      const mine = d.id ? await readShare(store, d.id) : null;
      if (d.id && !owned(mine, d.key)) return json({ error: 'That link belongs to someone else.' }, 403);
      if (route === 'share-start') {
        const keys = await store.get('signingKey'), lic = keys && d.license ? verifyToken(keys.value.publicJwk, d.license) : null;
        if (!lic || lic.kind !== 'license') return json({ error: 'Putting an album online needs a membership.' }, 401);
        if (!(await allow(store, 'share:' + lic.id, 30, 60 * 60 * 1000))) return json({ error: 'That is a lot of albums at once. Try again in an hour.' }, 429);
        if (mine?.removed) return json({ error: 'That album was taken down by the site owner.' }, 403);
        const meta = cleanMeta(d.meta || {}), files = cleanFiles(d.files);
        if (mine) {
          if (mine.pending) await wipe(mine.id, mine.pending.ver, mine.pending.files);
          const next = await update(store, 'share:' + mine.id, null, (r) => ({ ...r, pending: { ver: Math.max(r.ver, r.pending?.ver || 0) + 1, meta, files } }));
          return json({ id: mine.id, key: d.key, ver: next.pending.ver, piece: PIECE });
        }
        if (((await store.get(INDEX))?.value.list || []).filter((x) => x.lic === lic.id).length >= PER_MEMBER) return json({ error: `You have ${PER_MEMBER} albums online, which is the most one member can have. Take one offline first.` }, 409);
        const id = newId(), key = crypto.randomBytes(16).toString('hex');
        await store.put('share:' + id, { id, lic: lic.id, keyHash: sha(key), ver: 0, live: false, meta: null, files: null, pending: { ver: 1, meta, files }, ts: Date.now() }, { ifNew: true });
        return json({ id, key, ver: 1, piece: PIECE });
      }
      if (!mine) return json({ error: 'unknown album' }, 404);
      if (route === 'share-stop') { await stop(mine, false); return json({ ok: true }); }
      const p = mine.pending; if (!p) return json({ error: 'nothing waiting' }, 409);
      for (const [k, f] of Object.entries(p.files)) for (let i = 0; i < f.parts; i++) if (!(await media.has(pieceKey(mine.id, p.ver, k, i)))) return json({ error: 'Some of the album did not arrive.', missing: [k, i] }, 409);
      await update(store, 'share:' + mine.id, null, (r) => ({ ...r, live: true, ver: p.ver, meta: p.meta, files: p.files, pending: null }));
      const size = Object.values(p.files).reduce((n, f) => n + f.size, 0);
      await update(store, INDEX, { list: [] }, (c) => ({ list: [...c.list.filter((x) => x.id !== mine.id), { id: mine.id, lic: mine.lic, title: p.meta.title, artist: p.meta.artist, ts: Date.now(), size }] }));
      if (mine.files) await wipe(mine.id, mine.ver, mine.files);
      return json({ ok: true, id: mine.id, ver: p.ver });
    } catch (e) {
      return json({ error: String(e.message || e) }, 400);
    }
  }
  return { handle };
}

const h = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Same script lock as netlify.toml, whose headers do not reach pages made by a function.
export const SCRIPT_LOCK = "script-src 'self' 'sha256-LMRQHBdmpsf967ulA3yK5RgCPvlK95SIl24M+V9wplg=' https://cdnjs.cloudflare.com https://cdn.jsdelivr.net/npm/three@0.170.0/; object-src 'none'; base-uri 'self'; frame-ancestors 'self'";
// The page behind a link: the normal site, told which album it is, with a preview that shows the square cover.
export async function albumPage(req, { store, media, page }) {
  const url = new URL(req.url), [, , id, pic] = url.pathname.split('/'), rec = await readShare(store, id), live = !!rec?.live;
  if (pic === 'cover.jpg') {
    const data = live ? await media.get(pieceKey(id, rec.ver, 'front', 0)) : null;
    return data ? new Response(data, { headers: { 'content-type': 'image/jpeg', 'x-content-type-options': 'nosniff', 'cache-control': 'public, max-age=600' } }) : new Response('Not found', { status: 404 });
  }
  const here = `${url.origin}/a/${h(live ? id : '')}`, name = live ? rec.meta.title + (rec.meta.artist ? ' by ' + rec.meta.artist : '') : 'Album Builder Cypher Codex';
  const say = live ? 'A CD pressed on Album Builder Cypher Codex. Tap the cover to open the case and play it.' : 'This album is not online any more.';
  const head = `<base href="/"><meta name="shared-album" content="${live ? h(id) : 'gone'}">
<meta name="description" content="${h(say)}"><meta property="og:type" content="music.album"><meta property="og:site_name" content="Album Builder Cypher Codex"><meta property="og:title" content="${h(name)}"><meta property="og:description" content="${h(say)}"><meta property="og:url" content="${here}">
${live ? `<meta property="og:image" content="${here}/cover.jpg?v=${rec.ver}"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="1200"><meta property="og:image:alt" content="Front cover of ${h(name)}"><meta name="twitter:card" content="summary"><meta name="twitter:title" content="${h(name)}"><meta name="twitter:description" content="${h(say)}"><meta name="twitter:image" content="${here}/cover.jpg?v=${rec.ver}">` : ''}`;
  const html = (await page()).replace('<head>', () => '<head>\n' + head).replace(/<title>[^<]*<\/title>/, () => `<title>${h(name)}</title>`);
  return new Response(html, { status: live ? 200 : 404, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', 'content-security-policy': SCRIPT_LOCK, 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin' } });
}
