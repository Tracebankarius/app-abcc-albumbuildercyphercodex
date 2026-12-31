ABCC app + payment/numbering service

Files
  index.html, look.css, *.js                          the app (open index.html)
  netlify.toml, package.json                          Netlify settings and the one dependency
  netlify/functions/api.mjs                           the online service (answers /api/*)
  netlify/functions/icon.mjs                          draws the home screen icon
  lib/core.mjs                                        its logic: payments, licences, mint numbers, copy counts

Needs, on the Netlify site, as environment variables (never in the page):
  STRIPE_SECRET_KEY      the Stripe key; changing it needs a redeploy
  STRIPE_WEBHOOK_SECRET  optional backup

Without the service the app still works; the Forge falls back to the honour-system unlock.
Pictures and videos (assets/) are served from the first site, see netlify.toml.
