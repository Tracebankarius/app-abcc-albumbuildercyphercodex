import { describe, expect, it } from "vitest";
import { buildAbccCheckoutSessionPayload } from "./stripe";

describe("ABCC checkout payloads", () => {
  const base = { customerId: "cus_test", userId: 42, priceId: "price_test", appUrl: "https://abcc.example" };

  it.each(["creator", "master"] as const)("builds a recurring annual checkout payload for %s", (plan) => {
    const payload = buildAbccCheckoutSessionPayload({ ...base, plan });
    expect(payload.mode).toBe("subscription");
    expect(payload.subscription_data?.metadata).toEqual({ abccUserId: "42", abccPlan: plan });
    expect(payload).not.toHaveProperty("payment_intent_data");
    expect(payload.success_url).toBe("https://abcc.example/subscription/success?session_id={CHECKOUT_SESSION_ID}");
  });

  it("builds a one-time Lifetime payload with payment metadata rather than a subscription", () => {
    const payload = buildAbccCheckoutSessionPayload({ ...base, plan: "lifetime" });
    expect(payload.mode).toBe("payment");
    expect(payload.payment_intent_data?.metadata).toEqual({ abccUserId: "42", abccPlan: "lifetime" });
    expect(payload).not.toHaveProperty("subscription_data");
    expect(payload.cancel_url).toBe("https://abcc.example/subscription/cancel");
  });
});
