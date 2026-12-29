// Monthly art contest. Entries come here from every phone; Red looks at each one
// before it shows on the public Wall of Fame, and crowns one winner a month.
import crypto from 'node:crypto';
import { json, str, routeOf, update, asker } from './shared.mjs';

const KEY = 'contest:entries';
const MAX = 3000;
const PER_MONTH = 5;
const month = () => new Date(Date.now() + 10 * 3600 * 1000).toISOString().slice(0, 7); // Brisbane time

export function withContest(core, { store }) {
  const all = async () => (await store.get(KEY))?.value.list || [];
  async function handle(req, ip) {
    const route = routeOf(req);
    const get = req.method === 'GET' && ['contest-list', 'contest-art'].includes(route);
    const post = req.method === 'POST' && ['contest-enter', 'dev-contest-list', 'dev-contest-art', 'dev-contest-decide'].includes(route);
    if (!get && !post) return core.handle(req, ip);
    const ask = asker(core, req, ip);
    try {
      if (route === 'contest-list') {
        const list = (await all()).filter(e => e.status === 'shown').map(({ id, name, desc, month, ts, crowned }) => ({ id, name, desc, month, ts, crowned: !!crowned }));
        return json({ month: month(), entries: list });
      }
      if (route === 'contest-art') {
        const id = str(new URL(req.url).searchParams.get('id'), 40);
        const e = (await all()).find(x => x.id === id && x.status === 'shown');
        const art = e && await store.get('contest:art:' + id);
        if (!art) return json({ error: 'not found' }, 404);
        return new Response(Buffer.from(art.value.b64, 'base64'), { headers: { 'content-type': 'image/jpeg', 'x-content-type-options': 'nosniff', 'cache-control': 'public, max-age=300' } });
      }
      const d = await req.json();
      const open = await ask('status', 'GET');
      if (!open.ok) return open; // locked out
      if (route === 'contest-enter') {
        const name = str(d.name, 60), desc = str(d.desc, 288), art = d.art, m = month();
        if (!name) return json({ error: 'Add your name or handle.' }, 400);
        if (desc.length < 69) return json({ error: 'The description needs at least 69 characters.' }, 400);
        if (typeof art !== 'string' || art.length > 1_200_000 || !/^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(art)) return json({ error: 'That picture could not be read. Try a different one.' }, 400);
        const entry = { id: crypto.randomBytes(8).toString('hex'), name, desc, month: m, ts: Date.now(), ip: ip || 'unknown', status: 'new' };
        const full = (list) => list.length >= MAX || list.filter(e => e.ip === entry.ip && e.month === m).length >= PER_MONTH;
        if (full(await all())) return json({ error: "That's the most entries we can take from you this month." }, 429);
        await store.put('contest:art:' + entry.id, { b64: art }, { ifNew: true });
        await update(store, KEY, { list: [] }, (c) => ({ list: full(c.list) ? c.list : [...c.list, entry] }));
        return json({ ok: true });
      }
      const login = await ask('dev-contacts', 'POST', { u: d.u, p: d.p });
      if (!login.ok) return login;
      if (route === 'dev-contest-list') return json({ month: month(), entries: (await all()).map(({ ip: _ip, ...e }) => e) });
      if (route === 'dev-contest-art') {
        const art = await store.get('contest:art:' + str(d.id, 40));
        return art ? json({ b64: art.value.b64 }) : json({ error: 'not found' }, 404);
      }
      const act = str(d.act, 10);
      if (!['show', 'hide', 'crown'].includes(act)) return json({ error: 'unknown action' }, 400);
      let hit = false;
      await update(store, KEY, { list: [] }, (c) => {
        const it = c.list.find(e => e.id === d.id); hit = !!it;
        return { list: c.list.map(e => {
          if (it && act === 'crown' && e.month === it.month) return { ...e, crowned: e === it, status: e === it ? 'shown' : e.status };
          if (e !== it) return e;
          return act === 'hide' ? { ...e, status: 'hidden', crowned: false } : { ...e, status: 'shown' };
        }) };
      });
      return hit ? json({ ok: true }) : json({ error: 'unknown entry' }, 404);
    } catch (e) {
      return json({ error: String(e.message || e) }, 500);
    }
  }
  return { handle };
}
