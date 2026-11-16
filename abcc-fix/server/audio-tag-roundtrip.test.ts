import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { detectAudioContainer, taggedFileName, writeAudioTags, type AbccAudioTags } from "./audioTagWriter";
import { inspectAudioFile } from "../client/src/lib/audioMetadata";

/**
 * Real round trip: ffmpeg makes small sample files, ABCC's writer tags them and embeds a cover,
 * then ffprobe, ExifTool AND ABCC's own import reader must read the same values and the same cover bytes.
 */
const hasFfmpeg = spawnSync("ffmpeg", ["-version"]).status === 0;
const EXIFTOOL = process.env.ABCC_EXIFTOOL ?? "/workspace/bot-stack/tools/Image-ExifTool-13.60/exiftool";
const hasExiftool = spawnSync(EXIFTOOL, ["-ver"]).status === 0;
const sha = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");

let dir = "";
let cover: Buffer;
const samples: Record<string, Buffer> = {};
const SAMPLE_ARGS: Record<string, string[]> = {
  "song.mp3": ["-c:a", "libmp3lame", "-b:a", "64k", "-id3v2_version", "3"],
  "song.flac": ["-c:a", "flac"],
  "song.m4a": ["-c:a", "aac", "-b:a", "64k"],
  "song.ogg": ["-c:a", "libvorbis"],
  "song.wav": ["-c:a", "pcm_s16le"],
  "song.opus": ["-c:a", "libopus", "-b:a", "32k"],
};

/** md5 of the decoded audio samples: proves tagging did not touch the sound. Also fails if the file no longer decodes cleanly. */
function decodedAudioMd5(file: string) {
  const result = spawnSync("ffmpeg", ["-v", "error", "-xerror", "-i", file, "-map", "0:a", "-f", "md5", "-"]);
  expect(result.stderr.toString(), `${file} decode errors`).toBe("");
  expect(result.status).toBe(0);
  return result.stdout.toString().trim();
}

const TAGS: AbccAudioTags = {
  title: "Skull Collector",
  artist: "Trace Robbinicus dé Bankarius",
  album: "Resplendence & Ardour",
  albumArtist: "Tracebankarius",
  trackNumber: 3,
  trackTotal: 10,
  year: 2026,
  genre: "Dark Pop",
  comment: "Dedicated to Dear Miss Hanlon",
};

function ffprobeTags(file: string) {
  const out = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format_tags:stream_tags:stream=codec_type,codec_name:stream_disposition=attached_pic", "-of", "json", file]).toString());
  const tags: Record<string, string> = {};
  for (const source of [out.format?.tags ?? {}, ...(out.streams ?? []).filter((s: { codec_type: string }) => s.codec_type === "audio").map((s: { tags?: Record<string, string> }) => s.tags ?? {})]) {
    for (const [key, value] of Object.entries(source)) tags[key.toLowerCase()] = String(value);
  }
  const pictures = (out.streams ?? []).filter((s: { disposition?: { attached_pic?: number } }) => s.disposition?.attached_pic === 1);
  return { tags, pictureCount: pictures.length };
}

function ffprobeCoverBytes(file: string) {
  const result = spawnSync("ffmpeg", ["-v", "error", "-i", file, "-map", "0:v:0", "-c", "copy", "-f", "image2pipe", "-"], { maxBuffer: 50 * 1024 * 1024 });
  return result.status === 0 ? result.stdout : Buffer.alloc(0);
}

function exiftoolRead(file: string) {
  return JSON.parse(execFileSync(EXIFTOOL, ["-j", "-a", "-G1", "-b", file], { maxBuffer: 50 * 1024 * 1024 }).toString())[0] as Record<string, unknown>;
}

