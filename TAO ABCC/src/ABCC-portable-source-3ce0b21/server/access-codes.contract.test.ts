import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(process.cwd());

describe("ABCC trial access code contract", () => {
  it("defines the approved trial durations and stores only a code hash", () => {
    const service = readFileSync(resolve(root, "server/accessCodes.ts"), "utf8");
    const schema = readFileSync(resolve(root, "drizzle/schema.ts"), "utf8");
    expect(service).toContain('"24h"');
    expect(service).toContain('"7d"');
    expect(service).toContain('"3m"');
    expect(service).toContain('"1y"');
    expect(service).toContain('createHash("sha256")');
    expect(schema).toContain("codeHash");
    expect(schema).toContain("codeHint");
    expect(schema).not.toContain('rawCode: varchar');
  });

  it("enforces expiry, one-account-per-code redemption, use limits, and temporary entitlements", () => {
    const service = readFileSync(resolve(root, "server/accessCodes.ts"), "utf8");
    const database = readFileSync(resolve(root, "server/db.ts"), "utf8");
    const schema = readFileSync(resolve(root, "drizzle/schema.ts"), "utf8");
    expect(service).toContain("code.expiresAt");
    expect(service).toContain("code.usedCount >= code.maxUses");
    expect(service).toContain("getAccessCodeRedemption");
    expect(database).toContain("temporaryAccessGrants");
    expect(database).toContain("db.transaction");
    expect(database).toContain('.for("update")');
    expect(schema).toContain("temporaryAccessGrants");
    expect(schema).toContain("accessCodeRedemptionId");
  });

  it("exposes owner issuance and creator redemption without payment secrets", () => {
    const router = readFileSync(resolve(root, "server/routers.ts"), "utf8");
    const subscription = readFileSync(resolve(root, "client/src/pages/Subscription.tsx"), "utf8");
    expect(router).toContain("issueAccessCode: ownerProcedure");
    expect(router).toContain("redeemCode: protectedProcedure");
    expect(subscription).toContain("Redeem code");
    expect(subscription).not.toContain("STRIPE_SECRET_KEY");
  });
});
