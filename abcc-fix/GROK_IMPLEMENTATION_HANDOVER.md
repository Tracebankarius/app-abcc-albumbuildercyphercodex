# ABCC — Implementation Handover

## Use This Repository to Continue the Build

**Album Builder Cypher Codex (ABCC)** is a creator-owned digital album builder. Creators edit drafts, publish immutable versioned editions, and let listeners play and share releases freely. This is an implementation handover, not a request for a high-level review. Continue from the existing working foundation, preserve the protected decisions below, and make focused production-ready changes with tests.

> The repository is the primary source of truth. If a single copy-and-paste document is needed, run `pnpm handoff:full-code` to generate `docs/ABCC_IMPLEMENTATION_HANDOVER.md`. That generated document includes tracked source, migrations, tests, and relevant documentation while excluding local logs, build artefacts, runtime metadata, lockfiles, and known credential patterns.

No credential belongs in source, Git history, generated handover files, or chat. Treat any historical payment key as compromised; use owner-controlled secret management and freshly rotated credentials.

## Protected Product Decisions

| Subject | Decision to preserve |
|---|---|
| Public name | **Album Builder Cypher Codex (ABCC)**. Do not reintroduce Master Cradle or Cat/Dog terms in customer-facing routes, copy, or product naming. |
| Creator ownership | Draft albums are editable only by their creator. Published editions are immutable manifest snapshots. A later change must publish a new edition, never overwrite an earlier one. |
| Sharing | Listeners play and share releases freely. Public listeners retain visible **Share album** and **Build your own album** invitations without obstructing playback. |
| Plans | Free: 10 projects/year with attribution. Creator: $3.33/year, 30 projects/year, attribution remains. Master: $44/year, unlimited, eligible attribution removal. Lifetime: $111.11 once, unlimited, eligible attribution removal. |
| Renewal policy | Three quiet reminder months, then three attention months with a persistent renewal panel while the workspace remains usable, then paid-only access steps down. A late annual renewal retains the original anniversary anchor. |
| Release limit | Maximum 21 tracks per release. Secret bonus tracks are a presentation feature, not a security guarantee. |
| Integrity language | A manifest hash verifies correspondence with the official edition. It is not DRM and does not make downloaded copies unalterable. |
| Visual language | Archival black/navy, restrained gold/brass linework, luminous cyan/blue fibre, sacred-geometry layers. Keep controls legible, mobile-friendly, and non-overlapping. |
| Login target | Verified email address plus a four-digit PIN and email reset. No Google or Apple sign-in. See `docs/INDEPENDENT_AUTH_MIGRATION.md`; preserve its rate limiting and recovery safeguards. |

## Current Working Foundation

| Area | Implemented now | Key files |
|---|---|---|
| Public product | ABCC landing at `/` and `/abcc`; trust page at `/abcc/trust`; access page at `/subscription`. | `client/src/pages/ABCCLanding.tsx`, `ABCCTrust.tsx`, `Subscription.tsx` |
| Creator library and studio | Authenticated library at `/library`; owner studio at `/studio/:albumId`; creator-scoped draft, artwork, track, metadata, film-link, geometry, and publish flows. | `Home.tsx`, `AlbumStudio.tsx`, `server/routers.ts`, `server/db.ts` |
| Immutable releases | Owner publication snapshots an immutable manifest, hashes it, and exposes a public slug at `/r/:slug`. | `server/releases.ts`, `shared/releaseManifest.ts`, `server/standaloneExport.ts`, `PublicRelease.tsx` |
| Metadata and media | Local audio-tag inspection before upload; bounded owner-only audio/artwork intake (20 MB per file); film clips are URL fields. | `client/src/lib/audioMetadata.ts`, `server/mediaStorage.ts` |
| Sharing and reach | Native/copy/platform sharing, non-identifying referral events, owner release-reach totals. | `shareTargets.ts`, `server/releases.ts`, `server/db.ts` |
| Portable release | Standalone HTML export plus owner-authorized ZIP with `index.html`, `manifest.json`, `README.txt`, and eligible trusted HTTPS media capped at 20 MB each / 100 MB total. | `server/portableReleaseZip.ts`, `server/_core/index.ts`, `AlbumStudio.tsx` |
| Social cards | Crawler-only `/r/:slug` previews emit escaped manifest-based Open Graph and X metadata. | `server/releaseSocialPreview.ts`, `server/_core/index.ts` |
| Access and trials | Canonical entitlements; Creator/Master trial codes for 24h/7d/3m/1y; temporary grants are isolated from paid/Lifetime records and use locked redemptions. | `server/entitlements.ts`, `server/accessCodes.ts`, `drizzle/schema.ts`, `0010_quiet_patch.sql`, `0011_opposite_dark_phoenix.sql` |
| Independent account foundation | Migration-gated verified-email/four-digit-PIN registration, reset, opaque sessions, throttling, and browser screens exist; the managed development session remains until owner-controlled email/domain rehearsal. | `server/independentAuth.ts`, `server/independentEmail.ts`, `docs/INDEPENDENT_AUTH_MIGRATION.md` |
| Cross-platform web app | Responsive PC, Android, iPhone, and iPad web-app path, browser-managed install control, and exact 192px/512px icons. iPhone/iPad uses its browser Share menu rather than an unsupported scripted install prompt. | `client/public/manifest.webmanifest`, `client/src/pages/ABCCLanding.tsx`, `docs/CROSS_PLATFORM_COMPATIBILITY.md` |
| Owner controls | Admin-only Control Centre at `/control` with readiness display, persisted settings/history/rollback, plan policy, asset library, privacy-conscious operations analytics, and trial-code issuance. | `ControlCentre.tsx`, `server/routers.ts`, `server/paymentConfig.ts`, `server/mediaStorage.ts` |
| Testing | Vitest contracts and behavioral tests, `pnpm check`, and `pnpm build:portable` pass at the current checkpoint. | `server/*.test.ts`, `package.json` |

