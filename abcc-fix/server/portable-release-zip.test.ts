import { describe, expect, it } from "vitest";
import { createPortableReleaseZip } from "./portableReleaseZip";

describe("ABCC portable release ZIP", () => {
  it("packages the immutable listener and manifest while refusing untrusted remote media", async () => {
    const archive = await createPortableReleaseZip({
      canonicalUrl: "https://albums.example.test",
      manifestHash: "verified-hash",
      manifest: {
        schemaVersion: 1,
        product: "ABCC",
        release: { version: 1, createdAt: "2030-01-01T00:00:00.000Z" },
        artist: { name: "Creator" },
        album: { title: "Release", description: null, artworkUrl: "http://127.0.0.1/private.png", socialMediaImage: null, socialMediaText: null, metadata: {}, presentation: {} },
        tracks: [],
        invitation: { label: "Build your own album", path: "/abcc" },
      },
    });

    expect(archive.buffer.subarray(0, 2).toString()).toBe("PK");
    expect(archive.includedMediaCount).toBe(0);
    expect(archive.omittedMediaCount).toBe(1);
    expect(archive.totalMediaBytes).toBe(0);
  });
});
