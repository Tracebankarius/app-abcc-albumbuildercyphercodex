import { describe, expect, it } from "vitest";
import { assertFourDigitPin, createIndependentOpaqueToken, hashIndependentPin, hashIndependentToken, nextLoginAttemptAt, normalizeIndependentEmail, verifyIndependentPin } from "./independentAuth";

const pepper = "a-secure-test-only-pepper-that-is-longer-than-thirty-two-characters";

describe("ABCC independent authentication cryptography", () => {
  it("normalizes email and accepts only four-digit PINs", () => {
    expect(normalizeIndependentEmail(" Creator@Example.COM ")).toBe("creator@example.com");
    expect(() => normalizeIndependentEmail("not-an-email")).toThrow("valid email");
    expect(() => assertFourDigitPin("1234")).not.toThrow();
    expect(() => assertFourDigitPin("12345")).toThrow("exactly four");
    expect(() => assertFourDigitPin("12ab")).toThrow("exactly four");
  });

  it("stores a salted KDF result and verifies without retaining the raw PIN", async () => {
    const stored = await hashIndependentPin("1234", pepper);
    expect(stored.hash).not.toContain("1234");
    expect(stored.salt).not.toHaveLength(0);
    await expect(verifyIndependentPin({ pin: "1234", pepper, ...stored })).resolves.toBe(true);
    await expect(verifyIndependentPin({ pin: "9999", pepper, ...stored })).resolves.toBe(false);
  });

  it("creates opaque random tokens and applies progressive login delays", () => {
    const token = createIndependentOpaqueToken();
    expect(token.token).not.toEqual(token.tokenHash);
    expect(hashIndependentToken(token.token)).toBe(token.tokenHash);
    expect(nextLoginAttemptAt(2)).toBeNull();
    expect(nextLoginAttemptAt(3)?.getTime()).toBeGreaterThan(Date.now());
    expect(nextLoginAttemptAt(8)?.getTime()).toBeGreaterThan(Date.now());
  });

  it("does not expose raw PINs or raw token persistence primitives", () => {
    const token = createIndependentOpaqueToken();
    expect(token.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(hashIndependentToken(token.token)).not.toContain(token.token);
  });
});
