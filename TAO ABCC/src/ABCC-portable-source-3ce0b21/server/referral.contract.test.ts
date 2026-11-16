import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(process.cwd());

describe("ABCC referral attribution contract", () => {
  it("records non-identifying release events and exposes analytics only through owner-scoped routes", () => {
    const schema = readFileSync(resolve(root, "drizzle/schema.ts"), "utf8");
    const db = readFileSync(resolve(root, "server/db.ts"), "utf8");
    const releases = readFileSync(resolve(root, "server/releases.ts"), "utf8");
    expect(schema).toContain('mysqlTable("releaseShareEvents"');
    expect(schema).not.toContain('varchar("ipAddress"');
    expect(schema).not.toContain('varchar("fingerprint"');
    expect(db).toContain("recordPublicReleaseEvent");
    expect(db).toContain("getReleaseAnalyticsForUser");
    expect(releases).toContain("recordShareEvent: publicProcedure");
    expect(releases).toContain("analytics: protectedProcedure");
  });

  it("keeps the release referral token in the listener link and stores it only for a future sign-up handoff", () => {
    const page = readFileSync(resolve(root, "client/src/pages/PublicRelease.tsx"), "utf8");
    expect(page).toContain("?via=");
    expect(page).toContain("abcc-referral-release");
    expect(page).toContain('eventType: "opened"');
  });
});
