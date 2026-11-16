# Album Builder - Master Cradle TODO

- [x] Create a copy-ready Eternal Shade for Shayde instrumental arrangement and mixing guide based on the seven-centre ascent and starlight field

## Phase 1: Foundation & Database ✓
- [x] Initialize full-stack web project with React 19, Tailwind 4, Express, tRPC
- [x] Create Drizzle schema (users, artists, albums, tracks, shares, animalNames)
- [x] Deploy database tables to MySQL
- [x] Create query helpers in server/db.ts

## Phase 2: Backend API ✓
- [x] Implement tRPC procedures for album management
- [x] Implement share tracking and voting system
- [x] Create authentication procedures (login, logout, me)
- [x] Set up protected procedures for user-specific operations

## Phase 3: Frontend UI ✓
- [x] Build Home page with CD Rack sidebar navigation
- [x] Implement gold/black theme with Tailwind 4
- [x] Create artist/album hierarchy with expand/collapse
- [x] Integrate tRPC for fetching artists and albums
- [x] Add login/logout authentication flow

## Phase 4: Legacy Stripe Prototype (Historical; replaced by Phase 11 canon)
- [x] Obtain Stripe API keys (Publishable & Secret)
- [x] Add Stripe keys to project configuration
- [x] Install Stripe npm packages (stripe, @stripe/react-stripe-js)
- [x] Create Stripe checkout procedure in tRPC
- [x] Build subscription payment UI component
- [x] Implement $3.33/year subscription flow
- [x] Add payment success/failure handling
- [x] Create subscription status tracking in database
- [x] Create subscription success page with icon download
- [x] Generate Cat vs Dog War desktop icon
- [x] Add subscription button to Home page

## Phase 5: Legacy Cat/Dog System (Retired from ABCC customer scope)
- [x] Retired: Cat/Dog tree data structure is not part of ABCC.
- [x] Retired: Cat/Dog tree visualization is not part of ABCC.
- [x] Retired: Cat/Dog voting and naming are not part of ABCC.
- [x] Retired: Cat/Dog dashboard display is not part of ABCC.

## Phase 6: Album Customization
- [x] Add a bounded drag-to-position writing preview for release title, artist, and description that carries into immutable hosted and standalone editions
- [x] Add manifest-safe left, centre, and right title/artist/description placement controls for hosted and standalone editions
- [x] Implement custom font selection
- [x] Build image upload and positioning system
- [x] Create color palette customization
- [x] Add layout templates for different album styles
- [x] Add systematic studio controls for background, foreground, accent, font, sacred-geometry layer, and glow enable/intensity
- [x] Render the uploaded 18-piece black-gold-cyan sacred-geometry library consistently in studio, hosted public releases, and standalone exports
- [x] Add regression coverage asserting the exact selected sacred-geometry asset URL in both hosted and standalone release renderers

## Phase 7: Standalone Album Export
- [x] Generate standalone HTML listener pages from published manifests
- [x] Add an owner-authorized ZIP portable-release export that includes the immutable listener and manifest, and copies eligible trusted media within explicit size limits
- [x] Add server-generated Open Graph and X preview cards for published release links, using immutable manifest metadata and crawler-only rendering
- [x] Add one-click share targets and copy-link support for major social and messaging platforms on hosted and standalone releases
- [x] Provide a persistent Build Your Own Album referral invitation in hosted and standalone exports
- [x] Add a private presentation-only iridescent interference shimmer for selected interactions without security, DRM, or ownership claims
- [x] Build the public versioned release-viewer page with persistent Share and Build Your Own Album actions

## Phase 14: Research-Informed Portable Release Foundation
- [x] Research portable Web App, media metadata, integrity-manifest, and social-sharing patterns relevant to ABCC
- [x] Add a canonical release-manifest schema that can drive both public pages and standalone exports
- [x] Build an owner-facing album draft editor foundation with 21-track guidance and editable release metadata
- [x] Generate a standalone HTML listener export from the canonical manifest, with persistent Share and Build Your Own Album actions
- [x] Document the supported offline, security, and social-preview boundaries honestly
- [x] Add client-side audio metadata intake so creators can inspect and edit imported track tags before storage or publication
- [x] Complete the owner-only media upload flow with artwork intake and behavioral validation of media limits and ownership checks

