# Album Builder Cypher Codex — ABCC

ABCC is a creator-controlled digital album builder. It lets creators manage editable album drafts, publish versioned release editions, and share those editions freely.

## Current Canon

| Plan | Price | Allowance | Watermark removal |
|---|---:|---:|---|
| Free | $0 | 10 album projects/year | No |
| Creator | $3.33/year | 30 album projects/year | No |
| Master | $44/year | Unlimited | Yes |
| Lifetime | $111.11 once | Unlimited | Yes |

Creator and Master access renews annually. Payment recovery follows ABCC’s staged six-month tolerance policy: three quiet months, then three attention months, before paid-only entitlements step down. A late renewal remains anchored to the original annual renewal date.

## Local Development

```bash
pnpm install
pnpm dev
pnpm test
pnpm check
pnpm build:portable
```

`pnpm build:portable` verifies the client can build without managed-runtime Vite plugins. It produces static frontend assets in `dist-portable/public`; independent server deployment still requires replacing the development-only authentication bridge and configuring the owner-controlled services listed below.

For an explicit map of the remaining managed-development bridges and their independent replacements, see [`docs/PORTABILITY_BOUNDARY.md`](docs/PORTABILITY_BOUNDARY.md).

## Full Implementation Handover

The repository itself is the authoritative ABCC source. For AI review systems that accept one document instead of a repository, regenerate the complete tracked-code handoff with:

```bash
pnpm handoff:full-code
```

This writes `docs/ABCC_IMPLEMENTATION_HANDOVER.md`. The generator excludes local logs, runtime metadata, build output, and known credential patterns. Continue implementation from the generated handover together with `GROK_IMPLEMENTATION_HANDOVER.md`; the implementation brief defines the protected product decisions and work order.

## Required Production Configuration

Do **not** commit any secret values. Use the deployment platform’s secret manager for:

```text
DATABASE_URL=
ABCC_STRIPE_SECRET_KEY=
ABCC_STRIPE_WEBHOOK_SECRET=
ABCC_CREATOR_PRICE_ID=
ABCC_MASTER_PRICE_ID=
ABCC_LIFETIME_PRICE_ID=
ABCC_APP_URL=
VITE_ABCC_SUPPORT_EMAIL=
```

For the full safe variable list and explanations, see [`docs/INDEPENDENT_CONFIGURATION_TEMPLATE.md`](docs/INDEPENDENT_CONFIGURATION_TEMPLATE.md).

Create a Stripe webhook that targets:

```text
https://YOUR_DOMAIN/api/stripe/webhook
```

The public configuration-status endpoint is available through `system.abccReadiness`; it deliberately reports only whether required configuration exists, never secret values.

## Data and Releases

- Draft album records remain creator-owned and editable.
- Published release editions are versioned, receive a manifest snapshot and SHA-256 manifest hash, and are publicly readable only through their published slug.
- Legacy Cat/Dog data is retained as an archive and is not part of the customer-facing ABCC product.

## Independent Deployment Boundary

This repository is intended to be portable. To operate independently, the owner must use owner-controlled accounts for the domain, code repository, host, database, file storage, transactional email, payment provider, and backups. The current Manus OAuth integration is a development bridge and must be replaced with ABCC-owned email/PIN authentication during independent deployment.

## Backups and Restore Validation

Before launch, configure automated database backups through the chosen database host, export media storage on a schedule, and test a restore into a non-production environment. Keep the release manifests with the database export so public editions can be reconstructed and verified.

## Honest Implementation Status

The repository includes the consolidated ABCC public landing page, canonical plans, entitlement model, trial-code access, immutable release publishing, HTML and bounded trusted-media ZIP exports, crawler social previews, and Stripe checkout/webhook foundation. Live payments remain disabled until the owner provides rotated Stripe credentials, plan price IDs, and final public app URL. Independent account implementation, complete payment lifecycle testing, owner-controlled infrastructure, and final legal copy remain launch work.
