// Email on every account: sign in with a username or an email, and a "forgot password" link sent to the email.
// Sits in front of the member accounts (members.mjs) and the owner's sign-up (fresh.mjs).
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { json, str, routeOf, update, allow } from './shared.mjs';

const scrypt = promisify(crypto.scrypt), sha = (v) => crypto.createHash('sha256').update(v).digest('hex');
const QUARTER = 15 * 60 * 1000, HOUR = 60 * 60 * 1000;
export const cleanMail = (v) => { const m = str(v, 200).toLowerCase(); return /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/.test(m) ? m : ''; };
const mailKey = (m) => 'mail:' + sha(m), acctKey = (n) => 'acct:' + sha(str(n, 40).replace(/\s+/g, ' ').toLowerCase());
// Any characters, spaces included. A space at the very start or end is nearly always the keyboard's, so it's dropped both when it's set and when it's used.
const cleanPass = (v) => String(v || '').trim();

// The same username can be picked 300 times: Bob, Bob1st to Bob99th, Big HEAD Bob, Big HEAD Bob1st to 99th,
// then FATHEAD BOB, FATHEAD BOB1ST to 99TH.
const nth = (n) => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
export function sameName(name, n) { // n = how many already have it
  const tail = n % 100 ? nth(n % 100) : '';
  return n < 100 ? name + tail : n < 200 ? 'Big HEAD ' + name + tail : ('FATHEAD ' + name + tail).toUpperCase();
}

// Sends through Resend once its key is in Netlify as RESEND_API_KEY.
export function resendMailer(key, from) {
  if (!key) return null;
  return async (to, subject, text) => {
    const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' }, body: JSON.stringify({ from, to: [to], subject, text }) });
    if (!r.ok) { console.error('mail not sent', r.status, (await r.text()).slice(0, 300)); throw new Error('mail'); }
  };
}

