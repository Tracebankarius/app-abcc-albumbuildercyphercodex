import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("ABCC browser-managed installation", () => {
  it("uses the web manifest and browser install prompt without claiming a native desktop package", () => {
    const root = resolve(process.cwd());
    const landing = readFileSync(resolve(root, "client/src/pages/ABCCLanding.tsx"), "utf8");
    const manifest = readFileSync(resolve(root, "client/public/manifest.webmanifest"), "utf8");
    expect(landing).toContain("beforeinstallprompt");
    expect(landing).toContain("Install ABCC");
    expect(landing).toContain("final HTTPS domain");
    expect(manifest).toContain('"display": "standalone"');
    expect(manifest).toContain('"sizes": "192x192"');
    expect(manifest).toContain('"sizes": "512x512"');
    expect(manifest).toContain("/manus-storage/abcc-app-icon-192_f8e8c59b.png");
    expect(manifest).toContain("/manus-storage/abcc-app-icon-512_62962c3d.png");
  });
});