## Work in the Required Order

| Priority | Work item | Acceptance criteria |
|---:|---|---|
| 1 | **Independent authentication activation** | Configure the owner-controlled sender, canonical HTTPS domain, PIN pepper, and session secret. Rehearse registration, verification, reset email, sign-in, sign-out, session revocation, and existing-user migration. Keep the development identity bridge behind a deliberate migration flag until the owner-domain rehearsal succeeds. |
| 2 | **Payments and entitlement lifecycle** | Owner supplies newly rotated Stripe secret, webhook secret, price IDs, and canonical URL through a secure secret manager. Test checkout, webhook signature, idempotency, Creator/Master renewal states, Lifetime, cancellation, grace transitions, late-payment anniversary anchoring, and watermark eligibility. Do not enable live checkout before those checks. |
| 3 | **Owner-controlled infrastructure** | Replace managed storage, identity, email, database hosting, and runtime glue with owner-controlled services. Set `PUBLIC_APP_ORIGIN` and `ABCC_EXPORT_MEDIA_ORIGINS` for ZIP packages; run backup/restore rehearsal; verify public preview cards on the owner domain. |
| 4 | **Independent storage and runtime activation** | Implement and test the owner-selected S3-compatible upload adapter, then set the active driver only after existing immutable media URL migration is rehearsed. Keep current managed adapter status explicit until the external adapter really exists. |
| 5 | **Policy and operational readiness** | Insert owner-approved support, privacy, terms, cancellation, and refund wording; publish only after final review. Keep factual claims limited to implemented behaviour. |
| 6 | **Optional scope after launch blockers** | Consider passkeys, audio processing/conversion, uploaded film bytes, richer visual controls, or referral rewards only with explicit policy and sustainable operating cost. |

## Non-Launch Boundaries

| Capability | Current limit | Do not misrepresent it as |
|---|---|---|
| Managed development auth | Existing OAuth is still a bridge. | Independent email/PIN login. |
| Payments | Checkout/webhook foundation exists, but live Stripe is intentionally disabled pending secure configuration. | Live billing. |
| ZIP media package | Copies only trusted HTTPS audio/image origins within explicit limits; omitted files stay online and are listed in `README.txt`. | A universal arbitrary-URL downloader or guaranteed offline bundle. |
| Film clips | Creator-supplied URL only. | Uploaded/hosted video storage. |
| Public social preview | Metadata is returned to recognized social crawlers; ordinary browsers continue to receive the React listener. | Full server rendering or complete SEO parity. |
| Official manifest | SHA-256 establishes whether a file matches the published manifest. | Copyright registration, ownership proof by itself, or unbreakable DRM. |

## Technical Commands

```bash
pnpm install
pnpm test
pnpm check
pnpm build:portable
pnpm handoff:full-code
```

Schema work must follow this order: edit `drizzle/schema.ts`, run `pnpm drizzle-kit generate`, inspect the SQL, apply it deliberately to the target database, add data helpers/router/UI, write Vitest coverage, then run all validation commands. Do not insert test customer data into the production database.

## Essential Repository Map

| Path | Responsibility |
|---|---|
| `shared/abcc.ts` | ABCC plan canon and renewal-policy constants. |
| `drizzle/schema.ts` | Current data model. |
| `server/db.ts` | Owner-scoped database operations and access-code transactions. |
| `server/entitlements.ts` | Effective paid and temporary-access resolution. |
| `server/stripe.ts`, `server/stripeWebhook.ts` | Checkout and signed webhook foundation. |
| `server/releases.ts` | Publishing, public release records, export ownership, analytics. |
| `server/portableReleaseZip.ts` | Bounded trusted-media ZIP builder. |
| `server/releaseSocialPreview.ts` | Escaped crawler preview HTML. |
| `client/src/pages/AlbumStudio.tsx` | Editable draft and edition export UI. |
| `client/src/pages/PublicRelease.tsx` | Public release playback and sharing UX. |
| `client/src/pages/ControlCentre.tsx` | Owner-only settings and trial controls. |
| `docs/PORTABILITY_BOUNDARY.md` | Managed-development replacement map. |
| `docs/INDEPENDENT_AUTH_MIGRATION.md` | Independent email/PIN implementation specification. |
| `docs/CROSS_PLATFORM_COMPATIBILITY.md` | PC, Android, iPhone, and iPad runtime/install guidance. |
| `docs/INDEPENDENT_CONFIGURATION_TEMPLATE.md` | Secret-free deployment variable template. |
| `docs/ABCC_USER_ONLY_LAUNCH_CHECKLIST.md` | Actions only the account owner can perform. |

## Quality Guardrails

The following rules are not optional: preserve owner scoping at every mutating data path; do not generate fake reviews, ratings, testimonials, or customer records; do not log secrets; do not let a trial overwrite paid/Lifetime entitlement state; do not make listening paywalled; do not claim anti-tamper guarantees; and do not reintroduce legacy product identity in the customer interface. When changing public data or browser-visible HTML, escape user content and test the exact failure path as well as the success path.
