import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("ABCC owner operational metrics", () => {
  it("uses aggregate records and states uninstrumented boundaries rather than inventing data", () => {
    const root = resolve(process.cwd());
    const db = readFileSync(resolve(root, "server/db.ts"), "utf8");
    const router = readFileSync(resolve(root, "server/routers.ts"), "utf8");
    const control = readFileSync(resolve(root, "client/src/pages/ControlCentre.tsx"), "utf8");
    expect(db).toContain("getOwnerOperationalMetrics");
    expect(db).toContain("releaseExportEvents");
    expect(db).toContain("mediaReferences: { audio: 0, artwork: 0 }");
    expect(db).toContain("Media totals count stored audio and artwork references only");
    expect(db).toContain("Export totals count only owner-authorized HTML and ZIP export completions");
    expect(db).toContain("byte totals are not yet instrumented");
    expect(db).toContain("paidAccess: { creator: 0, master: 0, lifetime: 0, attentionGrace: 0 }");
    expect(db).toContain("payments: \"Subscription state reflects stored webhook records");
    expect(db).toContain("paymentAttention");
    expect(db).toContain("count()");
    expect(router).toContain("operationalMetrics: ownerProcedure");
    expect(control).toContain("OPERATIONS SNAPSHOT");
    expect(control).toContain('"Exports"');
    expect(control).toContain('"Media"');
    expect(control).toContain('"Subscriptions"');
    expect(control).toContain("need payment attention");
    expect(control).toContain("does not reveal listener identities");
  });
});
