import { describe, expect, it } from "vitest";
import { createReleaseSocialPreview, isSocialCrawler } from "./releaseSocialPreview";
import type { AbccReleaseManifest } from "../shared/releaseManifest";

const manifest: AbccReleaseManifest = {
  schemaVersion: 1,
  product: "ABCC",
  release: { version: 1, createdAt: "2030-01-01T00:00:00.000Z" },
  artist: { name: "Creator & Co" },
  album: { title: "Light < Cypher", description: "A released edition.", artworkUrl: "/cover.jpg", socialMediaImage: null, socialMediaText: null, metadata: {}, presentation: {} },
  tracks: [],
  invitation: { label: "Build your own album", path: "/abcc" },
};

describe("ABCC release social previews", () => {
  it("serves Open Graph and X metadata only to social crawlers", () => {
    expect(isSocialCrawler("facebookexternalhit/1.1")).toBe(true);
    expect(isSocialCrawler("Twitterbot/1.0")).toBe(true);
    expect(isSocialCrawler("Mozilla/5.0")).toBe(false);
  });

  it("escapes creator content and emits absolute per-release preview URLs", () => {
    const html = createReleaseSocialPreview({ slug: "light-cypher-v1", manifest, canonicalOrigin: "https://abcc.example" });
    expect(html).toContain('property="og:title"');
    expect(html).toContain("Creator &amp; Co — Light &lt; Cypher");
    expect(html).toContain('content="https://abcc.example/r/light-cypher-v1"');
    expect(html).toContain('content="https://abcc.example/cover.jpg"');
  });
});
