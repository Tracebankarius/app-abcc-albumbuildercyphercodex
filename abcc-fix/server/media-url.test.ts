import { describe, expect, it } from "vitest";
import { safeMediaUrl } from "../shared/releaseManifest";

describe("safeMediaUrl", () => {
  it("allows https and ABCC storage only", () => {
    expect(safeMediaUrl("https://cdn.example/a.mp3")).toBe("https://cdn.example/a.mp3");
    expect(safeMediaUrl("/manus-storage/u1/a.mp3")).toBe("/manus-storage/u1/a.mp3");
    for (const bad of ["http://x.test/a.mp3", "javascript:alert(1)", "data:text/html,hi", "//evil.test/a", "/manus-storage/../etc", "ftp://x"]) expect(safeMediaUrl(bad)).toBeNull();
  });
});
