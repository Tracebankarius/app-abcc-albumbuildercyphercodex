import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(process.cwd());

describe("ABCC library dashboard contract", () => {
  it("keeps the authenticated workspace behind an explicit route", () => {
    const app = readFileSync(resolve(root, "client/src/App.tsx"), "utf8");
    expect(app).toContain('path={"/library"} component={Home}');
    expect(app).toContain('path={"/"} component={ABCCLanding}');
  });

  it("offers direct manage, rename, view, and share controls for albums", () => {
    const page = readFileSync(resolve(root, "client/src/pages/Home.tsx"), "utf8");
    expect(page).toContain("Manage");
    expect(page).toContain("Rename");
    expect(page).toContain("Share");
    expect(page).toContain("/manus-storage/abcc-app-icon_cdd80ab4.png");
    expect(page).toContain("releases.listForAlbum.useQuery");
    expect(page).toContain("/studio/${album.id}");
    expect(page).toContain('setLocation("/library")');
  });
});
