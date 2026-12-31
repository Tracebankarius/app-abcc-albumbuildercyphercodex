// Songs brought into the Forge from a link, and reports about albums that are online.
// A link has to lead straight to a sound file. Pages, streaming sites and private addresses are turned
// away, and the file comes through in pieces small enough for one answer each.
import http from 'node:http';
import https from 'node:https';
import dns from 'node:dns';
import net from 'node:net';
import crypto from 'node:crypto';
import { json, str, routeOf, update, asker, allow } from './shared.mjs';
import { readShare, PIECE } from './share.mjs';

const SONG_MAX = 60_000_000, HOUR = 60 * 60 * 1000, REPORTS = 'shares:reports';
const STREAMING = /(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com|googlevideo\.com|spotify\.com|scdn\.co|spotifycdn\.com|music\.apple\.com|itunes\.apple\.com|tidal\.com|deezer\.com|dzcdn\.net|pandora\.com|music\.amazon\.[a-z.]+|tiktok\.com|instagram\.com|facebook\.com|fbcdn\.net|netflix\.com)$/i;

/* ---------- only addresses on the open internet ---------- */
const closed = new net.BlockList();
for (const [a, n] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 3]]) closed.addSubnet(a, n, 'ipv4');
const open6 = new net.BlockList(); open6.addSubnet('2000::', 3, 'ipv6');
const odd6 = new net.BlockList(); for (const [a, n] of [['2001::', 23], ['2001:db8::', 32], ['2002::', 16], ['3fff::', 20]]) odd6.addSubnet(a, n, 'ipv6');
export const isPublic = (ip) => (net.isIPv4(ip) ? !closed.check(ip, 'ipv4') : net.isIPv6(ip) ? open6.check(ip, 'ipv6') && !odd6.check(ip, 'ipv6') : false);
// The address is checked at the moment of connecting, so a name can't be switched to a private one in between.
const lookup = (host, opts, done) => dns.lookup(host, { ...opts, all: true }, (e, all) => {
  if (e) return done(e);
  if (!all.length || !all.every((a) => isPublic(a.address))) return done(new Error('private address'));
  return opts.all ? done(null, all) : done(null, all[0].address, all[0].family);
});

/* ---------- reading the link ---------- */
export function tidyLink(raw) {
  let u; try { u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : 'https://' + raw); } catch { throw new Error("That doesn't look like a link."); }
  const drive = /^(drive|docs)\.google\.com$/.test(u.hostname) && (/\/d\/([\w-]{10,})/.exec(u.pathname)?.[1] || u.searchParams.get('id'));
  if (drive) return new URL('https://drive.usercontent.google.com/download?export=download&confirm=t&id=' + encodeURIComponent(drive));
  if (/(^|\.)dropbox\.com$/.test(u.hostname)) { u.searchParams.delete('raw'); u.searchParams.set('dl', '1'); }
  return u;
}
function check(u) {
  if (!/^https?:$/.test(u.protocol) || u.username || u.password || u.port) throw new Error("That link can't be used. It needs to be an ordinary web link.");
  if (STREAMING.test(u.hostname)) throw new Error("Songs can't be taken from streaming and social sites like that one. Use a link that goes straight to the song file.");
  const host = u.hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(host) && !isPublic(host)) throw new Error("That link can't be used.");
}
const ask = (u, from) => new Promise((ok, no) => {
  const r = (u.protocol === 'https:' ? https : http).get(u, { lookup, timeout: 9000, headers: { 'user-agent': 'AlbumBuilderCypherCodex/1.0 (+https://albumbuildercyphercodex.com)', accept: 'audio/*,application/octet-stream;q=0.9,*/*;q=0.1', 'accept-encoding': 'identity', range: `bytes=${from}-${from + PIECE}` } }, ok);
  r.on('timeout', () => r.destroy(new Error('slow'))); r.on('error', no);
});
async function visit(u, from) {
  for (let hop = 0; hop < 6; hop++) {
    check(u);
    let res; try { res = await ask(u, from); } catch { throw new Error("That site didn't answer. Check the link and try again."); }
    if (![301, 302, 303, 307, 308].includes(res.statusCode)) return { res, u };
    res.destroy(); u = new URL(res.headers.location || '', u);
  }
  throw new Error('That link keeps moving on to somewhere else.');
}

