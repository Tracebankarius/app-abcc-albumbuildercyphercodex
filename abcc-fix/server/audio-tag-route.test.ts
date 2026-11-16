import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { handleAudioTagForm } from "./audioTagRoute";
import { inspectAudioFile } from "../client/src/lib/audioMetadata";

const hasFfmpeg = spawnSync("ffmpeg", ["-version"]).status === 0;

describe.skipIf(!hasFfmpeg)("POST /api/audio/tag form handler", () => {
  it("returns a new tagged file with a download name and never echoes the source name", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "abcc-route-"));
    try {
      execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "sine=d=1", "-c:a", "flac", path.join(dir, "a.flac")]);
      const form = new FormData();
      form.set("audio", new File([readFileSync(path.join(dir, "a.flac"))], "My Track.flac"));
      form.set("tags", JSON.stringify({ title: "T", artist: "A", trackNumber: 1, year: 2026 }));
      form.set("coverMode", "keep");
      const result = await handleAudioTagForm(form);
      expect(result.status).toBe(200);
      expect(result.fileName).toBe("My Track (ABCC tagged).flac");
      expect(result.mime).toBe("audio/flac");
      const imported = await inspectAudioFile(new File([result.body!], result.fileName!));
      expect(imported.tags.title).toBe("T");
      expect(imported.tags.year).toBe(2026);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  it("rejects bad input with a plain message", async () => {
    const missing = await handleAudioTagForm(new FormData());
    expect(missing.status).toBe(400);
    const form = new FormData();
    form.set("audio", new File([Buffer.from("nope")], "x.mp3"));
    form.set("tags", JSON.stringify({ year: "soon" }));
    expect((await handleAudioTagForm(form)).status).toBe(400);
    const replaceWithoutCover = new FormData();
    replaceWithoutCover.set("audio", new File([Buffer.from("nope")], "x.mp3"));
    replaceWithoutCover.set("tags", "{}");
    replaceWithoutCover.set("coverMode", "replace");
    expect((await handleAudioTagForm(replaceWithoutCover)).error).toMatch(/cover/i);
  });
});
