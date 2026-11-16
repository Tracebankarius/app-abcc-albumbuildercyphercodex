# ABCC Consolidation Audit

**Status:** In progress  
**Scope:** Reconcile the prior Master Cradle / Cat-Dog prototype with the approved Album Builder Cypher Codex product canon.

## Canon Approved by Owner

| Area | Canonical ABCC rule |
|---|---|
| Public identity | **ABCC — Album Builder Cypher Codex** |
| Free | 10 album projects per year; ABCC attribution stays on releases |
| Creator | USD $3.33 per year; 30 album projects per year; automatic annual renewal; attribution stays on releases |
| Master | USD $44 per year; unlimited projects; attribution may be removed |
| Lifetime | USD $111.11 once; unlimited projects; attribution may be removed |
| Track limit | Maximum 21 tracks per album |
| Ownership | Editable draft remains with the owner; each shared/exported edition is a separate, versioned release |
| Renewal tolerance | Months 1–3: quiet reminder; months 4–6: persistent attention panel; entitlement steps down only after six months; the original annual renewal anchor remains in force |
| Legacy Cat/Dog concept | Not part of the customer-facing ABCC product; retain database records only as archive data until separately migrated or deleted |

## Findings and Changes Applied

1. The customer-facing dashboard, subscription pages, checkout completion pages, document title, and public landing page are being aligned to the ABCC name and plan model.
2. New non-destructive tables provide a canonical entitlement record and a versioned immutable-release record. Legacy `subscriptions` and `animalNames` data are retained as archives during migration.
3. Album and track operations are now scoped to the signed-in owner. A track creation guard enforces the 21-track limit.
4. The checkout flow accepts Creator, Master, and Lifetime plan identifiers; final live operation still requires owner-supplied Stripe environment values and a signed webhook secret.
5. Stripe webhook processing has been moved out of authenticated tRPC and into a signed raw-body endpoint. It is intentionally disabled until its production secrets are configured.
6. An owner-only release publishing API now snapshots a versioned manifest, hashes it, assigns a public slug, and exposes only published release manifests to unauthenticated listeners.

## Browser Verification — 18 August 2026

| Route | Result |
|---|---|
| `/abcc` | Renders the public ABCC page without sign-in using the approved black, gold, and luminous-blue visual system. It shows Free, Creator, Master, and Lifetime plans with the approved price labels. |
| `/` without an authenticated session | Safely redirects to `/abcc`, preventing an unauthenticated visitor from seeing the legacy internal dashboard. |
| `/subscription` | Renders all four canonical plan cards: Free, Creator, Master, and Lifetime. The page displays the approved pricing, attribution policy, and six-month renewal-tolerance explanation. |

## Remaining Technical Work

