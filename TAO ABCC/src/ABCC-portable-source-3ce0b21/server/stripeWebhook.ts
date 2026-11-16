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

async function grantAccess(userId: number, plan: AbccPlanKey, source: "stripe" | "manual" = "stripe", renewalAnchorAt: Date | null = null, expiresAt: Date | null = null, preserveOriginalAnchor = false) {
  const policy = ABCC_PLANS[plan];
  const existing = preserveOriginalAnchor ? await db.getEntitlementByUserId(userId) : undefined;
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
      return res.status(400).send(`Webhook signature verification failed: ${error instanceof Error ? error.message : "unknown error"}`);
    }

    try {
      if (event.type === "checkout.session.completed") {
        const session = event.data.object as Stripe.Checkout.Session;
        const userId = Number(session.metadata?.abccUserId);
        const plan = session.metadata?.abccPlan as AbccPlanKey | undefined;
        if (!userId || !plan || !(plan in ABCC_PLANS)) throw new Error("Missing ABCC checkout metadata");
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

      if (event.type === "customer.subscription.updated") {
        const stripeSubscription = event.data.object as Stripe.Subscription;
        const userId = Number(stripeSubscription.metadata.abccUserId);
        const plan = stripeSubscription.metadata.abccPlan as AbccPlanKey | undefined;
        if (!userId || !plan || !(plan in ABCC_PLANS)) throw new Error("Missing ABCC subscription metadata");
        const billing = stripeSubscription as unknown as { current_period_start?: number; current_period_end?: number };
        const periodStart = billing.current_period_start ? new Date(billing.current_period_start * 1000) : null;
        const periodEnd = billing.current_period_end ? new Date(billing.current_period_end * 1000) : null;
        await syncLegacySubscription(userId, stripeSubscription);
        if (stripeSubscription.status === "active") {
          await grantAccess(userId, plan, "stripe", periodStart, periodEnd, true);
        }
        if (stripeSubscription.status === "past_due" || stripeSubscription.status === "unpaid") {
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
      }

      return res.json({ received: true });
    } catch (error) {
      console.error("[Stripe] Webhook processing failed", error);
      return res.status(500).send("Webhook processing failed");
    }
  });
}
