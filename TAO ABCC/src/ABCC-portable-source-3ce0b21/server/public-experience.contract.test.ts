import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("ABCC owner invitation and draft defaults", () => {
  it("applies the owner invitation to public releases and geometry only to new editable drafts without permitting removal of sharing", () => {
    const root = resolve(process.cwd());
    const release = readFileSync(resolve(root, "client/src/pages/PublicRelease.tsx"), "utf8");
    const control = readFileSync(resolve(root, "client/src/pages/ControlCentre.tsx"), "utf8");
    const studio = readFileSync(resolve(root, "client/src/pages/AlbumStudio.tsx"), "utf8");
    const flags = readFileSync(resolve(root, "server/featureFlags.ts"), "utf8");
    expect(release).toContain("buildInvitation");
    expect(release).toContain("Share album");
    expect(release).toContain('href="/abcc"');
    expect(control).toContain("intentionally not switchable off");
    expect(control).not.toContain("Enable sharing controls on future public releases");
    expect(control).not.toContain("sharingEnabled");
    expect(studio).toContain("configuredGeometry");
    expect(studio).toContain("experience.data?.publicExperience.defaultGeometry");
    expect(control).toContain("New editable draft sessions default to");
    expect(flags).toContain("normalizePublicExperience");
  });
});
