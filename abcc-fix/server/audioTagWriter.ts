import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fixFlacComment, fixId3Comment, fixOggComment } from "./vorbisCommentFix";

/**
 * ABCC audio tag writer.
 * Writes the 8 ABCC fields (title, artist, album, album artist, track no/total, year, genre, comment)
 * into a NEW copy of an audio file and embeds cover art. The source buffer is never modified.
 * Uses the system ffmpeg/ffprobe (set ABCC_FFMPEG_PATH / ABCC_FFPROBE_PATH to override).
 *
 *  - MP3  -> ID3v2.4 frames + APIC (front cover)
 *  - FLAC -> Vorbis comments + PICTURE block
 *  - M4A  -> iTunes atoms + covr (raw ADTS .aac is re-wrapped losslessly into .m4a)
 *  - OGG  -> Vorbis comments + METADATA_BLOCK_PICTURE (Vorbis and Opus streams)
 *  - WAV  -> RIFF LIST/INFO (title/artist/album/year/genre/comment/track) + an "id3 " chunk (all fields + cover)
 *
 * Tag semantics: a field left undefined keeps whatever the file already has; null or "" removes it.
 * Every other existing tag that ffmpeg can read is carried over.
 */

export type AudioContainer = "mp3" | "flac" | "m4a" | "ogg" | "wav" | "aac";
export type OutputContainer = Exclude<AudioContainer, "aac">;

export type AbccAudioTags = {
  title?: string | null;
  artist?: string | null;
  album?: string | null;
  albumArtist?: string | null;
  trackNumber?: number | null;
  trackTotal?: number | null;
  year?: number | null;
  genre?: string | null;
  comment?: string | null;
};

export type CoverImage = { bytes: Buffer; mime: "image/jpeg" | "image/png" };
export type CoverInstruction = CoverImage | "keep" | "remove";

export type TaggedAudio = { audio: Buffer; format: OutputContainer; fileName: string; mime: string; notes: string[] };

const FFMPEG = () => process.env.ABCC_FFMPEG_PATH || "ffmpeg";
const FFPROBE = () => process.env.ABCC_FFPROBE_PATH || "ffprobe";
const MAX_TEXT = 4000;
export const MAX_TAG_AUDIO_BYTES = 100 * 1024 * 1024;
export const MAX_COVER_BYTES = 10 * 1024 * 1024;

export const OUTPUT_MIME: Record<OutputContainer, string> = {
  mp3: "audio/mpeg",
  flac: "audio/flac",
  m4a: "audio/mp4",
  ogg: "audio/ogg",
  wav: "audio/wav",
};

const MUXER: Record<OutputContainer, string> = { mp3: "mp3", flac: "flac", m4a: "ipod", ogg: "ogg", wav: "wav" };

export function detectAudioContainer(bytes: Uint8Array): AudioContainer | null {
  const b = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (b.length < 12) return null;
  const ascii = (start: number, end: number) => b.subarray(start, end).toString("latin1");
  if (ascii(0, 4) === "fLaC") return "flac";
  if (ascii(0, 4) === "OggS") return "ogg";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WAVE") return "wav";
  if (ascii(4, 8) === "ftyp") return "m4a";
  if (ascii(0, 3) === "ID3") {
    // ID3v2 header then the real stream: could be MP3, or (rarely) ADTS AAC / FLAC with a leading tag.
    const size = ((b[6] & 0x7f) << 21) | ((b[7] & 0x7f) << 14) | ((b[8] & 0x7f) << 7) | (b[9] & 0x7f);
    const after = 10 + size + ((b[5] & 0x10) ? 10 : 0);
    if (after + 4 <= b.length) {
      if (b.subarray(after, after + 4).toString("latin1") === "fLaC") return "flac";
      if (b[after] === 0xff && (b[after + 1] & 0xf6) === 0xf0) return "aac";
    }
    return "mp3";
  }
  if (b[0] === 0xff && (b[1] & 0xf6) === 0xf0) return "aac"; // ADTS sync, layer 0
  if (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) return "mp3"; // MPEG audio frame sync
  return null;
}

export function taggedFileName(original: string, format: OutputContainer) {
  const base = path.basename(original || "track").replace(/\.[^.]+$/, "").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-").trim() || "track";
  const originalExt = path.extname(original || "").slice(1).toLowerCase();
  const keepExt = format === "ogg" && ["opus", "oga"].includes(originalExt) ? originalExt : format === "m4a" && ["m4b", "mp4"].includes(originalExt) ? originalExt : format;
  return `${base.slice(0, 120)} (ABCC tagged).${keepExt}`;
}

