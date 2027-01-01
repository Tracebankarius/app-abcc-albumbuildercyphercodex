// Starts the watch a few minutes ahead (10:18, 10:22 and 10:26 GMT on 1 January). Three starts, one press.
export const config = { schedule: '18,22,26 10 1 1 *' };

export default async () => { await fetch(new URL('/moment-press', process.env.URL), { method: 'POST' }); };
