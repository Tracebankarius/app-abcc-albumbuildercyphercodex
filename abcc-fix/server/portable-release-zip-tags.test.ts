import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createPortableReleaseZip } from "./portableReleaseZip";
import { inspectAudioFile } from "../client/src/lib/audioMetadata";

const hasFfmpeg = spawnSync("ffmpeg", ["-version"]).status === 0;
const sha = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");

describe.skipIf(!hasFfmpeg)("ABCC portable release ZIP writes tags + cover into each packaged track", () => {
  let dir = "";
  let mp3: Buffer;
  let jpg: Buffer;
  beforeAll(() => {
    dir = mkdtempSync(path.join(tmpdir(), "abcc-zip-tag-"));
    execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "sine=d=1", "-c:a", "libmp3lame", "-b:a", "64k", "-metadata", "title=Wrong Old Title", path.join(dir, "t.mp3")]);
    execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "color=c=gold:s=100x100", "-frames:v", "1", path.join(dir, "c.jpg")]);
    mp3 = readFileSync(path.join(dir, "t.mp3"));
    jpg = readFileSync(path.join(dir, "c.jpg"));
  });
  afterAll(() => { vi.unstubAllGlobals(); if (dir) rmSync(dir, { recursive: true, force: true }); });

  it("tags the packaged copy from the release manifest, embeds the album cover, and lists it in README", async () => {
    vi.stubGlobal("fetch", async (url: URL) => {
      const body = String(url).endsWith(".mp3") ? mp3 : jpg;
      return new Response(new Uint8Array(body), { status: 200, headers: { "content-type": String(url).endsWith(".mp3") ? "audio/mpeg" : "image/jpeg", "content-length": String(body.length) } });
    });
    const archive = await createPortableReleaseZip({
      canonicalUrl: "https://albums.example.test",
      manifestHash: "h",
      manifest: {
        schemaVersion: 1,
        product: "ABCC",
        release: { version: 1, createdAt: "2026-11-16T05:00:00.000Z" },
        artist: { name: "Trace Robbinicus dé Bankarius" },
        album: { title: "Skull Collector", description: null, artworkUrl: "https://albums.example.test/cover.jpg", socialMediaImage: null, socialMediaText: null, metadata: { year: 2026, genre: "Dark Pop" }, presentation: {} },
        tracks: [
          { number: 1, title: "Intro", audioUrl: "https://albums.example.test/one.mp3", filmClipUrl: null, lyrics: null, notes: null, durationSeconds: 1, isSecret: false, metadata: { comment: "For Miss Hanlon" } },
          { number: 2, title: "Skull Collector", audioUrl: "https://albums.example.test/two.mp3", filmClipUrl: null, lyrics: null, notes: null, durationSeconds: 1, isSecret: false, metadata: {} },
        ],
        invitation: { label: "Build your own album", path: "/abcc" },
      },
    });
    expect(archive.taggedAudioCount).toBe(2);
    const zipFile = path.join(dir, "r.zip");
    writeFileSync(zipFile, archive.buffer);
    const names = execFileSync("unzip", ["-Z1", zipFile]).toString().trim().split("\n");
    const audioNames = names.filter((n) => n.startsWith("media/audio")).sort();
    expect(audioNames).toHaveLength(2);
    const readme = execFileSync("unzip", ["-p", zipFile, "README.txt"]).toString();
    expect(readme).toMatch(/Tagged audio \(2\)/);
    const second = execFileSync("unzip", ["-p", zipFile, audioNames[1]], { maxBuffer: 10 * 1024 * 1024 });
    const imported = await inspectAudioFile(new File([second], "two.mp3"));
    expect(imported.tagFormats).toContain("ID3v2.4");
    expect(imported.tags).toEqual({ title: "Skull Collector", artist: "Trace Robbinicus dé Bankarius", album: "Skull Collector", albumArtist: "Trace Robbinicus dé Bankarius", trackNumber: 2, trackTotal: 2, year: 2026, genre: "Dark Pop", comment: null });
    expect(sha(imported.cover!.data)).toBe(sha(jpg));
    const first = execFileSync("unzip", ["-p", zipFile, audioNames[0]], { maxBuffer: 10 * 1024 * 1024 });
    expect((await inspectAudioFile(new File([first], "one.mp3"))).tags.comment).toBe("For Miss Hanlon");
    // the manifest is unchanged: the official record is not rewritten by tagging
    const manifest = JSON.parse(execFileSync("unzip", ["-p", zipFile, "manifest.json"]).toString());
    expect(manifest.tracks[1].title).toBe("Skull Collector");
  });
});
