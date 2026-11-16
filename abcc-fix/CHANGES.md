# ABCC patch (vs baseline commit) — 14 Oct 2026

Source: /workspace/review-zip-1013/REPORT.md. Not deployed. No Stripe objects or keys touched.

## Changes
1. **Webhook revokes/downgrades** — `server/stripeWebhook.ts`
   - Handles `customer.subscription.deleted` (and status `canceled`) -> back to Free.
   - `charge.refunded` (full refund only), `charge.dispute.created`, `charge.dispute.closed` (status `lost` only) -> Free. Lifetime buyers are found through the Stripe customer's `abccUserId` metadata.
   - `invoice.payment_failed` -> grace (past-due), same as the existing past_due path.
   - `checkout.session.async_payment_succeeded` grants access; `async_payment_failed` revokes.
   - Idempotent on `event.id` via the new `processedStripeEvents` table (`drizzle/schema.ts`, `server/db.ts`).
   - Non-ABCC events (Payment Links, other products) return 200 "ignored" and are no longer retried forever. Signature-error text is no longer echoed to the caller.
2. **Paid-only grants** — `stripeWebhook.ts`: access is granted only when `session.payment_status === "paid"`.
3. **No silent downgrade (defect #3)** — `stripeWebhook.ts`: the plan-rank guard covers grantAccess and past-due, and subscription-cancel revokes only that plan, so Lifetime is never overwritten.
   **Immediate-cancel bug (#4)** — `server/stripe.ts`: the local row stays `active` until Stripe sends `subscription.deleted`.
4. **Media URLs: https or own storage only** — `shared/releaseManifest.ts` (`safeMediaUrl`), validated by zod in `server/routers.ts` and sanitised in `server/releases.ts` and `client/src/pages/PublicRelease.tsx`.
   **Secret tracks** — `publicBySlug` (`server/releases.ts`) strips them from the public response.
5. **Pricing** — Creator A$3.33 -> A$12/yr and now removes the watermark (`shared/abcc.ts`, `client/src/lib/abcc.ts`, `client/src/pages/ABCCLanding.tsx`, tests).
   **Artist earning** — optional https "Support / tip link" field in `AlbumStudio.tsx`, stored as `metadata.supportUrl`, published as `artist.supportUrl`, shown as a "Support the artist" button.
   **Tests** — `server/media-url.test.ts` is new.

## Tests
`pnpm check` passes. `pnpm test`: 73/74 pass. The one failure, `stripe-router.test.ts` (message text), fails on the untouched baseline too.

## Left for Damien
- Create a new Stripe Price at A$12/yr and put its id in `ABCC_CREATOR_PRICE_ID`. The env names are unchanged: `ABCC_MASTER_PRICE_ID` and `ABCC_LIFETIME_PRICE_ID`.
- Enable these webhook events: checkout.session.completed, checkout.session.async_payment_succeeded, checkout.session.async_payment_failed, customer.subscription.updated, customer.subscription.deleted, invoice.payment_failed, charge.refunded, charge.dispute.created, charge.dispute.closed.
- Run a DB migration for `processedStripeEvents` (`pnpm db:push`, which generates it).
- Not done: fan email capture (needs a table, consent and a privacy policy). The standalone ZIP export still includes secret tracks (hidden) because the owner downloads it.
