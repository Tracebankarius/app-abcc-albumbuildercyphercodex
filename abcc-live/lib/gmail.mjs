// Sends the site's emails from the owner's own Gmail, using an app password he puts in from his dashboard.
// Nothing about it is in the code: the address and app password are kept in the site's private store.
import tls from 'node:tls';
import crypto from 'node:crypto';
import { json, str, routeOf, update, asker } from './shared.mjs';

const b64 = (v) => Buffer.from(v, 'utf8').toString('base64'), fold = (v) => b64(v).replace(/.{76}/g, '$&\r\n');
const dial = () => tls.connect({ host: 'smtp.gmail.com', port: 465, servername: 'smtp.gmail.com' });

export function smtpSend({ address, code, to, subject, text, html }, connect = dial) {
  return new Promise((done, fail) => {
    const s = connect(); let heard = '', step = 0;
    const edge = 'b' + crypto.randomBytes(12).toString('hex'), one = (v) => String(v).replace(/[\r\n]+/g, ' ');
    const part = (type, body) => `--${edge}\r\nContent-Type: ${type}; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${fold(body)}\r\n`;
    const letter = `From: "Album Builder Cypher Codex" <${address}>\r\nTo: <${one(to)}>\r\nSubject: =?utf-8?B?${b64(one(subject))}?=\r\nDate: ${new Date().toUTCString().replace('GMT', '+0000')}\r\nMessage-ID: <${crypto.randomUUID()}@albumbuildercyphercodex.com>\r\nMIME-Version: 1.0\r\nContent-Type: multipart/alternative; boundary="${edge}"\r\n\r\n${part('text/plain', text)}${html ? part('text/html', html) : ''}--${edge}--\r\n.`;
    const plan = [['220', 'EHLO albumbuildercyphercodex.com'], ['250', 'AUTH PLAIN ' + b64(`\0${address}\0${code}`)], ['235', `MAIL FROM:<${address}>`], ['250', `RCPT TO:<${one(to)}>`], ['250', 'DATA'], ['354', letter], ['250', 'QUIT']];
    const quit = (e) => { s.destroy(); clearTimeout(late); e ? fail(e) : done(); };
    const late = setTimeout(() => quit(new Error('slow')), 15000);
    s.on('error', () => quit(new Error('connection')));
    s.on('data', (d) => {
      heard += d; const end = /(?:^|\r\n)(\d{3}) [^\r\n]*\r\n$/.exec(heard); if (!end) return; // wait for the whole reply
      heard = ''; const [want, say] = plan[step];
      if (end[1] !== want) return quit(new Error(step === 2 ? 'login' : 'refused ' + end[1]));
      s.write(say + '\r\n'); if (++step === plan.length) quit();
    });
  });
}

export async function gmailMailer(store, send = smtpSend) {
  const m = (await store.get('site:mail'))?.value;
  return m ? (to, subject, text, html) => send({ ...m, to, subject, text, html }) : null;
}

// The dashboard's Email box: puts the Gmail in, proves it by sending him a test, and only then keeps it.
export function withMailbox(core, { store, send = smtpSend }) {
  async function handle(req, ip) {
    const route = routeOf(req);
    if (req.method !== 'POST' || !['dev-mail', 'dev-mail-set'].includes(route)) return core.handle(req, ip);
    const d = await req.json().catch(() => ({})), ok = await asker(core, req, ip)('dev-contacts', 'POST', { u: d.u, p: d.p });
    if (!ok.ok) return ok;
    if (route === 'dev-mail') return json({ address: (await store.get('site:mail'))?.value.address || null });
    const address = str(d.address, 200).toLowerCase(), code = str(d.code, 60).replace(/\s+/g, '');
    if (!/^[^\s@<>"]+@(gmail|googlemail)\.com$/.test(address)) return json({ error: 'Put in a Gmail address.' }, 400);
    if (!/^[a-z]{16}$/i.test(code)) return json({ error: 'The app password is 16 letters. Copy it again from Google.' }, 400);
    try { await send({ address, code, to: address, subject: 'Your ABCC emails are switched on', text: 'This is the test. Album Builder Cypher Codex can now send verification and forgotten password emails from this address.' }); }
    catch (e) { return json({ error: e.message === 'login' ? "Google didn't accept that address and app password together. Check both." : "Couldn't reach Gmail just now. Try again in a minute." }, 400); }
    await update(store, 'site:mail', null, () => ({ address, code }));
    return json({ ok: true });
  }
  return { handle };
}
