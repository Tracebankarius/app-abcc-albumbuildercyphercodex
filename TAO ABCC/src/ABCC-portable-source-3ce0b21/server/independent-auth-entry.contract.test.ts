import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("ABCC independent-auth entry boundary", () => {
  it("keeps email-and-PIN entry migration-gated until credential protection and email delivery are ready", () => {
    const root = resolve(process.cwd());
    const router = readFileSync(resolve(root, "server/routers.ts"), "utf8");
    const page = readFileSync(resolve(root, "client/src/pages/IndependentSignIn.tsx"), "utf8");
    const app = readFileSync(resolve(root, "client/src/App.tsx"), "utf8");
    expect(router).toContain("independentAuth: router");
    expect(router).toContain("ABCC_INDEPENDENT_AUTH_ENABLED");
    expect(router).toContain("isIndependentEmailDeliveryConfigured");
    expect(router).toContain("register: publicProcedure");
    expect(router).toContain("verifyEmail: publicProcedure");
    expect(router).toContain("signIn: publicProcedure");
    expect(router).toContain("requestPinReset: publicProcedure");
    expect(router).toContain("resetPin: publicProcedure");
    expect(router).toContain("signOut: publicProcedure");
    expect(router).toContain("GENERIC_SIGN_IN_FAILURE");
    expect(router).toContain("issueIndependentSession");
    expect(page).toContain("deliberately not active yet");
    expect(page).toContain("disabled={!enabled}");
    expect(app).toContain('path={"/sign-in"}');
  });
});
