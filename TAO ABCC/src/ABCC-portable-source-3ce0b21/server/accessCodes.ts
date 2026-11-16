import { createHash, randomBytes } from "node:crypto";
import { TRPCError } from "@trpc/server";
import type { AbccPlanKey } from "../shared/abcc";
import * as db from "./db";

export const ACCESS_CODE_DURATIONS = {
  "24h": { label: "24 hours", hours: 24 },
  "7d": { label: "7 days", hours: 24 * 7 },
  "3m": { label: "3 months", hours: 24 * 92 },
  "1y": { label: "1 year", hours: 24 * 365 },
} as const;

export type AccessCodeDuration = keyof typeof ACCESS_CODE_DURATIONS;

function hashCode(code: string) {
  return createHash("sha256").update(code.trim().toUpperCase()).digest("hex");
}

function newCode() {
  return `ABCC-${randomBytes(3).toString("hex").toUpperCase()}-${randomBytes(3).toString("hex").toUpperCase()}`;
}

export async function issueAccessCode(input: {
  issuedByUserId: number;
  plan: Extract<AbccPlanKey, "creator" | "master">;
  duration: AccessCodeDuration;
  maxUses: number;
  expiresAt?: Date | null;
}) {
  const rawCode = newCode();
  const created = await db.createAccessCodeRecord({
    codeHash: hashCode(rawCode),
    codeHint: rawCode.slice(-7),
    plan: input.plan,
    durationHours: ACCESS_CODE_DURATIONS[input.duration].hours,
    maxUses: input.maxUses,
    expiresAt: input.expiresAt ?? null,
    createdByUserId: input.issuedByUserId,
  });
  if (!created) throw new Error("Could not create an access code.");
  return { code: rawCode, record: created, durationLabel: ACCESS_CODE_DURATIONS[input.duration].label };
}

export async function redeemAccessCode(input: { userId: number; rawCode: string }) {
  const code = await db.getAccessCodeByHash(hashCode(input.rawCode));
  if (!code || !code.active) throw new TRPCError({ code: "NOT_FOUND", message: "That access code is not available." });
  if (code.expiresAt && code.expiresAt < new Date()) throw new TRPCError({ code: "BAD_REQUEST", message: "That access code has expired." });
  if (code.usedCount >= code.maxUses) throw new TRPCError({ code: "BAD_REQUEST", message: "That access code has reached its use limit." });
  if (await db.getAccessCodeRedemption(code.id, input.userId)) throw new TRPCError({ code: "CONFLICT", message: "This account has already redeemed that code." });

  const accessEndsAt = new Date(Date.now() + code.durationHours * 60 * 60 * 1000);
  try {
    await db.redeemAccessCodeRecord(code.id, input.userId, code.plan, accessEndsAt);
  } catch (error) {
    throw new TRPCError({ code: "CONFLICT", message: error instanceof Error ? error.message : "This access code could not be redeemed." });
  }
  return { plan: code.plan, accessEndsAt };
}