describe.skipIf(!hasFfmpeg)("ABCC audio tag export round trip", () => {
  beforeAll(() => {
    dir = mkdtempSync(path.join(tmpdir(), "abcc-tag-test-"));
    execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "mandelbrot=s=200x200", "-frames:v", "1", "-q:v", "3", path.join(dir, "cover.jpg")]);
    cover = readFileSync(path.join(dir, "cover.jpg"));
    for (const [name, args] of Object.entries(SAMPLE_ARGS)) {
      const file = path.join(dir, name);
      execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "sine=f=440:d=1", ...args, "-metadata", "title=Old Title", "-metadata", "composer=Keep Me Composer", file]);
      samples[name] = readFileSync(file);
    }
  });
  afterAll(() => { if (dir) rmSync(dir, { recursive: true, force: true }); });

  it("detects containers from file bytes", () => {
    expect(detectAudioContainer(samples["song.mp3"])).toBe("mp3");
    expect(detectAudioContainer(samples["song.flac"])).toBe("flac");
    expect(detectAudioContainer(samples["song.m4a"])).toBe("m4a");
    expect(detectAudioContainer(samples["song.ogg"])).toBe("ogg");
    expect(detectAudioContainer(samples["song.wav"])).toBe("wav");
    expect(detectAudioContainer(samples["song.opus"])).toBe("ogg");
    expect(detectAudioContainer(Buffer.from("not audio at all"))).toBeNull();
  });

  it("names the export as a new file and never reuses the source name", () => {
    expect(taggedFileName("My Song.mp3", "mp3")).toBe("My Song (ABCC tagged).mp3");
    expect(taggedFileName("raw.aac", "m4a")).toBe("raw (ABCC tagged).m4a");
    expect(taggedFileName("voice.opus", "ogg")).toBe("voice (ABCC tagged).opus");
  });

  for (const name of Object.keys(SAMPLE_ARGS)) {
    it(`${name}: writes all 8 fields + cover, keeps other tags, leaves the source untouched, and reads back losslessly`, async () => {
      const source = samples[name];
      const sourceHash = sha(source);
      const result = await writeAudioTags({ audio: source, fileName: name, tags: TAGS, cover: { bytes: cover, mime: "image/jpeg" } });
      expect(sha(source)).toBe(sourceHash);
      expect(sha(result.audio)).not.toBe(sourceHash);
      expect(result.fileName).toBe(taggedFileName(name, result.format));

      const outFile = path.join(dir, `out-${result.fileName}`);
      writeFileSync(outFile, result.audio);

      // 0. the sound itself is bit-identical and the file decodes without errors
      expect(decodedAudioMd5(outFile)).toBe(decodedAudioMd5(path.join(dir, name)));

      // 1. ffprobe (independent reader)
      const probed = ffprobeTags(outFile);
      expect(probed.tags.title).toBe(TAGS.title);
      expect(probed.tags.artist).toBe(TAGS.artist);
      expect(probed.tags.album).toBe(TAGS.album);
      expect(probed.tags.genre).toBe(TAGS.genre);
      expect(probed.tags.comment ?? probed.tags.icmt).toBe(TAGS.comment);
      expect(String(probed.tags.date ?? probed.tags.year)).toContain("2026");
      expect(probed.tags.track).toMatch(/^3(\/10)?$/);
      // RIFF INFO has no composer field, so ffmpeg never put one in the WAV source; elsewhere it must survive.
      const sourceProbe = ffprobeTags(path.join(dir, name));
      if (sourceProbe.tags.composer) expect(probed.tags.composer).toBe("Keep Me Composer");
      else expect(name).toBe("song.wav");
      expect(probed.tags.album_artist ?? probed.tags.albumartist).toBe(TAGS.albumArtist);
      expect(probed.pictureCount).toBe(1);
      expect(sha(ffprobeCoverBytes(outFile))).toBe(sha(cover));

      // 2. ExifTool (second independent reader)
      if (hasExiftool) {
        const exif = exiftoolRead(outFile);
        const values = Object.values(exif).map(String);
        for (const expected of [TAGS.title, TAGS.artist, TAGS.album, TAGS.albumArtist, TAGS.genre, TAGS.comment]) {
          expect(values, `${name}: exiftool missing ${expected}`).toContain(expected);
        }
        const pictureKey = Object.keys(exif).find((key) => /:(Picture|CoverArt)$/.test(key));
        expect(pictureKey, `${name}: exiftool found no picture`).toBeDefined();
      }

      // 3. ABCC's own import reader
      const imported = await inspectAudioFile(new File([result.audio], result.fileName));
      expect(imported.titleSource).toBe("tag");
      expect(imported.tags).toEqual({
        title: TAGS.title, artist: TAGS.artist, album: TAGS.album, albumArtist: TAGS.albumArtist,
        trackNumber: 3, trackTotal: 10, year: 2026, genre: TAGS.genre, comment: TAGS.comment,
      });
      expect(imported.cover).not.toBeNull();
      expect(sha(imported.cover!.data)).toBe(sha(cover));
      expect(imported.cover!.mime).toBe("image/jpeg");
    });
  }

  it("MP3 export is ID3v2.4 even when the source was ID3v2.3, and import reports both versions correctly", async () => {
    const before = await inspectAudioFile(new File([samples["song.mp3"]], "song.mp3"));
    expect(before.tagFormats).toContain("ID3v2.3");
    // ffmpeg's zero padding is legal and must not be reported as malformed
    expect(before.warnings).toEqual(["Tags are ID3v2.3 (older). ABCC export rewrites them as ID3v2.4."]);
    const result = await writeAudioTags({ audio: samples["song.mp3"], fileName: "song.mp3", tags: { title: "New" } });
    expect(result.audio.subarray(0, 4).toString("latin1")).toBe("ID3\u0004");
    const after = await inspectAudioFile(new File([result.audio], result.fileName));
    expect(after.tagFormats).toContain("ID3v2.4");
    expect(after.tagFormats).not.toContain("ID3v2.3");
  });

  it("keeps fields that were not given and the existing cover when cover is 'keep'", async () => {
    const first = await writeAudioTags({ audio: samples["song.flac"], fileName: "song.flac", tags: TAGS, cover: { bytes: cover, mime: "image/jpeg" } });
    const second = await writeAudioTags({ audio: first.audio, fileName: "song.flac", tags: { title: "Retitled" }, cover: "keep" });
    const imported = await inspectAudioFile(new File([second.audio], second.fileName));
    expect(imported.tags.title).toBe("Retitled");
    expect(imported.tags.artist).toBe(TAGS.artist);
    expect(imported.tags.comment).toBe(TAGS.comment);
    expect(sha(imported.cover!.data)).toBe(sha(cover));
  });

  it("keeps an existing OGG cover when only text changes", async () => {
    const first = await writeAudioTags({ audio: samples["song.ogg"], fileName: "song.ogg", tags: TAGS, cover: { bytes: cover, mime: "image/jpeg" } });
    const second = await writeAudioTags({ audio: first.audio, fileName: "song.ogg", tags: { genre: "Ambient" } });
    const imported = await inspectAudioFile(new File([second.audio], second.fileName));
    expect(imported.tags.genre).toBe("Ambient");
    expect(imported.tags.title).toBe(TAGS.title);
    expect(sha(imported.cover!.data)).toBe(sha(cover));
  });

  it("removes the cover when asked and clears a field given as empty", async () => {
    const first = await writeAudioTags({ audio: samples["song.m4a"], fileName: "song.m4a", tags: TAGS, cover: { bytes: cover, mime: "image/jpeg" } });
    const second = await writeAudioTags({ audio: first.audio, fileName: "song.m4a", tags: { comment: "" }, cover: "remove" });
    const imported = await inspectAudioFile(new File([second.audio], second.fileName));
    expect(imported.cover).toBeNull();
    expect(imported.tags.comment).toBeNull();
    expect(imported.tags.title).toBe(TAGS.title);
  });

  it("import never invents values: an untagged file shows empty tags, a filename-derived title and no cover", async () => {
    const file = path.join(dir, "bare_track-name.wav");
    execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "sine=f=220:d=0.5", "-fflags", "+bitexact", "-flags:a", "+bitexact", "-map_metadata", "-1", file]);
    const imported = await inspectAudioFile(new File([readFileSync(file)], "bare_track-name.wav"));
    expect(imported.titleSource).toBe("filename");
    expect(imported.title).toBe("bare track name");
    expect(imported.tags).toEqual({ title: null, artist: null, album: null, albumArtist: null, trackNumber: null, trackTotal: null, year: null, genre: null, comment: null });
    expect(imported.cover).toBeNull();
    expect(imported.tagFormats).toEqual([]);
  });

  it("re-wraps raw ADTS .aac into a tagged .m4a and embeds a PNG cover", async () => {
    const aac = path.join(dir, "raw.aac");
    const png = path.join(dir, "cover.png");
    execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "sine=f=330:d=1", "-c:a", "aac", "-b:a", "64k", "-f", "adts", aac]);
    execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "color=c=blue:s=120x120", "-frames:v", "1", png]);
    const pngBytes = readFileSync(png);
    const result = await writeAudioTags({ audio: readFileSync(aac), fileName: "raw.aac", tags: TAGS, cover: { bytes: pngBytes, mime: "image/png" } });
    expect(result.format).toBe("m4a");
    expect(result.fileName).toBe("raw (ABCC tagged).m4a");
    expect(result.notes.join(" ")).toMatch(/re-wrapped/);
    const imported = await inspectAudioFile(new File([result.audio], result.fileName));
    expect(imported.tags.title).toBe(TAGS.title);
    expect(imported.cover!.mime).toBe("image/png");
    expect(sha(imported.cover!.data)).toBe(sha(pngBytes));
  });

  it("flags malformed files: a truncated WAV is reported, a valid one is not", async () => {
    const good = await inspectAudioFile(new File([samples["song.wav"]], "song.wav"));
    expect(good.warnings).toEqual([]);
    const cut = samples["song.wav"].subarray(0, samples["song.wav"].length - 2000);
    const bad = await inspectAudioFile(new File([cut], "cut.wav"));
    expect(bad.warnings.join(" ")).toMatch(/truncated/);
  });

  it("refuses files it cannot identify instead of writing garbage", async () => {
    await expect(writeAudioTags({ audio: Buffer.from("hello"), fileName: "x.mp3", tags: TAGS })).rejects.toThrow(/not a supported audio file/i);
  });
});