export function withEmail(core, { store, mailer = null, siteUrl = '' }) {
  const ownerOf = async (mail) => { // the account that really has this email now
    const key = (await store.get(mailKey(mail)))?.value.key, acct = key && (await store.get(key))?.value;
    return acct && acct.email === mail ? { key, acct } : null;
  };
  const pass = (req, ip, body) => core.handle(new Request(req.url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }), ip);
  const claim = (mail, key) => update(store, mailKey(mail), null, () => ({ key }));

  async function create(req, ip, d, route) {
    const mail = cleanMail(d.email);
    if (!mail) return json({ error: "That email address doesn't look right.", field: 'email' }, 400);
    if (await ownerOf(mail)) return json({ error: 'That email already has an account. Sign in, or use Forgot password.', field: 'email' }, 409);
    const asked = str(d.name, 40).replace(/\s+/g, ' '), first = route === 'first-signup', tally = 'names:' + sha(asked.toLowerCase());
    const held = first ? null : (await store.get('first:signup'))?.value.key; // the owner's name is his while it waits
    let n = first ? 0 : (await store.get(tally))?.value.n || 0, res;
    for (;; n++) {
      if (n >= 300) return json({ error: 'That username has been picked 300 times. Try another.', field: 'name' }, 409);
      const name = sameName(asked, n), k = acctKey(name);
      if (n && name.length > 40) return json({ error: 'That username is taken. Try a shorter one.', field: 'name' }, 409);
      if (k === held || await store.get(k)) continue;
      res = await pass(req, ip, { ...d, name, password: cleanPass(d.password) });
      if (res.status !== 409) break; // someone else took it in the same instant: on to the next
    }
    if (!res.ok) return res;
    const out = await res.json(), key = acctKey(out.name);
    if (!first) await update(store, tally, { n: 0 }, (c) => ({ n: Math.max(c.n, n + 1) }));
    if (n) out.problem = [`${asked} was already taken, so your username is ${out.name}. Sign in with that or your email.`, out.problem].filter(Boolean).join(' ');
    if (route === 'first-signup') await update(store, 'first:signup', null, (s) => ({ ...s, acct: { ...s.acct, email: mail } }));
    else await update(store, key, null, (a) => ({ ...a, email: mail }));
    await claim(mail, key);
    return json(out);
  }
  async function login(req, ip, d) {
    const mail = cleanMail(d.name), name = mail ? (await ownerOf(mail))?.acct.name || d.name : d.name;
    const first = await pass(req, ip, { ...d, name, password: cleanPass(d.password) });
    return first.status === 401 && cleanPass(d.password) !== String(d.password || '') ? pass(req, ip, { ...d, name }) : first;
  }
  async function forgot(d, ip) {
    const mail = cleanMail(d.email);
    if (!mail) return json({ error: "That email address doesn't look right." }, 400);
    if (!mailer) return json({ error: "Email links aren't switched on yet. Use your recovery code instead." }, 503);
    if (!(await allow(store, 'forgot:' + sha(mail), 4, HOUR)) || !(await allow(store, 'forgotip:' + ip, 15, HOUR))) return json({ error: 'Too many tries. Wait an hour and try again.' }, 429);
    const who = await ownerOf(mail);
    if (who) {
      const token = crypto.randomBytes(32).toString('hex');
      await store.put('reset:' + sha(token), { key: who.key, ver: who.acct.ver, ts: Date.now() }, { ifNew: true });
      try {
        await mailer(mail, 'Set a new password', `Hello ${who.acct.name},\n\nOpen this link to set a new password for Album Builder Cypher Codex:\n\n${siteUrl}/#reset=${token}\n\nIt works once, for one hour. If you didn't ask for it, you can ignore this email and nothing changes.\n`);
      } catch (e) { return json({ error: "The email couldn't be sent just now. Try again in a few minutes." }, 502); }
    }
    return json({ ok: true }); // the same answer either way, so nobody can find out who has an account
  }
  async function reset(d, ip) {
    if (!(await allow(store, 'reset:' + ip, 20, QUARTER))) return json({ error: 'Too many tries. Wait 15 minutes and try again.' }, 429);
    const password = cleanPass(d.password);
    if (password.length < 8 || password.length > 200) return json({ error: 'Use at least 8 characters for the password.' }, 400);
    const old = json({ error: 'That link has been used or is more than an hour old. Ask for a new one.' }, 400);
    const rec = /^[0-9a-f]{64}$/.test(d.token) ? (await store.get('reset:' + sha(d.token)))?.value : null;
    if (!rec || Date.now() - rec.ts > HOUR) return old;
    const salt = crypto.randomBytes(16).toString('hex'), hash = (await scrypt(password, salt, 32)).toString('hex');
    let used = false;
    const acct = await update(store, rec.key, null, (a) => { used = a.ver !== rec.ver; return used ? a : { ...a, salt, hash, ver: a.ver + 1 }; });
    if (used) return old;
    const token = crypto.randomBytes(32).toString('hex');
    await store.put('sess:' + sha(token), { key: rec.key, ver: acct.ver, ts: Date.now() }, { ifNew: true });
    return json({ ok: true, name: acct.name, token, license: acct.license });
  }

  async function handle(req, ip) {
    const route = routeOf(req);
    if (req.method !== 'POST' || !['account-create', 'first-signup', 'account-login', 'account-recover', 'account-forgot', 'account-reset'].includes(route)) return core.handle(req, ip);
    try {
      const d = await req.json();
      if (route === 'account-forgot' || route === 'account-reset') {
        const open = await core.handle(new Request(new URL('/api/status', req.url)), ip); if (!open.ok) return open; // locked out
        return route === 'account-forgot' ? await forgot(d, ip) : await reset(d, ip);
      }
      if (route === 'account-recover') return pass(req, ip, { ...d, password: cleanPass(d.password) });
      return route === 'account-login' ? await login(req, ip, d) : await create(req, ip, d, route);
    } catch (e) { return json({ error: 'Something went wrong. Try again in a moment.' }, 500); }
  }
  return { handle };
}
