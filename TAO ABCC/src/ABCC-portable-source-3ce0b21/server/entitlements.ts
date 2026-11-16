import { ABCC_PLANS, type AbccPlanKey } from "../shared/abcc";
import * as db from "./db";

export type AccessStatus = "active" | "grace_quiet" | "grace_attention" | "expired" | "canceled";

export type AbccAccess = {
  plan: AbccPlanKey;
  status: AccessStatus;
  albumAllowance: number | null;
  watermarkRemoved: boolean;
  renewalAnchorAt: Date | null;
  graceEndsAt: Date | null;
  expiresAt: Date | null;
};

const planRank: Record<AbccPlanKey, number> = { free: 0, creator: 1, master: 2, lifetime: 3 };

export function combinePurchasedAndTemporaryAccess(purchased: AbccAccess, temporary: Array<{ plan: "creator" | "master"; accessEndsAt: Date }>): AbccAccess {
  const highestTemporary = temporary.reduce<{ plan: "creator" | "master"; accessEndsAt: Date } | undefined>((current, grant) => {
    if (!current || planRank[grant.plan] > planRank[current.plan]) return grant;
    return current;
  }, undefined);
  if (!highestTemporary || planRank[purchased.plan] >= planRank[highestTemporary.plan]) return purchased;
  const upgraded = accessForPlan(highestTemporary.plan, purchased.status === "grace_quiet" || purchased.status === "grace_attention" ? purchased.status : "active");
  return { ...upgraded, renewalAnchorAt: purchased.renewalAnchorAt, graceEndsAt: purchased.graceEndsAt, expiresAt: highestTemporary.accessEndsAt };
}

export function accessForPlan(plan: AbccPlanKey, status: AccessStatus = "active"): AbccAccess {
  const policy = ABCC_PLANS[plan];
  return {
    plan,
    status,
    albumAllowance: policy.allowance,
    watermarkRemoved: policy.watermarkRemoved,
    renewalAnchorAt: null,
    graceEndsAt: null,
    expiresAt: null,
  };
}

export function resolveEntitlementStatus(status: AccessStatus, renewalAnchorAt: Date | null, graceEndsAt: Date | null, now: Date = new Date()): AccessStatus {
  if (status !== "grace_quiet" || !renewalAnchorAt) return status;
  const quietGraceEnd = addMonths(renewalAnchorAt, 3);
  if (now <= quietGraceEnd) return "grace_quiet";
  if (!graceEndsAt || now <= graceEndsAt) return "grace_attention";
  return "expired";
}

export async function getAccessForUser(userId: number): Promise<AbccAccess> {
  const entitlement = await db.getEntitlementByUserId(userId);
  const temporaryGrants = await db.getActiveTemporaryAccessGrantsByUserId(userId);
  if (entitlement) {
    if (entitlement.status === "active" && entitlement.expiresAt && entitlement.expiresAt < new Date()) {
      return combinePurchasedAndTemporaryAccess({ ...accessForPlan("free", "expired"), expiresAt: entitlement.expiresAt, renewalAnchorAt: entitlement.renewalAnchorAt, graceEndsAt: entitlement.graceEndsAt }, temporaryGrants);
    }
    const derivedStatus = resolveEntitlementStatus(entitlement.status, entitlement.renewalAnchorAt, entitlement.graceEndsAt);
    if (derivedStatus === "expired") {
      return combinePurchasedAndTemporaryAccess({
        ...accessForPlan("free", "expired"),
        renewalAnchorAt: entitlement.renewalAnchorAt,
        graceEndsAt: entitlement.graceEndsAt,
        expiresAt: entitlement.expiresAt,
      }, temporaryGrants);
    }
    return combinePurchasedAndTemporaryAccess({
      plan: entitlement.plan,
      status: derivedStatus,
      albumAllowance: entitlement.unlimitedAlbums ? null : entitlement.albumAllowance,
      watermarkRemoved: entitlement.watermarkRemoved,
      renewalAnchorAt: entitlement.renewalAnchorAt,
      graceEndsAt: entitlement.graceEndsAt,
      expiresAt: entitlement.expiresAt,
    }, temporaryGrants);
  }

  // Existing active legacy subscribers keep Creator-level access while their
  // record is migrated into the entitlement table.
  const legacy = await db.getSubscriptionByUserId(userId);
  if (legacy?.status === "active" || legacy?.status === "trialing") {
    return combinePurchasedAndTemporaryAccess({ ...accessForPlan("creator"), renewalAnchorAt: legacy.currentPeriodStart, expiresAt: legacy.currentPeriodEnd }, temporaryGrants);
  }

  return combinePurchasedAndTemporaryAccess(accessForPlan("free"), temporaryGrants);
}

function addMonths(date: Date, months: number) {
  const next = new Date(date);
  next.setUTCMonth(next.getUTCMonth() + months);
  return next;
}
