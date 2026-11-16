import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("ABCC app icon", () => {
  it("uses one lifecycle-managed monogram design across favicon, installable metadata, and public branding", () => {
    const root = resolve(process.cwd());
    const html = readFileSync(resolve(root, "client/index.html"), "utf8");
    const manifest = readFileSync(resolve(root, "client/public/manifest.webmanifest"), "utf8");
    const landing = readFileSync(resolve(root, "client/src/pages/ABCCLanding.tsx"), "utf8");
    expect(html).toContain("/manus-storage/abcc-app-icon-512_62962c3d.png");
    expect(html).toContain("/manus-storage/abcc-app-icon-192_f8e8c59b.png");
    expect(manifest).toContain("/manus-storage/abcc-app-icon-192_f8e8c59b.png");
    expect(manifest).toContain("/manus-storage/abcc-app-icon-512_62962c3d.png");
    expect(landing).toContain("/manus-storage/abcc-app-icon_cdd80ab4.png");
    expect(html).toContain("apple-touch-icon");
  });
});
