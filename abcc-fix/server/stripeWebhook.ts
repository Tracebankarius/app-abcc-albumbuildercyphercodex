import express, { type Express } from "express";
import Stripe from "stripe";
import { ABCC_PLANS, type AbccPlanKey } from "../shared/abcc";
import * as db from "./db";
import { resolveAbccPaymentConfig } from "./paymentConfig";

function addMonths(date: Date, months: number) {
  const next = new Date(date);
  next.setUTCMonth(next.getUTCMonth() + months);
  return next;
}

function stripeForWebhook() {
  const { stripeSecretKey: apiKey, stripeWebhookSecret: webhookSecret } = resolveAbccPaymentConfig();
  if (!apiKey || !webhookSecret) return null;
  return { stripe: new Stripe(apiKey), webhookSecret };
}

function normalizedSubscriptionStatus(status: string): "active" | "canceled" | "past_due" | "unpaid" | "trialing" {
  if (status === "canceled" || status === "past_due" || status === "unpaid" || status === "trialing") return status;
  return "active";
}

async function syncLegacySubscription(userId: number, subscription: Stripe.Subscription) {
  const billing = subscription as unknown as { current_period_start?: number; current_period_end?: number };
  const customerId = typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id;
  await db.syncStripeSubscription({
    userId,
    stripeCustomerId: customerId,
    stripeSubscriptionId: subscription.id,
    status: normalizedSubscriptionStatus(subscription.status),
    currentPeriodStart: billing.current_period_start ? new Date(billing.current_period_start * 1000) : null,
    currentPeriodEnd: billing.current_period_end ? new Date(billing.current_period_end * 1000) : null,
    canceledAt: subscription.cancel_at ? new Date(subscription.cancel_at * 1000) : null,
  });
}

const planRank: Record<AbccPlanKey, number> = { free: 0, creator: 1, master: 2, lifetime: 3 };

/** True when an existing, still-live entitlement outranks `plan` and must not be overwritten by it. */
function outranks(existing: Awaited<ReturnType<typeof db.getEntitlementByUserId>>, plan: AbccPlanKey) {
  if (!existing || existing.status === "canceled" || existing.status === "expired") return false;
  if (existing.expiresAt && existing.expiresAt < new Date() && existing.status === "active") return false;
  return planRank[existing.plan] > planRank[plan];
}

/** Drop a user back to Free. `onlyPlans` limits the revoke to entitlements from those plans (so a cancelled sub can't strip Lifetime). */
async function revokeAccess(userId: number, onlyPlans?: AbccPlanKey[]) {
  const existing = await db.getEntitlementByUserId(userId);
  if (!existing || (onlyPlans && !onlyPlans.includes(existing.plan))) return;
  const free = ABCC_PLANS.free;
  await db.upsertEntitlement({
    userId,
    plan: "free",
    status: "canceled",
    source: "stripe",
    albumAllowance: free.allowance ?? 0,
    unlimitedAlbums: false,
    watermarkRemoved: free.watermarkRemoved,
    renewalAnchorAt: existing.renewalAnchorAt,
    graceEndsAt: null,
    expiresAt: new Date(),
  });
}

/** Lifetime buyers have no subscription row, so fall back to the abccUserId stamped on the Stripe customer at checkout. */
async function userIdForCustomer(stripe: Stripe, customer: string | { id: string } | null | undefined) {
  if (!customer) return undefined;
  const id = typeof customer === "string" ? customer : customer.id;
  const row = await db.getSubscriptionByStripeCustomerId(id);
  if (row) return row.userId;
  const record = await stripe.customers.retrieve(id);
  const fromMetadata = "deleted" in record && record.deleted ? NaN : Number(record.metadata?.abccUserId);
  return fromMetadata || undefined;
}

async function grantAccess(userId: number, plan: AbccPlanKey, source: "stripe" | "manual" = "stripe", renewalAnchorAt: Date | null = null, expiresAt: Date | null = null, preserveOriginalAnchor = false) {
  const policy = ABCC_PLANS[plan];
  const current = await db.getEntitlementByUserId(userId);
  if (outranks(current, plan)) return; // never downgrade Lifetime/Master with a lower plan event
  const existing = preserveOriginalAnchor ? current : undefined;
  const originalAnchor = existing?.renewalAnchorAt ?? renewalAnchorAt;
  const adjustedExpiry = preserveOriginalAnchor && originalAnchor ? addMonths(originalAnchor, 12) : expiresAt;
  await db.upsertEntitlement({
    userId,
    plan,
    status: "active",
    source,
    albumAllowance: policy.allowance ?? 0,
    unlimitedAlbums: policy.allowance === null,
    watermarkRemoved: policy.watermarkRemoved,
    renewalAnchorAt: originalAnchor,
    graceEndsAt: null,
    expiresAt: adjustedExpiry,
  });
}

async function markPastDue(userId: number, plan: AbccPlanKey, periodEnd: Date | null) {
  const renewalAnchorAt = periodEnd ?? new Date();
  const policy = ABCC_PLANS[plan];
  await db.upsertEntitlement({
    userId,
    plan,
    status: "grace_quiet",
    source: "stripe",
    albumAllowance: policy.allowance ?? 0,
    unlimitedAlbums: policy.allowance === null,
    watermarkRemoved: policy.watermarkRemoved,
    renewalAnchorAt,
    graceEndsAt: addMonths(renewalAnchorAt, 6),
    expiresAt: renewalAnchorAt,
  });
}

