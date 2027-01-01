// Waits for the moment and presses the album that's loaded for number 1. Calling it early, late or twice does nothing.
import { siteStore, pressFirst, MOMENT } from '../../lib/fresh.mjs';

export const config = { background: true, path: '/moment-press' };

export default async () => {
  const left = MOMENT - Date.now();
  if (left > 13 * 60 * 1000 || left < -60 * 60 * 1000) return;
  const ts = await pressFirst(await siteStore());
  console.log(ts ? 'Number 1 pressed at ' + new Date(ts).toISOString() : 'Nothing to press');
};