function run(command: string, args: string[], timeoutMs = 120_000) {
  return new Promise<Buffer>((resolve, reject) => {
    execFile(command, args, { encoding: "buffer", maxBuffer: 256 * 1024 * 1024, timeout: timeoutMs }, (error, stdout, stderr) => {
      if (error) {
        const detail = Buffer.from(stderr ?? "").toString("utf8").trim().split("\n").slice(-3).join(" | ");
        return reject(new Error(`${path.basename(command)} failed: ${detail || error.message}`));
      }
      resolve(Buffer.from(stdout));
    });
  });
}

export async function isAudioTaggingAvailable() {
  try {
    await run(FFMPEG(), ["-hide_banner", "-version"], 10_000);
    await run(FFPROBE(), ["-hide_banner", "-version"], 10_000);
    return true;
  } catch {
    return false;
  }
}

type ProbeResult = { formatTags: Record<string, string>; audioTags: Record<string, string>; pictureCodec: string | null };

async function probe(file: string): Promise<ProbeResult> {
  const json = JSON.parse((await run(FFPROBE(), ["-v", "error", "-show_entries", "format_tags:stream=codec_type,codec_name:stream_tags:stream_disposition=attached_pic", "-of", "json", file])).toString("utf8"));
  const streams: Array<{ codec_type?: string; codec_name?: string; tags?: Record<string, string>; disposition?: { attached_pic?: number } }> = json.streams ?? [];
  const audio = streams.find((s) => s.codec_type === "audio");
  if (!audio) throw new Error("This is not a supported audio file (no audio stream found).");
  const picture = streams.find((s) => s.disposition?.attached_pic === 1);
  return { formatTags: json.format?.tags ?? {}, audioTags: audio.tags ?? {}, pictureCodec: picture?.codec_name ?? null };
}

async function extractExistingCover(file: string, codec: string | null): Promise<CoverImage | null> {
  if (!codec) return null;
  const bytes = await run(FFMPEG(), ["-v", "error", "-i", file, "-map", "0:v:0", "-c", "copy", "-f", "image2pipe", "-"]).catch(() => Buffer.alloc(0));
  if (!bytes.length) return null;
  return { bytes, mime: bytes[0] === 0x89 && bytes[1] === 0x50 ? "image/png" : "image/jpeg" };
}

function cleanText(value: string | null | undefined, field: string) {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const text = String(value).replace(/\u0000/g, "").trim();
  if (text.length > MAX_TEXT) throw new Error(`${field} is longer than ${MAX_TEXT} characters.`);
  return text || null;
}

function cleanNumber(value: number | null | undefined, field: string, max: number) {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (!Number.isInteger(value) || value < 0 || value > max) throw new Error(`${field} must be a whole number from 0 to ${max}.`);
  return value || null;
}

/** Lower-cased ffmpeg keys that represent each ABCC field (all are removed before the new value is written). */
const FIELD_KEYS = {
  title: ["title"],
  artist: ["artist"],
  album: ["album"],
  albumArtist: ["album_artist", "albumartist", "album artist", "tpe2"],
  track: ["track", "tracknumber", "tracktotal", "totaltracks", "trck"],
  year: ["date", "year", "tdrc", "tyer", "icrd"],
  genre: ["genre"],
  comment: ["comment", "icmt"],
} as const;

const NON_TAG_KEYS = new Set(["major_brand", "minor_version", "compatible_brands", "metadata_block_picture", "encoder"]);

function parseTrack(value: string | undefined) {
  const match = /^\s*(\d+)\s*(?:\/\s*(\d+))?/.exec(value ?? "");
  return { no: match ? Number(match[1]) || null : null, of: match?.[2] ? Number(match[2]) || null : null };
}

type ResolvedFields = { title: string | null; artist: string | null; album: string | null; albumArtist: string | null; trackNumber: number | null; trackTotal: number | null; year: string | null; genre: string | null; comment: string | null };

