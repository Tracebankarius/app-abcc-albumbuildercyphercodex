import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";

const projectRoot = path.resolve(import.meta.dirname, "..");

describe("ABCC public release viewer", () => {
  it("keeps share and builder actions available in the public listener experience", async () => {
    const page = await readFile(path.join(projectRoot, "client", "src", "pages", "PublicRelease.tsx"), "utf8");
    expect(page).toContain("trpc.releases.publicBySlug.useQuery");
    expect(page).toContain("Share album");
    expect(page).toContain("Build your own album");
    expect(page).toContain("getWebShareTargets");
    expect(page).toContain("Share to…");
    expect(page).toContain("/manus-storage/abcc-app-icon_cdd80ab4.png");
    expect(page).toContain("navigator.share");
    expect(page).toContain("navigator.clipboard.writeText");
    expect(page).toContain("VERIFY THIS OFFICIAL EDITION");
    expect(page).toContain("It does not prevent copying");
    expect(page).toContain("Creator links");
    expect(page).toContain("/^https:\\/\\//i.test(link.url)");
    expect(page).toContain("<audio");
  });

  it("registers the public release slug route", async () => {
    const app = await readFile(path.join(projectRoot, "client", "src", "App.tsx"), "utf8");
    expect(app).toContain('<Route path={"/r/:slug"} component={PublicRelease} />');
  });
});
