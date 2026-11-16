import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { ABCC_UPLOAD_MAX_BYTES, validateAbccMediaUpload } from "./mediaStorage";

const root = resolve(import.meta.dirname, "..");

describe("ABCC owner-only media upload contract", () => {
  it("limits media type and size in the adapter", () => {
    const source = readFileSync(resolve(root, "server/mediaStorage.ts"), "utf8");
    expect(source).toContain("ABCC_UPLOAD_MAX_BYTES");
    expect(source).toContain("allowedMimeTypes");
    expect(source).toContain("20 * 1024 * 1024");
  });

  it("checks album ownership before storing user media", () => {
    const source = readFileSync(resolve(root, "server/routers.ts"), "utf8");
    expect(source).toContain("media: router");
    expect(source).toContain("getAlbumDraftForUser(input.albumId, ctx.user.id)");
    expect(source).toContain("storeAbccMedia({ userId: ctx.user.id, ...input })");
  });

  it("accepts valid audio and artwork while rejecting invalid kind, type, and size combinations", () => {
    expect(() => validateAbccMediaUpload({ kind: "audio", mimeType: "audio/mpeg", bytes: 42 })).not.toThrow();
    expect(() => validateAbccMediaUpload({ kind: "artwork", mimeType: "image/png", bytes: 42 })).not.toThrow();
    expect(() => validateAbccMediaUpload({ kind: "audio", mimeType: "image/png", bytes: 42 })).toThrow("audio MIME");
    expect(() => validateAbccMediaUpload({ kind: "artwork", mimeType: "image/png", bytes: ABCC_UPLOAD_MAX_BYTES + 1 })).toThrow("20 MB");
  });
});
