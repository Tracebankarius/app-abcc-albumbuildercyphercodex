import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ABCC_PLANS, ABCC_RULES } from "../shared/abcc";
import { accessForPlan, resolveEntitlementStatus } from "./entitlements";

const projectRoot = path.resolve(import.meta.dirname, "..");

describe("ABCC canon", () => {
  it("defines the approved plan limits, pricing labels, and watermark rights", () => {
    expect(ABCC_PLANS.free.allowance).toBe(10);
    expect(ABCC_PLANS.creator.allowance).toBe(30);
    expect(ABCC_PLANS.creator.priceLabel).toBe("$3.33 / year");
    expect(ABCC_PLANS.master.allowance).toBeNull();
    expect(ABCC_PLANS.master.priceLabel).toBe("$44 / year");
    expect(ABCC_PLANS.lifetime.priceLabel).toBe("$111.11 once");
    expect(ABCC_PLANS.creator.watermarkRemoved).toBe(false);
    expect(ABCC_PLANS.master.watermarkRemoved).toBe(true);
    expect(ABCC_PLANS.lifetime.watermarkRemoved).toBe(true);
  });

  it("keeps the agreed release and grace-period limits in one shared contract", () => {
    expect(ABCC_RULES.maxTracksPerAlbum).toBe(21);
    expect(ABCC_RULES.quietGraceMonths).toBe(3);
    expect(ABCC_RULES.attentionGraceMonths).toBe(3);
    expect(accessForPlan("free")).toMatchObject({ plan: "free", albumAllowance: 10, watermarkRemoved: false });
    expect(accessForPlan("master")).toMatchObject({ plan: "master", albumAllowance: null, watermarkRemoved: true });
  });

  it("keeps a missed renewal quiet for three months, then persistent for three months before expiry", () => {
    const due = new Date("2026-01-01T00:00:00.000Z");
    const end = new Date("2026-07-01T00:00:00.000Z");
    expect(resolveEntitlementStatus("grace_quiet", due, end, new Date("2026-03-31T23:59:59.000Z"))).toBe("grace_quiet");
    expect(resolveEntitlementStatus("grace_quiet", due, end, new Date("2026-04-01T00:00:01.000Z"))).toBe("grace_attention");
    expect(resolveEntitlementStatus("grace_quiet", due, end, new Date("2026-07-01T00:00:00.000Z"))).toBe("grace_attention");
    expect(resolveEntitlementStatus("grace_quiet", due, end, new Date("2026-07-01T00:00:01.000Z"))).toBe("expired");
  });

  it("removes legacy Master Cradle and Cat/Dog claims from active ABCC payment screens", async () => {
    const pagePaths = [
      "client/src/pages/Home.tsx",
      "client/src/pages/Subscription.tsx",
      "client/src/pages/SubscriptionSuccess.tsx",
      "client/src/pages/SubscriptionCancel.tsx",
    ];
    const pages = await Promise.all(pagePaths.map((file) => readFile(path.join(projectRoot, file), "utf8")));
    const activeCopy = pages.join("\n");

    expect(activeCopy).not.toMatch(/Master Cradle|Cat vs\. Dog|Animal naming|Dog Army/i);
    expect(activeCopy).toContain("ABCC");
    expect(activeCopy).toContain("Object.keys(ABCC.plans)");
    expect(activeCopy).toContain("Choose ${plan.name}");
  });
});