## Phase 8: Advanced Features
- [x] Implement the canonical ABCC Free, Creator, Master, and Lifetime entitlement model, including grace states and temporary-access precedence
- [x] Complete the authenticated ABCC library dashboard with direct album management controls and route verification
- [x] Add and run authenticated dashboard regression coverage for the explicit library route and its album actions
- [x] Replace legacy voting analytics with privacy-conscious release opens, sharing, referral, export, and owner operations analytics
- [ ] Add email notifications for share activity
- [ ] Implement referral rewards system
- [x] Add privacy-conscious release referral links, attribution events, and owner-visible share analytics without promising unapproved rewards
- [x] Add creator-managed optional HTTPS social links that snapshot into immutable hosted and standalone editions

## Phase 9: Testing & Deployment
- [x] Write real tRPC caller coverage for public independent-auth/release inputs and protected access-code validation without touching persistence
- [x] Add real non-destructive tRPC caller coverage for independent-auth readiness and malformed public input validation
- [x] Write non-live Vitest payment-flow coverage for disabled checkout safety and Creator, Master, and Lifetime checkout payload construction
- [x] Add mock-free Creator, Master, and Lifetime checkout payload tests without contacting Stripe
- [x] Add real payment-router coverage for checkout input rejection and the deliberate no-secret checkout safety gate
- [x] Test the conservative offline shell, including explicit exclusions for API responses, media, and stale navigation bundles
- [x] Test public Share Album controls, native/copy fallback, and major platform-target wiring through release-viewer regression coverage
- [x] Optimize portable delivery with lazy routes and cacheable stable dependency chunks
- [x] Create validated checkpoints before managed publication
- [x] Publish the current managed ABCC build through the project’s automatic checkpoint deployment workflow; independent deployment remains a separate owner-controlled task
- [x] Fix the authenticated Home-to-album navigation loop so signed-in creators enter the library rather than being prompted to sign in again

## Phase 10: Owner-Controlled Independent Control Centre
- [ ] Build a private owner dashboard for product settings, pricing, plan limits, referrals, visual assets, and feature switches
- [x] Add a read-only canonical plan-policy matrix to the owner dashboard with explicit payment-activation and change-management boundaries
- [x] Add an owner-only sacred-geometry asset inventory with immutable-release and creator-choice boundaries
- [x] Complete the first owner-only Control Centre with safe global settings, current readiness, and a path to future configuration sections
- [x] Add a protected non-sensitive readiness panel and regression coverage for owner Control Centre visibility
- [x] Add plain-English change-impact previews, version history, and rollback controls for dashboard settings
- [x] Persist owner-applied setting versions with reversible rollback records, without touching published album manifests
- [x] Make persisted owner feature switches actively gate the corresponding ABCC capabilities without changing published release manifests
- [x] Apply the owner-selected invitation to public release sessions without weakening mandatory sharing or altering immutable manifests
- [x] Reconcile owner invitation and new-draft defaults so every retained field has a documented, tested consumer and no legacy sharing toggle remains misleading
- [x] Add owner-only aggregate analytics for subscriptions, exports, shares, referrals, media references, and stored payment attention with explicit data boundaries
- [x] Record owner-authorized HTML and ZIP export events without storing listener identity or downloaded file data
- [x] Add real audio and artwork reference inventory counts to owner analytics while retaining the byte-accounting boundary
- [ ] Decouple ABCC runtime dependencies from Manus services for independent hosting, storage, email, and authentication
- [ ] Convert remaining ABCC managed runtime bridges into portable owner-controlled adapters so the product can operate independently of Manus
- [x] Validate and document ABCC responsive and installable compatibility for PC browsers, Android, and Apple iPhone/iPad devices
- [x] Document the researched PC, Android, and iPhone/iPad browser and install routes, including the truthful iOS manual-install boundary
- [x] Add explicit managed-storage fallback, owner-storage readiness status, and migration-safe external S3 configuration boundaries without falsely activating an unimplemented adapter
- [ ] Prepare a user-owned repository, domain, hosting, database, file-storage, email, and payment deployment configuration
- [ ] Add Stripe and Ko-fi payment avenues with server-side verification and entitlement updates
- [x] Add administrator-managed time-limited access-code issuance for 24-hour, 7-day, 3-month, and 1-year trials
- [x] Store only hashed access codes, enforce expiry and use limits, and record each redemption before applying a temporary entitlement
- [x] Separate temporary access-code grants from purchased entitlements so a trial cannot overwrite paid or Lifetime access
- [x] Apply and regression-test the approved black, gold, and luminous-cyan design system across the dashboard, Studio, hosted listener, and portable album template
- [x] Unify public and authenticated ABCC navigation with the approved black, gold, and luminous-cyan monogram icon
- [x] Apply an ABCC monogram marker consistently to the hosted listener and portable standalone edition header
- [x] Build the ABCC Stripe-verification landing page with accurate product and plan information
- [ ] Publish the ABCC verification page and provide its final independent public URL to Stripe

