ABCC app + payment/numbering service

Files
  index.html, style.css, gifts.js, app1.js, app2.js   the app (open index.html)
  netlify.toml, package.json                          Netlify settings and the one dependency
  netlify/functions/api.mjs                           the online service (answers /api/*)
  lib/core.mjs                                        its logic: payments, licences, mint numbers, copy counts

Needs, on the Netlify site, as environment variables (never in the page):
  STRIPE_SECRET_KEY      start with a Stripe TEST key (sk_test_...)
  STRIPE_WEBHOOK_SECRET  optional backup (whsec_...)

Without the service the app still works; the Forge falls back to the honour-system unlock.
Note: the pictures and videos (assets/img, assets/video) are not in this folder yet.
