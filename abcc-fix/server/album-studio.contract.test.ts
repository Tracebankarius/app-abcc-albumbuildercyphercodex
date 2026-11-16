import { describe, expect, it } from "vitest";
import { createStandaloneReleaseHtml } from "./standaloneExport";
import type { AbccReleaseManifest } from "../shared/releaseManifest";
import { getHostedReleaseVisual } from "../client/src/lib/releasePresentation";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const manifest: AbccReleaseManifest = {
  schemaVersion: 1,
  product: "ABCC",
  release: { version: 1, createdAt: "2026-08-22T00:00:00.000Z" },
  artist: { name: "Test Artist" },
  album: {
    title: "Test Release",
    description: "A portable ABCC edition.",
    artworkUrl: null,
    socialMediaImage: null,
    socialMediaText: null,
    metadata: { genre: "electronic" },
    presentation: { accent: "#d4af37", geometryAssetUrl: "/manus-storage/sacred_geometry_flower_of_life_7dae3c71.png" },
  },
  tracks: [
    { number: 1, title: "Visible track", audioUrl: "https://example.com/visible.mp3", filmClipUrl: null, lyrics: null, notes: null, durationSeconds: null, isSecret: false, metadata: {} },
    { number: 2, title: "Bonus track", audioUrl: "https://example.com/bonus.mp3", filmClipUrl: null, lyrics: null, notes: null, durationSeconds: null, isSecret: true, metadata: {} },
  ],
  invitation: { label: "Build your own album", path: "/abcc" },
};

