// Every shared album's own page (/a/...) and the square cover its link shows.
import { netlifyStore } from '../../lib/core.mjs';
import { albumPage, netlifyMedia } from '../../lib/share.mjs';

export const config = { path: '/a/*' };

export default async (req) => albumPage(req, {
  store: await netlifyStore(), media: await netlifyMedia(),
  page: async () => (await fetch(new URL('/', req.url))).text(),
});
