# ABCC Independent Configuration Template

This is a **documentation template only**. Keep real values in the chosen host’s secret manager. Never commit `.env` files, paste values into AI chats, or place credentials in project documents.

```text
# Core runtime
NODE_ENV=production
DATABASE_URL=<host-provided-mysql-connection-string>
ABCC_APP_URL=https://your-domain.example

# Stripe — server-side only
ABCC_STRIPE_SECRET_KEY=<newly-rotated-stripe-secret-key>
ABCC_STRIPE_WEBHOOK_SECRET=<stripe-webhook-signing-secret>
ABCC_CREATOR_PRICE_ID=<creator-yearly-price-id>
ABCC_MASTER_PRICE_ID=<master-yearly-price-id>
ABCC_LIFETIME_PRICE_ID=<lifetime-one-time-price-id>

# Support and transactional email
VITE_ABCC_SUPPORT_EMAIL=support@your-domain.example
ABCC_EMAIL_PROVIDER_KEY=<transactional-email-provider-secret>
ABCC_EMAIL_FROM=ABCC <support@your-domain.example>

# Independent email + four-digit-PIN authentication
# Keep inactive until secure email delivery, the sender domain, and the HTTPS origin are tested.
ABCC_INDEPENDENT_AUTH_ENABLED=false
ABCC_AUTH_PIN_PEPPER=<separate-32-byte-or-longer-random-server-secret>
PUBLIC_APP_ORIGIN=https://your-domain.example

# Owner-controlled media storage
ABCC_STORAGE_DRIVER=managed
ABCC_STORAGE_BUCKET=<private-media-bucket>
ABCC_STORAGE_REGION=<bucket-region>
ABCC_STORAGE_ACCESS_KEY=<storage-access-key>
ABCC_STORAGE_SECRET_KEY=<storage-secret-key>

# The current managed build deliberately keeps the managed adapter active. Switch only after an independently deployed S3-compatible adapter has been implemented, migration-tested, and verified against existing immutable media URLs.

# Independent account/session service
ABCC_AUTH_SECRET=<long-random-server-secret>
```

The owner must configure the live values directly in the selected provider accounts. ABCC’s current development environment uses temporary platform integration values; do not treat those as portable production configuration.
