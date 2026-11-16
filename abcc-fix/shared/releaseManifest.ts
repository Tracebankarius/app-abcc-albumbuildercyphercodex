export const ABCC_RELEASE_MANIFEST_VERSION = 1 as const;

export type AbccReleaseMetadata = Record<string, unknown>;
export type AbccSocialLink = { label: string; url: string };

export type AbccReleasePresentation = {
  background?: string;
  foreground?: string;
  accent?: string;
  fontFamily?: string;
  glowIntensity?: number;
  geometryPattern?: string;
  geometryAssetUrl?: string | null;
  layoutTemplate?: string;
  artworkPositionX?: number;
  artworkPositionY?: number;
  textAlignment?: string;
  textOffsetX?: number;
  textOffsetY?: number;
};

export type AbccReleaseTrack = {
  number: number;
  title: string;
  audioUrl: string | null;
  filmClipUrl: string | null;
  lyrics: string | null;
  notes: string | null;
  durationSeconds: number | null;
  isSecret: boolean;
  metadata: AbccReleaseMetadata;
};

export type AbccReleaseManifest = {
  schemaVersion: typeof ABCC_RELEASE_MANIFEST_VERSION;
  product: "ABCC";
  release: { version: number; createdAt: string };
  artist: { name: string; links?: AbccSocialLink[]; supportUrl?: string | null };
  album: {
    title: string;
    description: string | null;
    artworkUrl: string | null;
    socialMediaImage: string | null;
    socialMediaText: string | null;
    metadata: AbccReleaseMetadata;
    presentation: AbccReleasePresentation;
  };
  tracks: AbccReleaseTrack[];
  invitation: {
    label: string;
    path: "/abcc";
  };
  attribution?: {
    required: boolean;
    label: string;
  };
};

export function parseReleaseMetadata(value: string | null | undefined): AbccReleaseMetadata {
  if (!value) return {};
  try {
    const parsed = JSON.parse(value) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as AbccReleaseMetadata)
      : {};
  } catch {
    return {};
  }
}

/** Media/link URLs may only be https or ABCC's own storage path. Anything else becomes null. */
export const ABCC_OWN_STORAGE_PREFIX = "/manus-storage/";
export function safeMediaUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const url = value.trim();
  if (url.startsWith(ABCC_OWN_STORAGE_PREFIX) && !url.includes("..")) return url;
  if (!/^https:\/\//i.test(url)) return null;
  try { return new URL(url).protocol === "https:" ? url : null; } catch { return null; }
}
export function isSafeMediaUrl(value: string | null | undefined) {
  return value == null || value === "" || safeMediaUrl(value) !== null;
}

export function parseAbccSocialLinks(value: unknown): AbccSocialLink[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const candidate = entry as Record<string, unknown>;
    const label = typeof candidate.label === "string" ? candidate.label.trim().slice(0, 48) : "";
    const url = typeof candidate.url === "string" ? candidate.url.trim().slice(0, 2048) : "";
    if (!label || !/^https:\/\//i.test(url)) return [];
    try { new URL(url); return [{ label, url }]; }
    catch { return []; }
  }).slice(0, 8);
}

export function parseReleasePresentation(value: string | null | undefined): AbccReleasePresentation {
  const metadata = parseReleaseMetadata(value);
  return {
    background: typeof metadata.background === "string" ? metadata.background : undefined,
    foreground: typeof metadata.foreground === "string" ? metadata.foreground : undefined,
    accent: typeof metadata.accent === "string" ? metadata.accent : undefined,
    fontFamily: typeof metadata.fontFamily === "string" ? metadata.fontFamily : undefined,
    glowIntensity: typeof metadata.glowIntensity === "number" ? metadata.glowIntensity : undefined,
    geometryPattern: typeof metadata.geometryPattern === "string" ? metadata.geometryPattern : undefined,
    geometryAssetUrl: typeof metadata.geometryAssetUrl === "string" ? metadata.geometryAssetUrl : undefined,
    layoutTemplate: typeof metadata.layoutTemplate === "string" ? metadata.layoutTemplate : undefined,
    artworkPositionX: typeof metadata.artworkPositionX === "number" ? Math.max(0, Math.min(100, metadata.artworkPositionX)) : undefined,
    artworkPositionY: typeof metadata.artworkPositionY === "number" ? Math.max(0, Math.min(100, metadata.artworkPositionY)) : undefined,
    textAlignment: metadata.textAlignment === "center" || metadata.textAlignment === "right" || metadata.textAlignment === "left" ? metadata.textAlignment : undefined,
    textOffsetX: typeof metadata.textOffsetX === "number" ? Math.max(-30, Math.min(30, metadata.textOffsetX)) : undefined,
    textOffsetY: typeof metadata.textOffsetY === "number" ? Math.max(-30, Math.min(30, metadata.textOffsetY)) : undefined,
  };
}
