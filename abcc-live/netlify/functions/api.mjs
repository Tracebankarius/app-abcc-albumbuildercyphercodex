// ABCC number + payment service: one Netlify Function that answers everything under /api/*.
// Secrets come from Netlify environment variables, never from the page:
//   STRIPE_SECRET_KEY
//   STRIPE_WEBHOOK_SECRET  (optional backup, from the Stripe webhook endpoint)
//   RESEND_API_KEY  (optional, sends the forgotten password emails)
import { makeApi, realStripe } from '../../lib/core.mjs';
import { siteStore, withFirst } from '../../lib/fresh.mjs';
import { withArtists } from '../../lib/artists.mjs';
import { withMembers } from '../../lib/members.mjs';
import { withContest } from '../../lib/contest.mjs';
import { withShares, netlifyMedia } from '../../lib/share.mjs';
import { withEmail, resendMailer } from '../../lib/mail.mjs';
import { withOwner } from '../../lib/owner.mjs';
import { withPeople } from '../../lib/people.mjs';
import { withSongLinks } from '../../lib/songlink.mjs';

export const config = { path: '/api/*' };

// When the key can't be found, says what is wrong with its name. Never shows a value.
const whyMissing = () => {
  const names = Object.keys(process.env);
  if ('STRIPE_SECRET_KEY' in process.env) return 'the name is right but the value is empty';
  if (names.some(n => /^(sk|rk|pk)_/i.test(n))) return 'the key is in the name box';
  const near = names.filter(n => /stri?p/i.test(n) && n !== 'STRIPE_WEBHOOK_SECRET');
  return near.length ? 'name is spelt ' + near.map(n => JSON.stringify(n.slice(0, 40))).join(', ') : 'no setting with a similar name reaches the site';
};

export default async (req, context) => {
  const secret = (process.env.STRIPE_SECRET_KEY || '').trim();
  const missing = async () => { throw new Error('Stripe key not set: ' + whyMissing()); };
  const parts = {
    store: await siteStore(),
    stripe: secret ? realStripe(secret) : { createSession: missing, getSession: missing },
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || '',
    siteUrl: process.env.URL || '',
    media: await netlifyMedia(),
    mailer: resendMailer((process.env.RESEND_API_KEY || '').trim(), process.env.MAIL_FROM || 'Album Builder Cypher Codex <hello@albumbuildercyphercodex.com>'),
  };
  const api = withOwner(withPeople(withEmail(withSongLinks(withShares(withContest(withMembers(withArtists(withFirst(makeApi(parts), parts), parts), parts), parts), parts), parts), parts), parts), parts);
  const clientIp = context?.ip || req.headers.get('x-nf-client-connection-ip') || '';
  return api.handle(req, clientIp);
};
