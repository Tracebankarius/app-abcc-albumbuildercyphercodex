// ABCC number + payment service: one Netlify Function that answers everything under /api/*.
// Secrets come from Netlify environment variables, never from the page:
//   STRIPE_SECRET_KEY      (sk_test_... first, sk_live_... later)
//   STRIPE_WEBHOOK_SECRET  (whsec_..., optional backup, from the Stripe webhook endpoint)
import { makeApi, netlifyStore, realStripe } from '../../lib/core.mjs';
import { withArtists } from '../../lib/artists.mjs';
import { withMembers } from '../../lib/members.mjs';
import { withContest } from '../../lib/contest.mjs';
import { withShares, netlifyMedia } from '../../lib/share.mjs';

export const config = { path: '/api/*' };

export default async (req, context) => {
  const secret = process.env.STRIPE_SECRET_KEY;
  const missing = async () => { throw new Error('Stripe key not set'); };
  const parts = {
    store: await netlifyStore(),
    stripe: secret ? realStripe(secret) : { createSession: missing, getSession: missing },
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || '',
    siteUrl: process.env.URL || '',
    media: await netlifyMedia(),
  };
  const api = withShares(withContest(withMembers(withArtists(makeApi(parts), parts), parts), parts), parts);
  const clientIp = context?.ip || req.headers.get('x-nf-client-connection-ip') || '';
  return api.handle(req, clientIp);
};