export function registerStripeWebhook(app: Express) {
  const configuration = stripeForWebhook();
  if (!configuration) {
    console.warn("[Stripe] Webhook disabled until ABCC payment configuration is present.");
    return;
  }

  app.post("/api/stripe/webhook", express.raw({ type: "application/json" }), async (req, res) => {
    const signature = req.headers["stripe-signature"];
    if (!signature || Array.isArray(signature)) return res.status(400).send("Missing Stripe signature");
    let event: Stripe.Event;
    try {
      event = configuration.stripe.webhooks.constructEvent(req.body, signature, configuration.webhookSecret);
    } catch (error) {
      console.warn("[Stripe] Webhook signature verification failed", error);
      return res.status(400).send("Webhook signature verification failed");
    }

    if (await db.hasProcessedStripeEvent(event.id)) return res.json({ received: true, duplicate: true });

    try {
      if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
        const session = event.data.object as Stripe.Checkout.Session;
        const userId = Number(session.metadata?.abccUserId);
        const plan = session.metadata?.abccPlan as AbccPlanKey | undefined;
        // Not an ABCC checkout (Payment Link, other product): acknowledge so Stripe stops retrying.
        if (!userId || !plan || !(plan in ABCC_PLANS)) return res.json({ received: true, ignored: true });
        // Delayed methods fire `completed` while unpaid; access waits for async_payment_succeeded.
        if (session.payment_status === "paid") {
          if (plan === "lifetime") {
            await grantAccess(userId, plan);
          } else if (session.subscription) {
            const stripeSubscription = await configuration.stripe.subscriptions.retrieve(String(session.subscription));
            const billing = stripeSubscription as unknown as { current_period_start?: number; current_period_end?: number };
            const start = billing.current_period_start ? new Date(billing.current_period_start * 1000) : null;
            const end = billing.current_period_end ? new Date(billing.current_period_end * 1000) : null;
            await syncLegacySubscription(userId, stripeSubscription);
            await grantAccess(userId, plan, "stripe", start, end);
          }
        }
      }

      if (event.type === "checkout.session.async_payment_failed") {
        const session = event.data.object as Stripe.Checkout.Session;
        const userId = Number(session.metadata?.abccUserId);
        const plan = session.metadata?.abccPlan as AbccPlanKey | undefined;
        if (userId && plan && plan in ABCC_PLANS) await revokeAccess(userId, [plan]);
      }

      if (event.type === "customer.subscription.updated" || event.type === "customer.subscription.deleted") {
        const stripeSubscription = event.data.object as Stripe.Subscription;
        const userId = Number(stripeSubscription.metadata.abccUserId);
        const plan = stripeSubscription.metadata.abccPlan as AbccPlanKey | undefined;
        if (!userId || !plan || !(plan in ABCC_PLANS)) return res.json({ received: true, ignored: true });
        const billing = stripeSubscription as unknown as { current_period_start?: number; current_period_end?: number };
        const periodStart = billing.current_period_start ? new Date(billing.current_period_start * 1000) : null;
        const periodEnd = billing.current_period_end ? new Date(billing.current_period_end * 1000) : null;
        await syncLegacySubscription(userId, stripeSubscription);
        if (event.type === "customer.subscription.deleted" || stripeSubscription.status === "canceled") {
          await revokeAccess(userId, [plan]);
        } else if (stripeSubscription.status === "active") {
          await grantAccess(userId, plan, "stripe", periodStart, periodEnd, true);
        } else if ((stripeSubscription.status === "past_due" || stripeSubscription.status === "unpaid") && !outranks(await db.getEntitlementByUserId(userId), plan)) {
          await markPastDue(userId, plan, periodEnd);
        }
      }

      if (event.type === "invoice.payment_failed") {
        const invoice = event.data.object as Stripe.Invoice & { subscription?: string | { id: string } | null };
        const subId = typeof invoice.subscription === "string" ? invoice.subscription : invoice.subscription?.id;
        if (subId) {
          const stripeSubscription = await configuration.stripe.subscriptions.retrieve(subId);
          const userId = Number(stripeSubscription.metadata.abccUserId);
          const plan = stripeSubscription.metadata.abccPlan as AbccPlanKey | undefined;
          if (userId && plan && plan in ABCC_PLANS && !outranks(await db.getEntitlementByUserId(userId), plan)) {
            const end = (stripeSubscription as unknown as { current_period_end?: number }).current_period_end;
            await markPastDue(userId, plan, end ? new Date(end * 1000) : null);
          }
        }
      }

      if (event.type === "charge.refunded" || event.type === "charge.dispute.created" || event.type === "charge.dispute.closed") {
        const isDispute = event.type !== "charge.refunded";
        const dispute = isDispute ? (event.data.object as Stripe.Dispute) : undefined;
        // A closed dispute only matters if it was lost; a won one leaves access as-is.
        const revoke = event.type === "charge.refunded"
          ? (event.data.object as Stripe.Charge).refunded // full refund only
          : event.type === "charge.dispute.created" || dispute?.status === "lost";
        if (revoke) {
          const charge = isDispute
            ? await configuration.stripe.charges.retrieve(typeof dispute!.charge === "string" ? dispute!.charge : dispute!.charge.id)
            : (event.data.object as Stripe.Charge);
          const userId = await userIdForCustomer(configuration.stripe, charge.customer);
          if (userId) await revokeAccess(userId);
        }
      }

      await db.markStripeEventProcessed(event.id, event.type);
      return res.json({ received: true });
    } catch (error) {
      console.error("[Stripe] Webhook processing failed", error);
      return res.status(500).send("Webhook processing failed");
    }
  });
}
