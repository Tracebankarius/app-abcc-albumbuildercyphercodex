import * as db from "./db";

export type AbccFeatureFlags = {
  referralTracking: boolean;
  standaloneExport: boolean;
  filmLinks: boolean;
};

export type AbccPublicExperience = { primaryCta: string; defaultGeometry: string };

export const DEFAULT_ABCC_FEATURE_FLAGS: AbccFeatureFlags = {
  referralTracking: true,
  standaloneExport: true,
  filmLinks: true,
};

export const DEFAULT_ABCC_PUBLIC_EXPERIENCE: AbccPublicExperience = {
  primaryCta: "Build your own album",
  defaultGeometry: "flower-of-life",
};

export function normalizeFeatureFlags(value: unknown): AbccFeatureFlags {
  const source = value && typeof value === "object" ? value as Partial<AbccFeatureFlags> : {};
  return {
    referralTracking: typeof source.referralTracking === "boolean" ? source.referralTracking : DEFAULT_ABCC_FEATURE_FLAGS.referralTracking,
    standaloneExport: typeof source.standaloneExport === "boolean" ? source.standaloneExport : DEFAULT_ABCC_FEATURE_FLAGS.standaloneExport,
    filmLinks: typeof source.filmLinks === "boolean" ? source.filmLinks : DEFAULT_ABCC_FEATURE_FLAGS.filmLinks,
  };
}

export function normalizePublicExperience(value: unknown): AbccPublicExperience {
  const source = value && typeof value === "object" ? value as Partial<AbccPublicExperience> : {};
  const primaryCta = typeof source.primaryCta === "string" ? source.primaryCta.trim().slice(0, 96) : "";
  const defaultGeometry = typeof source.defaultGeometry === "string" && /^[a-z0-9-]{2,80}$/.test(source.defaultGeometry)
    ? source.defaultGeometry
    : DEFAULT_ABCC_PUBLIC_EXPERIENCE.defaultGeometry;
  return { primaryCta: primaryCta || DEFAULT_ABCC_PUBLIC_EXPERIENCE.primaryCta, defaultGeometry };
}

export async function getAbccFeatureFlags() {
  const stored = await db.getAppSettingsByKeys(["featureFlags"]);
  return normalizeFeatureFlags(stored.featureFlags);
}

export async function getPublicAbccExperience() {
  const stored = await db.getAppSettingsByKeys(["publicExperience"]);
  return { publicExperience: normalizePublicExperience(stored.publicExperience), featureFlags: await getAbccFeatureFlags() };
}
