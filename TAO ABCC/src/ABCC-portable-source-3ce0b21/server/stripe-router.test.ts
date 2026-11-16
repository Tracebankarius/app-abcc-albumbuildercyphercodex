import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";

function protectedContext() {
  return {
    user: { id: 999999, role: "user", openId: "payment-test", name: "Payment test" },
    req: { headers: {}, protocol: "https", get: () => "abcc.example" },
    res: { cookie: () => undefined, clearCookie: () => undefined },
  } as never;
}

describe("ABCC Stripe checkout safety", () => {
  it("rejects malformed checkout input through the real protected tRPC procedure before any payment action", async () => {
    const caller = appRouter.createCaller(protectedContext());
    await expect(caller.stripe.createCheckoutSession({ email: "not-an-email", plan: "creator" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("keeps checkout disabled with an explicit safe error while secure Stripe configuration is absent", async () => {
    const caller = appRouter.createCaller(protectedContext());
    await expect(caller.stripe.createCheckoutSession({ email: "creator@example.com", plan: "creator" })).rejects.toMatchObject({
      code: "PRECONDITION_FAILED",
      message: "Payments are not configured yet.",
    });
  });
});