## Phase 11: ABCC Consolidation and Long-Term Durability
- [x] Audit every route, screen, database table, API procedure, dependency, and public claim against the current ABCC product canon
- [x] Remove or quarantine superseded Cat/Dog War and Master Cradle language from the ABCC user experience
- [x] Define one canonical plan, entitlement, watermark, renewal, sharing, and ownership model
- [x] Complete Stripe and environment-variable consolidation through one canonical ABCC configuration resolver with migration aliases and safe readiness checks
- [x] Replace obsolete dashboard metrics and actions with ABCC-relevant controls and status information
- [x] Add regression coverage for the canonical ABCC routes, plans, and public product claims
- [x] Document maintainability safeguards for the next 2, 5, and 10 years
- [ ] Complete Master and Lifetime checkout UI, verified webhook entitlements, and watermark controls end to end
- [x] Persist and render plan-aware attribution in immutable releases while retaining the Build Your Own Album invitation
- [ ] Implement and test the six-month renewal-tolerance interface, late-payment recovery, and original-anniversary renewal anchoring
- [x] Implement and test the quiet and attention renewal-tolerance notices that preserve normal creator work and explain anniversary anchoring
- [x] Preserve legacy animal tables as a non-customer archive until a separate migration or deletion decision is made
- [x] Add an owner-only immutable release publishing API with versioned manifest snapshots and public slugs
- [x] Expose official manifest verification details in hosted and standalone release listeners with truthful non-DRM limits

## Phase 12: Secure GitHub and Grok Handoff
- [x] Audit the ABCC repository and all shareable master/handoff documents for exposed credentials, local environment files, and non-portable platform references
- [x] Sanitize or explicitly label remaining managed-runtime setup references in materials intended for GitHub or Grok
- [ ] Create a private GitHub repository owned by the user and push the sanitized ABCC project history
- [x] Prepare a concise Grok review packet with the project canon, architecture, known gaps, and review questions
- [x] Add a complete-code index that maps Grok to every source, migration, test, configuration, and documentation area in the repository
- [x] Update Grok instructions to require review of the full repository source tree rather than only handoff summaries
- [x] Rewrite the Grok materials as an implementation handover with ordered remaining work, acceptance criteria, and protected product decisions
- [x] Regenerate the complete-code handoff as the canonical implementation package after the final filename conversion

## Phase 13: Pre-Handoff Foundations
- [x] Add a public ABCC trust-page template covering renewal, creator-content responsibilities, release editions, privacy, and payment information
- [x] Add a non-sensitive ABCC readiness check that exposes configuration presence without exposing secret values
- [x] Add database backup/export instructions and restore validation guidance for an independent future host
- [x] Create a concise project README with local setup, environment variables, test commands, deployment boundaries, and an honest implementation-status map
- [ ] Obtain owner-approved support contact, privacy, terms, cancellation, and refund language before treating the trust page as final public policy
- [x] Add a secret-free configuration template document that matches the documented independent deployment configuration
- [x] Add and test a portable frontend build configuration that excludes managed-runtime-only Vite plugins
- [x] Split public and authenticated route bundles so the portable build does not ship all ABCC screens on the first page load
- [x] Split stable portable frontend dependencies into cacheable chunks to reduce ABCC’s large initial bundle
- [x] Add a clean ABCC monogram application icon to browser metadata, installable metadata, and public branding
- [x] Add an honest browser-managed ABCC install action for desktop/device icon creation on supported final-domain browsers
- [x] Research and document an independent verified-email and four-digit-PIN migration, including recovery, session, throttling, and secret-manager requirements
- [x] Add a migration-gated independent email-and-four-digit-PIN authentication foundation without replacing current managed sessions until production cutover
- [x] Implement independent account registration, verification, sign-in, recovery, reset, sign-out, and compatible hashed-session context behind the migration gate
- [ ] Perform an owner-domain independent-auth activation rehearsal with a verified sender, fresh PIN pepper, real reset email, and production session checks

## Current Status
- ABCC is the sole active product identity; Master Cradle and Cat/Dog language are archived, not customer-facing.
- Public ABCC verification page and four-plan access page are built and tested.
- Entitlement and immutable-release tables are deployed; legacy payment and animal records are preserved as archives.
- Live Stripe payment processing remains disabled until the owner supplies a rotated Stripe secret, a webhook secret, the three plan price IDs via secure environment configuration, and a final public app URL.