/* ---------- is it really a song? ---------- */
export function soundType(b, said = '') {
  const t = (i, n) => b.toString('latin1', i, i + n);
  if (t(0, 3) === 'ID3') return ['audio/mpeg', 'mp3'];
  if (t(0, 4) === 'fLaC') return ['audio/flac', 'flac'];
  if (t(0, 4) === 'OggS') return ['audio/ogg', 'ogg'];
  if (t(0, 4) === 'RIFF' && t(8, 4) === 'WAVE') return ['audio/wav', 'wav'];
  if (t(4, 4) === 'ftyp' && (/^M4[AB] /.test(t(8, 4)) || /^audio\//.test(said))) return ['audio/mp4', 'm4a'];
  if (b.length > 3 && b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3 && /^audio\//.test(said)) return ['audio/webm', 'webm'];
  if (b.length > 2 && b[0] === 0xff && (b[1] & 0xf6) === 0xf0) return ['audio/aac', 'aac'];
  if (b.length > 2 && b[0] === 0xff && (b[1] & 0xe0) === 0xe0 && (b[1] & 0x18) !== 0x08 && (b[1] & 6) && (b[2] & 0xf0) !== 0xf0) return ['audio/mpeg', 'mp3'];
  return null;
}
function songName(res, u) {
  const d = res.headers['content-disposition'] || '', star = /filename\*=(?:UTF-8'')?([^;]+)/i.exec(d)?.[1], plain = /filename="?([^";]+)/i.exec(d)?.[1];
  let n = ''; try { n = star ? decodeURIComponent(star.replace(/"/g, '')) : plain ? Buffer.from(plain, 'latin1').toString('utf8') : decodeURIComponent(u.pathname.split('/').pop()); } catch { /* keep the plain name */ }
  return str(n.replace(/[\u0000-\u001f\\/]/g, ' ').replace(/\.[a-z0-9]{2,4}$/i, ''), 100) || 'Song';
}
async function piece(link, from) {
  const { res, u } = await visit(link, from), said = String(res.headers['content-type'] || '').toLowerCase();
  try {
    if (res.statusCode === 416) throw new Error('The song changed while it was coming through. Try again.');
    if (res.statusCode === 401 || res.statusCode === 403) throw new Error("That file is private. Its owner has to let anyone with the link open it.");
    if (res.statusCode !== 200 && res.statusCode !== 206) throw new Error("There's no song at that link.");
    if (/^text\/html/.test(said)) throw new Error("That link opens a web page, not a song file. If the site has a download button, use that, then add the song with Choose files.");
    const part = res.statusCode === 206 && /bytes (\d+)-\d+\/(\d+|\*)/.exec(res.headers['content-range'] || ''), start = part ? Number(part[1]) : 0;
    if (start > from) throw new Error('The song could not be read.');
    const size = part ? (part[2] === '*' ? null : Number(part[2])) : Number(res.headers['content-length']) || null;
    if (size > SONG_MAX) throw new Error('That song is over 60 MB, which is too big.');
    let skip = from - start, got = 0; const bits = [], stop = setTimeout(() => res.destroy(new Error('slow')), 20000);
    try { for await (const c of res) { const b = skip ? c.subarray(Math.min(skip, c.length)) : c; skip -= c.length - b.length; bits.push(b); got += b.length; if (got > PIECE) break; } } catch { throw new Error('The song stopped coming through. Try again.'); } finally { clearTimeout(stop); }
    const all = Buffer.concat(bits);
    return { data: all.subarray(0, PIECE), last: all.length <= PIECE, size, said, name: songName(res, u) };
  } finally { res.destroy(); }
}

export function withSongLinks(core, { store }) {
  async function handle(req, ip) {
    const route = routeOf(req);
    if (req.method !== 'POST' || !['song-link', 'share-report', 'dev-report-list', 'dev-report-clear'].includes(route)) return core.handle(req, ip);
    try {
      const d = await req.json(), inner = asker(core, req, ip);
      if (route.startsWith('dev-')) {
        const login = await inner('dev-contacts', 'POST', { u: d.u, p: d.p });
        if (!login.ok) return login;
        if (route === 'dev-report-clear') await update(store, REPORTS, { list: [] }, (c) => ({ list: c.list.filter((x) => x.rid !== d.rid) }));
        const list = (await store.get(REPORTS))?.value.list || [], out = [];
        for (const x of list.slice().reverse()) out.push({ ...x, live: !!(await readShare(store, x.id))?.live });
        return json({ reports: out });
      }
      const open = await inner('status', 'GET');
      if (!open.ok) return open; // locked out
      const who = crypto.createHash('sha256').update(String(ip || 'unknown')).digest('hex').slice(0, 24);
      if (route === 'share-report') {
        const rec = await readShare(store, d.id), why = str(d.why, 1000);
        if (!rec?.live) return json({ error: 'That album is not online any more.' }, 404);
        if (why.length < 5) return json({ error: 'Please say what is wrong.' }, 400);
        if (!(await allow(store, 'report:' + who, 6, HOUR))) return json({ error: 'That is a lot of reports. Try again in an hour.' }, 429);
        await update(store, REPORTS, { list: [] }, (c) => ({ list: [...c.list, { rid: crypto.randomBytes(6).toString('hex'), id: rec.id, title: rec.meta.title, artist: rec.meta.artist, why, contact: str(d.contact, 120), ts: Date.now() }].slice(-200) }));
        return json({ ok: true });
      }
      if (d.allowed !== true) return json({ error: "Tick the box to say you're allowed to download this song." }, 400);
      const link = tidyLink(str(d.url, 2000)), from = Math.floor(Number(d.from) || 0), mark = crypto.createHash('sha256').update(link.href).digest('hex').slice(0, 24);
      if (from < 0 || from % PIECE || from >= SONG_MAX) return json({ error: 'unexpected piece' }, 400);
      if (from === 0 && !(await allow(store, 'song:' + who, 40, HOUR))) return json({ error: 'That is a lot of songs at once. Try again in an hour.' }, 429);
      // Later pieces only for a link whose first piece was a song. The pass goes with the phone, because its address can change on mobile data.
      const pem = (await store.get('signingKey'))?.value.privatePem || '', stamp = (ts) => ts + '.' + crypto.createHmac('sha256', 'song|' + pem).update(mark + '|' + ts).digest('hex');
      if (from > 0) {
        const pass = str(d.pass, 100), ts = Number(pass.split('.')[0]) || 0, want = stamp(ts);
        if (!pem || pass.length !== want.length || !crypto.timingSafeEqual(Buffer.from(pass), Buffer.from(want)) || Date.now() - ts > HOUR) return json({ error: 'Start that song again.' }, 409);
      }
      const got = await piece(link, from), head = { 'x-song-last': got.last ? '1' : '0', 'x-song-size': String(got.size || 0) };
      if (from === 0) {
        const kind = soundType(got.data, got.said);
        if (!kind) return json({ error: "That link doesn't lead to a song file. It needs to be a file like MP3, WAV, FLAC, M4A or OGG." }, 415);
        Object.assign(head, { 'x-song-type': kind[0], 'x-song-name': encodeURIComponent(got.name + '.' + kind[1]) });
        head['x-song-pass'] = stamp(Date.now());
      }
      return new Response(got.data, { headers: { ...head, 'content-type': 'application/octet-stream', 'x-content-type-options': 'nosniff', 'content-disposition': 'attachment', 'cache-control': 'no-store' } });
    } catch (e) {
      return json({ error: String(e.message || e) }, 400);
    }
  }
  return { handle };
}
