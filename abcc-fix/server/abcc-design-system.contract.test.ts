import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(process.cwd());
const read = (relativePath: string) => readFileSync(resolve(root, relativePath), "utf8");

describe("ABCC visual system", () => {
  it("keeps the archival black, gold, and luminous-cyan system across dashboard, Studio, hosted listener, and standalone listener", () => {
    const surfaces = [
      read("client/src/pages/Home.tsx"),
      read("client/src/pages/AlbumStudio.tsx"),
      read("client/src/pages/PublicRelease.tsx"),
      read("server/standaloneExport.ts"),
    ];
    for (const surface of surfaces) {
      expect(surface).toContain("#050807");
      expect(surface).toContain("#d4af37");
    }
    expect(surfaces[0]).toContain("cyan");
    expect(surfaces[1]).toContain("cyan");
    expect(surfaces[2]).toContain("cyan");
    expect(surfaces[3]).toContain("--cyan");
  });
});
