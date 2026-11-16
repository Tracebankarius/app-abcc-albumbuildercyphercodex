import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(process.cwd());

describe("ABCC Control Centre contract", () => {
  it("requires the administrator role before exposing global settings", () => {
    const router = readFileSync(resolve(root, "server/routers.ts"), "utf8");
    expect(router).toContain('ctx.user.role !== "admin"');
    expect(router).toContain("control: router");
    expect(router).toContain("getSettings: ownerProcedure");
    expect(router).toContain("updateSetting: ownerProcedure");
  });

  it("keeps public experience and feature flags separate from payment secrets and published manifests", () => {
    const page = readFileSync(resolve(root, "client/src/pages/ControlCentre.tsx"), "utf8");
    expect(page).toContain("Invitation & new-draft defaults");
    expect(page).toContain("Feature switches");
    expect(page).toContain("CURRENT READINESS");
    expect(page).toContain("Owner storage");
    expect(page).toContain("Managed adapter active; external migration pending");
    expect(page).toContain("CANONICAL PLAN POLICY");
    expect(page).toContain("SACRED-GEOMETRY ASSET LIBRARY");
    expect(page).toContain("ABCC_GEOMETRY_ASSETS.length");
    expect(page).toContain("creators can always choose a different layer in the Studio");
    expect(page).toContain("ABCC_PLANS");
    expect(page).toContain("intentionally read-only here");
    expect(page).toContain("trpc.system.abccReadiness.useQuery");
    expect(page).toContain("SETTING HISTORY & ROLLBACK");
    expect(page).toContain("TRIAL ACCESS CODES");
    expect(page).toContain("Issue trial code");
    expect(page).toContain("Share Album remains prominent on every public release");
    expect(page).toContain("intentionally not switchable off");
    expect(page).toContain("restore.mutate");
    expect(page).toContain("Neither operation changes Stripe pricing");
    expect(page).not.toContain("STRIPE_SECRET_KEY");
  });

  it("records rollback through an append-only setting-version path rather than modifying release manifests", () => {
    const router = readFileSync(resolve(root, "server/routers.ts"), "utf8");
    const db = readFileSync(resolve(root, "server/db.ts"), "utf8");
    expect(router).toContain("history: ownerProcedure");
    expect(router).toContain("restoreVersion: ownerProcedure");
    expect(db).toContain("appSettingVersions");
    expect(db).toContain("Restored settings from version");
    expect(db).not.toContain("albumReleases).set");
  });
});
