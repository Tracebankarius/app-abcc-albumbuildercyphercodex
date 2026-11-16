import Stripe from "stripe";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { ABCC_PLANS, type AbccPlanKey } from "../shared/abcc";
import * as db from "./db";
import { protectedProcedure, router } from "./_core/trpc";
import { getAccessForUser } from "./entitlements";
import { resolveAbccPaymentConfig } from "./paymentConfig";

const purchasablePlanSchema = z.enum(["creator", "master", "lifetime"]);
type PurchasablePlan = z.infer<typeof purchasablePlanSchema>;

export function buildAbccCheckoutSessionPayload(input: { customerId: string; userId: number; plan: PurchasablePlan; priceId: string; appUrl: string }) {
  const isLifetime = input.plan === "lifetime";
  const metadata = { abccUserId: String(input.userId), abccPlan: input.plan };
  return {
    customer: input.customerId,
    mode: isLifetime ? "payment" as const : "subscription" as const,
    line_items: [{ price: input.priceId, quantity: 1 }],
    metadata,
    ...(isLifetime ? { payment_intent_data: { metadata } } : { subscription_data: { metadata } }),
    success_url: `${input.appUrl}/subscription/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${input.appUrl}/subscription/cancel`,
  };
}

function stripeClient() {
  const apiKey = resolveAbccPaymentConfig().stripeSecretKey;
  if (!apiKey) {
    throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Payments are not configured yet." });
  }
  return new Stripe(apiKey);
}

function priceIdFor(plan: PurchasablePlan) {
  const priceId = resolveAbccPaymentConfig().priceIds[plan];
  if (!priceId) {
    throw new TRPCError({ code: "PRECONDITION_FAILED", message: `${ABCC_PLANS[plan].name} checkout is not configured yet.` });
  }
  return priceId;
}

function appUrl() {
  return resolveAbccPaymentConfig().appUrl;
}

export const stripeRouter = router({
  createCheckoutSession: protectedProcedure
    .input(z.object({ email: z.string().email(), plan: purchasablePlanSchema.default("creator") }))
    .mutation(async ({ ctx, input }) => {
      const stripe = stripeClient();
      const existingSubscription = await db.getSubscriptionByUserId(ctx.user.id);
      const customerId = existingSubscription?.stripeCustomerId ?? (await stripe.customers.create({
        email: input.email,
        metadata: { abccUserId: String(ctx.user.id) },
      })).id;
      const session = await stripe.checkout.sessions.create(buildAbccCheckoutSessionPayload({
        customerId,
        userId: ctx.user.id,
        plan: input.plan,
        priceId: priceIdFor(input.plan),
        appUrl: appUrl(),
      }));
      return { sessionId: session.id, url: session.url };
    }),

  getSubscriptionStatus: protectedProcedure.query(async ({ ctx }) => {
    const access = await getAccessForUser(ctx.user.id);
    return {
      ...access,
      isActive: access.status === "active" || access.status === "grace_quiet" || access.status === "grace_attention",
    };
  }),

  cancelSubscription: protectedProcedure.mutation(async ({ ctx }) => {
    const subscription = await db.getSubscriptionByUserId(ctx.user.id);
    if (!subscription?.stripeSubscriptionId) {
      throw new TRPCError({ code: "NOT_FOUND", message: "No renewable subscription was found." });
    }
    const stripe = stripeClient();
    const updated = await stripe.subscriptions.update(subscription.stripeSubscriptionId, { cancel_at_period_end: true });
    const billing = updated as unknown as { current_period_end?: number };
    // Stripe keeps it active until period end; mirror Stripe's status so access isn't cut immediately.
    // The webhook (customer.subscription.deleted) revokes access when the period actually ends.
    await db.updateSubscriptionStatus(subscription.id, updated.status === "canceled" ? "canceled" : "active", billing.current_period_end ? new Date(billing.current_period_end * 1000) : undefined);
    return { success: true, message: "Your access stays active until the end of the current annual period." };
  }),
});

export type StripeRouter = typeof stripeRouter;
export type { PurchasablePlan, AbccPlanKey };