describe("ABCC album studio and portable release contract", () => {
  it("renders a standalone listener page with a persistent share action and hidden bonus material", () => {
    const html = createStandaloneReleaseHtml({ manifest, manifestHash: "abc123", canonicalUrl: "https://abcc.example/r/test" });
    expect(html).toContain("Share album");
    expect(html).toContain("More ways to share");
    for (const target of ["Facebook", "X", "WhatsApp", "Reddit", "LinkedIn", "Pinterest", "Email"]) expect(html).toContain(target);
    expect(html).toContain("Build your own album");
    expect(html).toContain("Visible track");
    expect(html).toContain("Reveal 1 sealed bonus track");
    expect(html).toContain("Manifest SHA-256: abc123");
    expect(html).toContain("Verify this official edition");
    expect(html).toContain("It does not prevent copying");
    expect(html).toContain("Built with Album Builder Cypher Codex (ABCC)");
    expect(html).toContain("ABCC / ALBUM BUILDER CYPHER CODEX");
    expect(html).toContain("/manus-storage/sacred_geometry_flower_of_life_7dae3c71.png");
  });

  it("keeps the studio owner-only and manifest-driven in the active code", () => {
    const root = resolve(process.cwd());
    const studio = readFileSync(resolve(root, "client/src/pages/AlbumStudio.tsx"), "utf8");
    const router = readFileSync(resolve(root, "server/routers.ts"), "utf8");
    const releases = readFileSync(resolve(root, "server/releases.ts"), "utf8");
    expect(studio).toContain("Publish edition");
    expect(studio).toContain("HTML");
    expect(studio).toContain("downloadPortableZip");
    expect(studio).toContain("ZIP");
    expect(studio).toContain("fontChoices");
    expect(studio).toContain("Background");
    expect(studio).toContain("Writing");
    expect(studio).toContain("Accent");
    expect(studio).toContain("Release layout template");
    expect(studio).toContain("ABCC_LAYOUT_TEMPLATES");
    expect(studio).toContain("Artwork focal point");
    expect(studio).toContain("artworkPositionX");
    expect(studio).toContain("Release writing placement");
    expect(studio).toContain("textAlignment");
    expect(studio).toContain("Drag writing placement");
    expect(studio).toContain("updateTextOffsetFromPointer");
    expect(studio).toContain("Creator links");
    expect(studio).toContain("updateSocialLinks");
    expect(router).toContain("updateDraft");
    expect(router).toContain("updateTrack");
    expect(releases).toContain("ABCC_RELEASE_MANIFEST_VERSION");
    expect(releases).toContain("createStandaloneReleaseHtml");
    const hostedRelease = readFileSync(resolve(root, "client/src/pages/PublicRelease.tsx"), "utf8");
    expect(hostedRelease).toContain("getHostedReleaseVisual");
  });

  it("maps the exact selected geometry asset into the hosted listener presentation", () => {
    const assetUrl = "/manus-storage/sacred_geometry_flower_of_life_7dae3c71.png";
    const visual = getHostedReleaseVisual({ geometryAssetUrl: assetUrl, glowIntensity: 45 });
    expect(visual.heroStyle?.backgroundImage).toContain(assetUrl);
    expect(visual.headingStyle.textShadow).toContain("rgba(80,225,255,.35)");
  });

  it("preserves named layout templates across hosted and standalone official editions", () => {
    const codexVisual = getHostedReleaseVisual({ layoutTemplate: "codex" });
    expect(codexVisual.layoutTemplate).toBe("codex");
    expect(codexVisual.sectionClass).toContain("md:grid-cols-1");
    const gallery = createStandaloneReleaseHtml({ manifest: { ...manifest, album: { ...manifest.album, presentation: { ...manifest.album.presentation, layoutTemplate: "gallery" } } }, manifestHash: "abc123" });
    expect(gallery).toContain('class="template-gallery"');
    expect(gallery).toContain("body.template-gallery .hero");
  });

  it("keeps selected artwork focal positioning in hosted and standalone editions", () => {
    const positioned = getHostedReleaseVisual({ artworkPositionX: 18, artworkPositionY: 72 });
    expect(positioned.artworkStyle.objectPosition).toBe("18% 72%");
    const exported = createStandaloneReleaseHtml({ manifest: { ...manifest, album: { ...manifest.album, presentation: { ...manifest.album.presentation, artworkPositionX: 18, artworkPositionY: 72 } } }, manifestHash: "abc123" });
    expect(exported).toContain("--cover-position: 18% 72%");
    expect(exported).toContain("object-position:var(--cover-position)");
  });

  it("preserves supported title and description alignment in hosted and standalone editions", () => {
    const centered = getHostedReleaseVisual({ textAlignment: "center" });
    expect(centered.textAlignmentClass).toBe("text-center");
    const exported = createStandaloneReleaseHtml({ manifest: { ...manifest, album: { ...manifest.album, presentation: { ...manifest.album.presentation, textAlignment: "right" } } }, manifestHash: "abc123" });
    expect(exported).toContain("--text-align: right");
    expect(exported).toContain("text-align:var(--text-align)");
  });

  it("preserves bounded drag writing offsets in hosted and standalone editions", () => {
    const hosted = getHostedReleaseVisual({ textOffsetX: 18, textOffsetY: -12 });
    expect(hosted.textStyle.transform).toBe("translate(18%, -12%)");
    const exported = createStandaloneReleaseHtml({ manifest: { ...manifest, album: { ...manifest.album, presentation: { ...manifest.album.presentation, textOffsetX: 18, textOffsetY: -12 } } }, manifestHash: "abc123" });
    expect(exported).toContain("--text-offset-x: 18%");
    expect(exported).toContain("--text-offset-y: -12%");
    expect(exported).toContain("transform:translate(var(--text-offset-x),var(--text-offset-y))");
  });

  it("renders valid creator links in portable editions while excluding unsafe links", () => {
    const html = createStandaloneReleaseHtml({ manifest: { ...manifest, artist: { ...manifest.artist, links: [{ label: "Bandcamp", url: "https://artist.example" }, { label: "Unsafe", url: "javascript:alert(1)" }] } }, manifestHash: "abc123" });
    expect(html).toContain("Bandcamp");
    expect(html).toContain("https://artist.example");
    expect(html).not.toContain('href="javascript:alert(1)"');
  });

  it("allows a published Master or Lifetime manifest to omit attribution while retaining the builder invitation", () => {
    const html = createStandaloneReleaseHtml({ manifest: { ...manifest, attribution: { required: false, label: "Built with Album Builder Cypher Codex (ABCC)" } }, manifestHash: "abc123" });
    expect(html).not.toContain('<p class="attribution">Built with Album Builder Cypher Codex (ABCC)</p>');
    expect(html).toContain("Build your own album");
  });
});