function resolveFields(existing: Map<string, string>, tags: AbccAudioTags): ResolvedFields {
  const get = (keys: readonly string[]) => keys.map((key) => existing.get(key)).find((value) => value !== undefined && value !== "") ?? null;
  const t = {
    title: cleanText(tags.title, "Title"),
    artist: cleanText(tags.artist, "Artist"),
    album: cleanText(tags.album, "Album"),
    albumArtist: cleanText(tags.albumArtist, "Album artist"),
    genre: cleanText(tags.genre, "Genre"),
    comment: cleanText(tags.comment, "Comment"),
    trackNumber: cleanNumber(tags.trackNumber, "Track number", 9999),
    trackTotal: cleanNumber(tags.trackTotal, "Track total", 9999),
    year: cleanNumber(tags.year, "Year", 9999),
  };
  const existingTrack = parseTrack(get(["track", "tracknumber", "trck"]) ?? undefined);
  const existingTotal = Number(get(["tracktotal", "totaltracks"])) || existingTrack.of;
  return {
    title: t.title === undefined ? get(FIELD_KEYS.title) : t.title,
    artist: t.artist === undefined ? get(FIELD_KEYS.artist) : t.artist,
    album: t.album === undefined ? get(FIELD_KEYS.album) : t.album,
    albumArtist: t.albumArtist === undefined ? get(FIELD_KEYS.albumArtist) : t.albumArtist,
    genre: t.genre === undefined ? get(FIELD_KEYS.genre) : t.genre,
    comment: t.comment === undefined ? get(FIELD_KEYS.comment) : t.comment,
    trackNumber: t.trackNumber === undefined ? existingTrack.no : t.trackNumber,
    trackTotal: t.trackTotal === undefined ? existingTotal ?? null : t.trackTotal,
    year: t.year === undefined ? get(FIELD_KEYS.year) : t.year === null ? null : String(t.year),
  };
}

/** Keys (in the target container's own naming) for the resolved ABCC fields. */
function fieldEntries(format: OutputContainer, f: ResolvedFields): Array<[string, string]> {
  const vorbis = format === "flac" || format === "ogg";
  const entries: Array<[string, string | null]> = vorbis
    ? [["TITLE", f.title], ["ARTIST", f.artist], ["ALBUM", f.album], ["ALBUMARTIST", f.albumArtist], ["TRACKNUMBER", f.trackNumber ? String(f.trackNumber) : null], ["TRACKTOTAL", f.trackTotal ? String(f.trackTotal) : null], ["DATE", f.year], ["GENRE", f.genre], ["COMMENT", f.comment]]
    : [["title", f.title], ["artist", f.artist], ["album", f.album], ["album_artist", f.albumArtist], ["track", f.trackNumber ? (f.trackTotal ? `${f.trackNumber}/${f.trackTotal}` : String(f.trackNumber)) : null], ["date", f.year], ["genre", f.genre], ["comment", f.comment]];
  return entries.filter((entry): entry is [string, string] => Boolean(entry[1]));
}

