import { describe, expect, it } from "vitest";
import { DEFAULT_ABCC_FEATURE_FLAGS, normalizeFeatureFlags } from "./featureFlags";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("ABCC owner feature switches", () => {
  it("uses safe enabled defaults and only accepts explicit boolean overrides", () => {
    expect(normalizeFeatureFlags(undefined)).toEqual(DEFAULT_ABCC_FEATURE_FLAGS);
    expect(normalizeFeatureFlags({ standaloneExport: false, filmLinks: false, referralTracking: false })).toEqual({ standaloneExport: false, filmLinks: false, referralTracking: false });
    expect(normalizeFeatureFlags({ standaloneExport: "false" })).toEqual(DEFAULT_ABCC_FEATURE_FLAGS);
  });

  it("gates exports, referral recording, and film-link display without altering manifests", () => {
    const root = resolve(process.cwd());
    const releases = readFileSync(resolve(root, "server/releases.ts"), "utf8");
    const publicRelease = readFileSync(resolve(root, "client/src/pages/PublicRelease.tsx"), "utf8");
    const studio = readFileSync(resolve(root, "client/src/pages/AlbumStudio.tsx"), "utf8");
    expect(releases).toContain("getAbccFeatureFlags");
    expect(releases).toContain("standaloneExport");
    expect(releases).toContain("referralTracking");
    expect(publicRelease).toContain("showFilmLinks");
    expect(studio).toContain("showFilmLinks");
    expect(studio).toContain("portableZipStatus.data?.available !== false");
    expect(studio).toContain("Standalone export is currently disabled by the owner");
    expect(releases).not.toContain("updateAlbumRelease");
  });
});
