import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { inspectAudioFile } from "../client/src/lib/audioMetadata";
import { buildId3v24, writeAudioTags } from "./audioTagWriter";

function syncsafe(b: Buffer, off: number) { return ((b[off] & 127) << 21) | ((b[off + 1] & 127) << 14) | ((b[off + 2] & 127) << 7) | (b[off + 3] & 127); }

describe("metadata outside the edited fields", () => {
  it("keeps an opaque MP3 private frame and custom TXXX frames even when ffmpeg cannot read them", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "abcc-opaque-"));
    try {
      execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "sine=d=0.5", "-c:a", "libmp3lame", "-id3v2_version", "4", path.join(dir, "t.mp3")]);
      const audio = readFileSync(path.join(dir, "t.mp3"));
      const custom = buildId3v24([{ id: "TIT2", text: "Old title" }, { id: "TXXX", text: "Keep custom", description: "ABCC_CUSTOM" }, { id: "TCOM", text: "Composer One" }]);
      const size = syncsafe(custom, 6);
      const opaqueBytes = Buffer.concat([Buffer.from("example.org\u0000", "latin1"), Buffer.from([0, 255, 1, 128, 8, 3])]);
      const frame = Buffer.concat([Buffer.from("PRIV", "latin1"), Buffer.from([0, 0, 0, opaqueBytes.length]), Buffer.from([0, 0]), opaqueBytes]);
      const joined = Buffer.concat([custom, frame]);
      const newSize = size + frame.length;
      Buffer.from([(newSize >>> 21) & 127, (newSize >>> 14) & 127, (newSize >>> 7) & 127, newSize & 127]).copy(joined, 6);
      const source = Buffer.concat([joined, audio.subarray(10 + syncsafe(audio, 6))]);
      const out = await writeAudioTags({ audio: source, fileName: "t.mp3", tags: { title: "Changed" } });
      expect(out.audio.includes(frame)).toBe(true);
      const imported = await inspectAudioFile(new File([out.audio], out.fileName));
      expect(imported.tags.title).toBe("Changed");
      const file = path.join(dir, "out.mp3"); writeFileSync(file, out.audio);
      const mm = await import("music-metadata");
      const parsed = await mm.parseFile(file);
      expect(parsed.native["ID3v2.4"].find((t) => t.id === "TXXX:ABCC_CUSTOM")?.value).toBe("Keep custom");
      expect(parsed.common.composer).toContain("Composer One");
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});
