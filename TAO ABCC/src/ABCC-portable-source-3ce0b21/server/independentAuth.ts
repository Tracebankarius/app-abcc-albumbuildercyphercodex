import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCallback);
const PIN_PATTERN = /^\d{4}$/;
const KEY_LENGTH = 64;

export function normalizeIndependentEmail(value: string) {
  const normalized = value.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized) || normalized.length > 320) throw new Error("Enter a valid email address.");
  return normalized;
}

export function assertFourDigitPin(value: string) {
  if (!PIN_PATTERN.test(value)) throw new Error("Your PIN must contain exactly four digits.");
}

export async function hashIndependentPin(pin: string, pepper: string, salt = randomBytes(16).toString("base64url")) {
  assertFourDigitPin(pin);
  if (pepper.length < 32) throw new Error("Independent authentication is not configured securely.");
  const hash = await scrypt(`${pin}:${pepper}`, salt, KEY_LENGTH) as Buffer;
  return { salt, hash: hash.toString("base64url") };
}

export async function verifyIndependentPin(input: { pin: string; pepper: string; salt: string; hash: string }) {
  try {
    assertFourDigitPin(input.pin);
    const derived = await hashIndependentPin(input.pin, input.pepper, input.salt);
    const expected = Buffer.from(input.hash, "base64url");
    const actual = Buffer.from(derived.hash, "base64url");
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

export function createIndependentOpaqueToken() {
  const token = randomBytes(32).toString("base64url");
  return { token, tokenHash: hashIndependentToken(token) };
}

export function hashIndependentToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function getIndependentAuthPepper() {
  const pepper = process.env.ABCC_AUTH_PIN_PEPPER ?? process.env.AUTH_PIN_PEPPER;
  if (!pepper || pepper.length < 32) throw new Error("Independent authentication is awaiting secure owner configuration.");
  return pepper;
}

export function nextLoginAttemptAt(failedAttemptCount: number, now = new Date()) {
  const delaySeconds = failedAttemptCount >= 8 ? 15 * 60 : failedAttemptCount >= 5 ? 5 * 60 : failedAttemptCount >= 3 ? 30 : 0;
  return delaySeconds ? new Date(now.getTime() + delaySeconds * 1000) : null;
}
