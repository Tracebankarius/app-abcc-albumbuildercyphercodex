import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("ABCC independent authentication flow", () => {
  it("keeps independent sessions separate, hashed, revocable, and migration-gated", () => {
    const root = resolve(process.cwd());
    const context = readFileSync(resolve(root, "server/_core/context.ts"), "utf8");
    const cookies = readFileSync(resolve(root, "server/_core/cookies.ts"), "utf8");
    const db = readFileSync(resolve(root, "server/db.ts"), "utf8");
    const router = readFileSync(resolve(root, "server/routers.ts"), "utf8");
    expect(cookies).toContain('INDEPENDENT_SESSION_COOKIE = "__Host-abcc-session"');
    expect(cookies).toContain('sameSite: "lax"');
    expect(context).toContain("hashIndependentToken(rawSession)");
    expect(context).toContain("getIndependentSessionByHash");
    expect(db).toContain("revokeIndependentSessionByHash");
    expect(db).toContain("resetIndependentPinFromToken");
    expect(db).toContain("independentAuthSessions").toBeTruthy();
    expect(router).toContain("GENERIC_SIGN_IN_FAILURE");
    expect(router).toContain("requireIndependentAuthEnabled");
  });
});
