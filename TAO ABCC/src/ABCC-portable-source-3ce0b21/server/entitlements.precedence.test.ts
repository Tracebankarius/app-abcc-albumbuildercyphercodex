import { describe, expect, it } from "vitest";
import { accessForPlan, combinePurchasedAndTemporaryAccess } from "./entitlements";

describe("ABCC entitlement precedence", () => {
  const trialEndsAt = new Date("2030-01-02T00:00:00.000Z");

  it("does not let a lower temporary trial downgrade a paid Master or Lifetime plan", () => {
    const paidMaster = combinePurchasedAndTemporaryAccess(accessForPlan("master"), [{ plan: "creator", accessEndsAt: trialEndsAt }]);
    const lifetime = combinePurchasedAndTemporaryAccess(accessForPlan("lifetime"), [{ plan: "master", accessEndsAt: trialEndsAt }]);

    expect(paidMaster.plan).toBe("master");
    expect(paidMaster.expiresAt).toBeNull();
    expect(lifetime.plan).toBe("lifetime");
    expect(lifetime.expiresAt).toBeNull();
  });

  it("temporarily upgrades lower access without writing over the purchased record", () => {
    const upgraded = combinePurchasedAndTemporaryAccess(accessForPlan("creator"), [{ plan: "master", accessEndsAt: trialEndsAt }]);

    expect(upgraded.plan).toBe("master");
    expect(upgraded.expiresAt).toEqual(trialEndsAt);
    expect(upgraded.watermarkRemoved).toBe(true);
  });

  it("selects the highest active temporary grant when no paid entitlement is stronger", () => {
    const access = combinePurchasedAndTemporaryAccess(accessForPlan("free"), [
      { plan: "creator", accessEndsAt: new Date("2030-01-01T00:00:00.000Z") },
      { plan: "master", accessEndsAt: trialEndsAt },
    ]);

    expect(access.plan).toBe("master");
    expect(access.expiresAt).toEqual(trialEndsAt);
  });
});