- Build the real album editor, metadata intake, export pipeline, and persistent Share / Build Your Own Album controls.
- Replace development-time Manus OAuth with the independent ABCC email + four-digit PIN + email-reset service during the external-hosting migration.
- Provide live Stripe configuration: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_CREATOR_PRICE_ID`, `STRIPE_MASTER_PRICE_ID`, `STRIPE_LIFETIME_PRICE_ID`, and `APP_URL`.
- Add the owner-controlled Control Centre and independent hosting, storage, database, email, backups, and deployment configuration.
- Add server-level webhook tests using Stripe fixture payloads once the Stripe signing secret is available.

## Durability Safeguards

| Horizon | Safeguard | Reason |
|---|---|---|
| Next 2 years | Keep public plan rules in one shared contract, and keep the entitlement record separate from the payment processor. | Pricing or payment-provider changes then affect a small, testable surface instead of every page and export. |
| Next 2 years | Preserve automated type checks, ABCC canon tests, and migration files with every feature change. | This prevents a future edit from quietly reintroducing old branding, contradictory plan limits, or unsafe data access. |
| Next 5 years | Move authentication, storage, email, database backups, domain, and deployment into owner-controlled accounts; keep exports portable. | The product remains operable independently of any single development environment or vendor. |
| Next 5 years | Treat published albums as immutable versions and drafts as editable source material. | The sharing promise stays trustworthy without blocking creators from making a corrected next edition. |
| Next 10 years | Keep payment entitlement, media bytes, public release manifests, and analytics as separate concerns with documented export paths. | Individual vendors or technical layers can be replaced without losing the catalogue or locking creators into one platform. |
| Next 10 years | Maintain a small, documented configuration surface in the future owner Control Centre, with change preview and rollback. | Product operation stays understandable rather than becoming dependent on tribal knowledge or routine code edits. |

## Release Integrity Boundary

ABCC can make a published edition **verifiable and versioned** by storing a manifest snapshot, release slug, timestamp, and manifest hash. It cannot make a standalone HTML file physically impossible for a recipient to copy, inspect, or alter on their own device. That distinction matters.

The product promise should therefore be: **listeners receive the creator’s published ABCC edition; only the owner account can publish a new official edition.** The shimmer/ripple response may remain a deliberate interface signal when protected controls are invoked, but it must not be presented as DRM or as proof that local copies cannot be changed.

## Public Release Viewer Verification

The public route pattern `/r/:slug` is registered and reads immutable published manifests through the public release API. A non-existent slug was visually verified to settle from its loading state into a clear listener-facing unavailable-release screen with a prominent **Build your own album** action. Valid releases will use the same route to render the official edition, track list, audio controls, persistent sharing, and the creator invitation.

## Album Studio Verification

The protected route pattern `/studio/:albumId` was visually checked without an owner session. It settles from its loading state into an explicit owner-only screen instead of exposing album metadata or editing controls. Owner-session editing is enforced by owner-scoped data helpers and contract tests; a future authenticated browser pass should create a real draft and exercise publishing, download, and release routing end to end.

## Development Preview Recovery

The prior hook-dispatcher capture was traced to stale managed-preview assets. Development now unregisters existing service workers, while production retains the conservative offline shell. A fresh browser navigation to `/abcc` rendered the complete public ABCC page, plan cards, and trust-page route link without the hook error.

## Runtime Recovery Verification

After adding client-side metadata inspection and sacred-geometry presentation modules, the development runtime was restarted to clear a stale Vite import diagnostic. The public `/abcc` entry point then rendered normally with the approved black, gold, and luminous-blue release presentation. The protected `/studio/1` route also settled normally into its owner-only state for an unauthenticated visit; no hook error remained.

## Latest Visual Check

The public `/abcc` page now renders cleanly after clearing the stale Vite cache, with the ABCC black/gold/cyan design system visible and no hook-dispatcher failure. An immediate screenshot of a non-existent `/r/:slug` page remained in its loading state, so the unavailable-release branch requires a fresh network/log check before it is treated as fully verified.

The direct `releases.publicBySlug` request for the same non-existent slug returned an immediate HTTP 404 with the expected `NOT_FOUND` response. The earlier loading screenshot was therefore captured before the query had settled, not evidence of a server-side release lookup failure.

## Viral Attribution Boundary

ABCC now records release-open and share-action events against published editions, using an optional release referral token without storing listener identity, IP address, or fingerprinting data. Album owners can view aggregated release reach in the studio. Automatic referral rewards remain deliberately disabled until the owner approves a public eligibility, cap, and support policy; see `docs/REFERRAL_POLICY_OPTIONS.md`.

## Media Intake Boundary

The studio now supports local audio-tag inspection before upload, bounded audio and artwork storage through an owner-checked media route, and editable external film-clip URLs. The interim storage adapter permits supported audio/image types up to 20 MB and can be replaced during independent migration without changing release manifests. Uploading original film bytes and supporting large audio masters remain deliberately outside this interim path; they require the future independent object-storage and direct-upload design rather than enlarging API payloads unsafely.
