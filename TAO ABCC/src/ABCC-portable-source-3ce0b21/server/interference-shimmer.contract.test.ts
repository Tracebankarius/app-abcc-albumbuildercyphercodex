import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("ABCC private presentation interference", () => {
  it("adds optional reduced-motion-safe visual feedback without claiming security or blocking browser interaction", () => {
    const root = resolve(process.cwd());
    const hosted = readFileSync(resolve(root, "client/src/pages/PublicRelease.tsx"), "utf8");
    const css = readFileSync(resolve(root, "client/src/index.css"), "utf8");
    const standalone = readFileSync(resolve(root, "server/standaloneExport.ts"), "utf8");
    expect(hosted).toContain("signalInterference");
    expect(hosted).toContain("prefers-reduced-motion: reduce");
    expect(css).toContain("prefers-reduced-motion: no-preference");
    expect(standalone).toContain("interference-active");
    expect(standalone).toContain("prefers-reduced-motion:no-preference");
    expect(hosted).not.toContain("preventDefault");
    expect(standalone).not.toContain("preventDefault");
  });
});