function ffmetaEscape(value: string) {
  return value.replace(/[=;#\\\n]/g, (c) => `\\${c}`);
}

function imageSize(bytes: Buffer) {
  if (bytes[0] === 0x89 && bytes.subarray(1, 4).toString("latin1") === "PNG") return { w: bytes.readUInt32BE(16), h: bytes.readUInt32BE(20), depth: 24 };
  let i = 2;
  while (i + 9 < bytes.length) {
    if (bytes[i] !== 0xff) { i++; continue; }
    const marker = bytes[i + 1];
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { h: bytes.readUInt16BE(i + 5), w: bytes.readUInt16BE(i + 7), depth: 24 };
    i += 2 + bytes.readUInt16BE(i + 2);
  }
  return { w: 0, h: 0, depth: 0 };
}

/** FLAC/Vorbis METADATA_BLOCK_PICTURE payload (picture type 3 = front cover). */
export function flacPictureBlock(cover: CoverImage, description = "Cover (front)") {
  const mime = Buffer.from(cover.mime, "latin1");
  const desc = Buffer.from(description, "utf8");
  const size = imageSize(cover.bytes);
  const u32 = (n: number) => { const b = Buffer.alloc(4); b.writeUInt32BE(n >>> 0); return b; };
  return Buffer.concat([u32(3), u32(mime.length), mime, u32(desc.length), desc, u32(size.w), u32(size.h), u32(size.depth), u32(0), u32(cover.bytes.length), cover.bytes]);
}

function syncsafe(n: number) {
  return Buffer.from([(n >>> 21) & 0x7f, (n >>> 14) & 0x7f, (n >>> 7) & 0x7f, n & 0x7f]);
}

/** Minimal ID3v2.4 tag writer (UTF-8 text frames, COMM, APIC). Used for the WAV "id3 " chunk. */
export function buildId3v24(frames: Array<{ id: string; text?: string; comment?: string; cover?: CoverImage; description?: string }>) {
  const body = frames.map((frame) => {
    let data: Buffer;
    if (frame.cover) data = Buffer.concat([Buffer.from([3]), Buffer.from(frame.cover.mime, "latin1"), Buffer.from([0, 3]), Buffer.from("Cover (front)", "utf8"), Buffer.from([0]), frame.cover.bytes]);
    else if (frame.id === "COMM") data = Buffer.concat([Buffer.from([3]), Buffer.from("eng", "latin1"), Buffer.from([0]), Buffer.from(frame.comment ?? "", "utf8")]);
    else if (frame.id === "TXXX") data = Buffer.concat([Buffer.from([3]), Buffer.from(frame.description ?? "", "utf8"), Buffer.from([0]), Buffer.from(frame.text ?? "", "utf8")]);
    else data = Buffer.concat([Buffer.from([3]), Buffer.from(frame.text ?? "", "utf8")]);
    return Buffer.concat([Buffer.from(frame.id, "latin1"), syncsafe(data.length), Buffer.from([0, 0]), data]);
  });
  const content = Buffer.concat(body);
  return Buffer.concat([Buffer.from("ID3", "latin1"), Buffer.from([4, 0, 0]), syncsafe(content.length), content]);
}

const ID3_TEXT_FRAMES: Record<string, string> = { composer: "TCOM", copyright: "TCOP", publisher: "TPUB", disc: "TPOS", lyricist: "TEXT", language: "TLAN", encoded_by: "TENC", bpm: "TBPM", tbpm: "TBPM", isrc: "TSRC" };

/** Replace any id3 chunk in a RIFF/WAVE buffer with the given tag and fix the RIFF size. */
function setWavId3Chunk(wav: Buffer, tag: Buffer) {
  const chunks: Buffer[] = [wav.subarray(0, 12)];
  let offset = 12;
  while (offset + 8 <= wav.length) {
    const id = wav.subarray(offset, offset + 4).toString("latin1");
    const size = wav.readUInt32LE(offset + 4);
    const end = Math.min(wav.length, offset + 8 + size + (size % 2));
    if (id.toLowerCase() !== "id3 ") chunks.push(wav.subarray(offset, end));
    offset = end;
  }
  const header = Buffer.alloc(8);
  header.write("id3 ", 0, "latin1");
  header.writeUInt32LE(tag.length, 4);
  chunks.push(header, tag);
  if (tag.length % 2) chunks.push(Buffer.from([0]));
  const out = Buffer.concat(chunks);
  out.writeUInt32LE(out.length - 8, 4);
  return out;
}

export async function writeAudioTags(input: { audio: Buffer; fileName: string; tags: AbccAudioTags; cover?: CoverInstruction }): Promise<TaggedAudio> {
  const container = detectAudioContainer(input.audio);
  if (!container) throw new Error("This is not a supported audio file. ABCC can tag MP3, FLAC, M4A/AAC, OGG (Vorbis/Opus) and WAV.");
  if (input.audio.length > MAX_TAG_AUDIO_BYTES) throw new Error("Audio file is larger than the 100 MB tagging limit.");
  const coverInstruction: CoverInstruction = input.cover ?? "keep";
  if (typeof coverInstruction === "object") {
    if (coverInstruction.bytes.length > MAX_COVER_BYTES) throw new Error("Cover image is larger than 10 MB.");
    const isPng = coverInstruction.bytes[0] === 0x89 && coverInstruction.bytes.subarray(1, 4).toString("latin1") === "PNG";
    const isJpeg = coverInstruction.bytes[0] === 0xff && coverInstruction.bytes[1] === 0xd8;
    if (!isPng && !isJpeg) throw new Error("Cover art must be a JPEG or PNG image.");
    coverInstruction.mime = isPng ? "image/png" : "image/jpeg";
  }
  const format: OutputContainer = container === "aac" ? "m4a" : container;
  const notes: string[] = [];
  if (container === "aac") notes.push("Raw AAC (ADTS) cannot hold tags or a cover, so the audio was re-wrapped losslessly into an .m4a file.");

  const work = await mkdtemp(path.join(tmpdir(), "abcc-tag-"));
  try {
    const inFile = path.join(work, `source.${container}`);
    const outFile = path.join(work, `tagged.${format}`);
    await writeFile(inFile, input.audio);
    const probed = await probe(inFile);

    const existing = new Map<string, string>();
    const originalKey = new Map<string, string>(); // keep custom keys' own spelling (e.g. TXXX:MyKey)
    for (const [key, value] of [...Object.entries(probed.formatTags), ...Object.entries(probed.audioTags)]) {
      existing.set(key.toLowerCase(), String(value));
      originalKey.set(key.toLowerCase(), key);
    }
    const fields = resolveFields(existing, input.tags);
    const fieldKeySet = new Set<string>(Object.values(FIELD_KEYS).flat());
    const carried: Array<[string, string]> = Array.from(existing.entries())
      .filter(([key]) => !fieldKeySet.has(key) && !NON_TAG_KEYS.has(key))
      .map(([key, value]) => [originalKey.get(key) ?? key, value]);

    let cover: CoverImage | null = null;
    if (typeof coverInstruction === "object") cover = coverInstruction;
    else if (coverInstruction === "keep") cover = await extractExistingCover(inFile, probed.pictureCodec);

    const lines = [";FFMETADATA1"];
    const section = (entries: Array<[string, string]>) => entries.map(([key, value]) => `${ffmetaEscape(key)}=${ffmetaEscape(value)}`);
    const allEntries: Array<[string, string]> = [...carried, ...fieldEntries(format, fields)];
    if (format === "ogg") {
      // Vorbis/Opus comments live on the audio stream, not the container.
      lines.push("[STREAM]", ...section(allEntries));
      if (cover) lines.push(`METADATA_BLOCK_PICTURE=${ffmetaEscape(flacPictureBlock(cover).toString("base64"))}`);
    } else {
      lines.push(...section(allEntries));
    }
    const metaFile = path.join(work, "tags.ffmeta");
    await writeFile(metaFile, `${lines.join("\n")}\n`, "utf8");

    const args = ["-v", "error", "-y", "-i", inFile, "-i", metaFile];
    const embedsAsStream = cover && (format === "mp3" || format === "flac" || format === "m4a");
    if (embedsAsStream && cover) {
      const coverFile = path.join(work, cover.mime === "image/png" ? "cover.png" : "cover.jpg");
      await writeFile(coverFile, cover.bytes);
      args.push("-i", coverFile, "-map", "0:a", "-map", "2:v:0", "-disposition:v:0", "attached_pic", "-metadata:s:v:0", "title=Cover (front)", "-metadata:s:v:0", "comment=Cover (front)");
    } else {
      args.push("-map", "0:a");
    }
    args.push("-c", "copy", "-map_metadata", "1", "-map_chapters", "0");
    if (format === "ogg") args.push("-map_metadata:s:a:0", "1:s:0");
    else args.push("-map_metadata:s:a", "-1");
    if (format === "mp3") args.push("-id3v2_version", "4", "-write_id3v1", existing.size && input.audio.length > 128 && input.audio.subarray(input.audio.length - 128, input.audio.length - 125).toString("latin1") === "TAG" ? "1" : "0");
    args.push("-f", MUXER[format], outFile);
    await run(FFMPEG(), args);

    let audio = await readFile(outFile);
    const fixer = format === "mp3" ? fixId3Comment : format === "flac" ? fixFlacComment : format === "ogg" ? fixOggComment : null;
    if (fixer) {
      const fixed = fixer(audio, fields.comment);
      if (fixed) audio = fixed;
      else if (fields.comment) notes.push("The comment could not be moved into the standard comment field for this file; it is stored where ffmpeg put it.");
    }
    if (format === "wav") {
      const frames: Parameters<typeof buildId3v24>[0] = [];
      const text = (id: string, value: string | null) => { if (value) frames.push({ id, text: value }); };
      text("TIT2", fields.title);
      text("TPE1", fields.artist);
      text("TALB", fields.album);
      text("TPE2", fields.albumArtist);
      if (fields.trackNumber) text("TRCK", fields.trackTotal ? `${fields.trackNumber}/${fields.trackTotal}` : String(fields.trackNumber));
      text("TDRC", fields.year);
      text("TCON", fields.genre);
      if (fields.comment) frames.push({ id: "COMM", comment: fields.comment });
      for (const [key, value] of carried) {
        const lower = key.toLowerCase();
        if (ID3_TEXT_FRAMES[lower]) frames.push({ id: ID3_TEXT_FRAMES[lower], text: value });
        else if (!/^i[a-z]{3}$/i.test(key) && !lower.startsWith("id3v2_priv")) frames.push({ id: "TXXX", description: key, text: value });
      }
      if (cover) frames.push({ id: "APIC", cover });
      if (frames.length) audio = setWavId3Chunk(audio, buildId3v24(frames));
      notes.push("WAV: core fields are in RIFF INFO; album artist, track total and the cover are only in the ID3 chunk, which some older players ignore.");
    }
    return { audio, format, fileName: taggedFileName(input.fileName, format), mime: OUTPUT_MIME[format], notes };
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}
