import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("ABCC portable build delivery", () => {
  it("splits stable framework, data, UI, icon, and audio metadata dependencies into cacheable chunks", () => {
    const config = readFileSync(resolve(process.cwd(), "vite.config.portable.ts"), "utf8");
    expect(config).toContain("manualChunks");
    expect(config).toContain('return "framework"');
    expect(config).toContain('return "data-client"');
    expect(config).toContain('return "audio-metadata"');
    expect(config).toContain('return "ui-primitives"');
  });
});
