import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";

function publicContext() {
  return {
    user: null,
    req: { headers: {}, protocol: "https", get: () => "abcc.example" },
    res: { cookie: () => undefined, clearCookie: () => undefined },
  } as never;
}

function protectedContext() {
  return {
    user: { id: 999999, role: "user", openId: "trpc-test", name: "tRPC test" },
    req: { headers: {}, protocol: "https", get: () => "abcc.example" },
    res: { cookie: () => undefined, clearCookie: () => undefined },
  } as never;
}

describe("ABCC tRPC public procedures", () => {
  it("returns an explicit migration-gated independent-auth status through the real router caller", async () => {
    const caller = appRouter.createCaller(publicContext());
    const status = await caller.independentAuth.status();
    expect(typeof status.enabled).toBe("boolean");
    expect(typeof status.credentialProtectionReady).toBe("boolean");
    expect(typeof status.emailDeliveryReady).toBe("boolean");
    expect(["independent", "managed_bridge"]).toContain(status.currentMode);
  });

  it("rejects malformed public reset tokens before calling credential or email infrastructure", async () => {
    const caller = appRouter.createCaller(publicContext());
[REDACTED by stack upload 2026-11-16: possible secret (generic-password-assign)]
  });

  it("rejects malformed public share-event input before touching referral analytics persistence", async () => {
    const caller = appRouter.createCaller(publicContext());
    await expect(caller.releases.recordShareEvent({ slug: "", eventType: "opened" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("rejects malformed protected access-code input before redemption lookup", async () => {
    const caller = appRouter.createCaller(protectedContext());
    await expect(caller.access.redeemCode({ code: "short" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });
});
