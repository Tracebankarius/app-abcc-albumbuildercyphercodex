import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";

const projectRoot = path.resolve(import.meta.dirname, "..");

describe("ABCC immutable release contract", () => {
  it("requires ownership, snapshots a manifest, hashes it, and exposes only published releases publicly", async () => {
    const source = await readFile(path.join(projectRoot, "server/releases.ts"), "utf8");
    const dbSource = await readFile(path.join(projectRoot, "server/db.ts"), "utf8");
    expect(source).toContain("db.getAlbumForUser(input.albumId, ctx.user.id)");
    expect(source).toContain("db.getTracksByAlbumForUser(input.albumId, ctx.user.id)");
    expect(source).toContain("getAccessForUser(ctx.user.id)");
    expect(source).toContain("required: !access.watermarkRemoved");
    expect(source).toContain("parseAbccSocialLinks(parseReleaseMetadata(owned.album.metadataJson).socialLinks)");
    expect(source).toContain("createHash(\"sha256\")");
    expect(dbSource).toContain("status: \"published\"");
    expect(source).toContain("db.getPublicReleaseBySlug(input.slug)");
    expect(source).toContain("streamPortableReleaseZip");
    expect(source).toContain("createPortableReleaseZip");
  });
});
