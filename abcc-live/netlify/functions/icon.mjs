// The home screen icon: /icons/512.png, /icons/192.png and /icons/180.png.
import { p192, p180 } from '../../lib/icons.mjs';
import a from '../../lib/icon512a.mjs';
import b from '../../lib/icon512b.mjs';

export const config = { path: '/icons/*' };

const pics = { '512.png': a + b, '192.png': p192, '180.png': p180 };

export default async req => {
  const pic = pics[new URL(req.url).pathname.split('/').pop()];
  if (!pic) return new Response('Not found', { status: 404 });
  return new Response(Buffer.from(pic, 'base64'), { headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=86400' } });
};
