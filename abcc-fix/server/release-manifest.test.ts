import { describe, expect, it } from "vitest";
import { parseAbccSocialLinks, parseReleasePresentation } from "../shared/releaseManifest";

describe("ABCC immutable release presentation parsing", () => {
  it("accepts bounded text drag offsets and clamps untrusted manifest input", () => {
    const parsed = parseReleasePresentation(JSON.stringify({ textOffsetX: 18, textOffsetY: -12 }));
    expect(parsed.textOffsetX).toBe(18);
    expect(parsed.textOffsetY).toBe(-12);
    const clamped = parseReleasePresentation(JSON.stringify({ textOffsetX: 999, textOffsetY: -999 }));
    expect(clamped.textOffsetX).toBe(30);
    expect(clamped.textOffsetY).toBe(-30);
  });

  it("accepts only bounded HTTPS creator links for immutable public manifests", () => {
    expect(parseAbccSocialLinks([{ label: "Bandcamp", url: "https://artist.example" }, { label: "Unsafe", url: "javascript:alert(1)" }])).toEqual([{ label: "Bandcamp", url: "https://artist.example" }]);
  });
});
