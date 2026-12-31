// The home screen icon, drawn from the same geometry as the site: Metatron's Cube (13 circles, every
// centre joined) inside a shining CD rim. Answers /icons/512.png, /icons/192.png and /icons/180.png.
import { deflateSync, crc32 } from 'node:zlib';

export const config = { path: '/icons/*' };

const U = 70, R = 35, centres = [[0, 0]];
for (const k of [1, 2]) for (let a = 30; a < 390; a += 60) centres.push([k * U * Math.cos(a * Math.PI / 180), k * U * Math.sin(a * Math.PI / 180)]);
const lines = centres.flatMap((a, i) => centres.slice(i + 1).map(b => [a[0], a[1], b[0] - a[0], b[1] - a[1]]));
const rim = [[234, 246, 255], [92, 200, 255], [63, 107, 255], [165, 107, 255], [234, 246, 255], [255, 215, 122], [255, 176, 46], [143, 227, 255]];

function colour(x, y, px) {
  const r = Math.hypot(x, y), t = Math.min(1, r / 300), cover = (d, half) => Math.max(0, Math.min(1, (half - d) / px + .5));
  let c = [14 - 11 * t, 44 - 38 * t, 96 - 78 * t];
  const mix = (to, k) => { c = c.map((v, i) => v + (to[i] - v) * k); };
  mix([42, 157, 255], .75 * Math.exp(-Math.abs(r - 196) / 13));
  mix([3, 8, 23], .85 * cover(r, 190));
  const turn = ((Math.atan2(y, x) / Math.PI + 1) * rim.length) % rim.length, n = Math.floor(turn), f = turn - n, p = rim[n], q = rim[(n + 1) % rim.length];
  mix(p.map((v, i) => v + (q[i] - v) * f), cover(Math.abs(r - 194), 5));
  let line = 1e9, ring = 1e9;
  for (const [ax, ay, dx, dy] of lines) { const h = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))); line = Math.min(line, Math.hypot(x - ax - dx * h, y - ay - dy * h)); }
  for (const [ax, ay] of centres) ring = Math.min(ring, Math.abs(Math.hypot(x - ax, y - ay) - R));
  mix([60, 170, 255], .3 * Math.exp(-line / 5)); mix([96, 204, 255], .9 * cover(line, 1.5));
  mix([255, 160, 30], .4 * Math.exp(-ring / 6)); mix([255, 217, 138], cover(ring, 4));
  mix([255, 255, 255], cover(r, 13));
  return c;
}

function draw(size) {
  const raw = Buffer.alloc((size * 3 + 1) * size), px = 512 / size;
  for (let y = 0, o = 0; y < size; y++) { raw[o++] = 0; for (let x = 0; x < size; x++) for (const v of colour((x + .5) * px - 256, (y + .5) * px - 256, px)) raw[o++] = Math.round(v); }
  const part = (type, data) => { const b = Buffer.alloc(data.length + 12); b.writeUInt32BE(data.length, 0); b.write(type, 4, 'latin1'); data.copy(b, 8); b.writeUInt32BE(crc32(b.subarray(4, data.length + 8)), data.length + 8); return b; };
  const head = Buffer.alloc(13); head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', head), part('IDAT', deflateSync(raw)), part('IEND', Buffer.alloc(0))]);
}

const drawn = {};
export default async req => {
  const size = { '512.png': 512, '192.png': 192, '180.png': 180 }[new URL(req.url).pathname.split('/').pop()];
  if (!size) return new Response('Not found', { status: 404 });
  drawn[size] ||= draw(size);
  return new Response(drawn[size], { headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=86400' } });
};
