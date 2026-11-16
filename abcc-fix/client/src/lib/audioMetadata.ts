import { parseBlob, type IAudioMetadata } from "music-metadata";

/** The 8 ABCC tag fields as they are actually stored in the file. null = the file has no such tag. */
export type AudioTagFields = {
  title: string | null;
  artist: string | null;
  album: string | null;
  albumArtist: string | null;
  trackNumber: number | null;
  trackTotal: number | null;
  year: number | null;
  genre: string | null;
  comment: string | null;
};

export type EmbeddedCover = { mime: string; data: Uint8Array; type: string | null; description: string | null };

export type ImportedAudioMetadata = {
  /** Display title: the tag value, or a filename-derived fallback (see titleSource). */
  title: string;
  /** "tag" when the title came from the file's tags, "filename" when the file has no title tag. */
  titleSource: "tag" | "filename";
  tags: AudioTagFields;
  /** Tag formats found in the file, e.g. "ID3v2.4", "ID3v1", "Vorbis comments", "iTunes/MP4 atoms", "RIFF INFO". */
  tagFormats: string[];
  cover: EmbeddedCover | null;
  pictureCount: number;
  /** Malformed or odd things noticed while reading. Empty when nothing looks wrong. */
  warnings: string[];
  artist: string;
  album: string;
  genre: string[];
  year: number | null;
  durationSeconds: number | null;
  bitrate: number | null;
  codec: string;
  container: string;
  metadata: Record<string, unknown>;
};

export const EMPTY_TAGS: AudioTagFields = { title: null, artist: null, album: null, albumArtist: null, trackNumber: null, trackTotal: null, year: null, genre: null, comment: null };

const TAG_FORMAT_LABELS: Record<string, string> = {
  "ID3v2.2": "ID3v2.2",
  "ID3v2.3": "ID3v2.3",
  "ID3v2.4": "ID3v2.4",
  ID3v1: "ID3v1",
  vorbis: "Vorbis comments",
  iTunes: "iTunes/MP4 atoms",
  "quicktime": "QuickTime atoms",
  exif: "RIFF INFO",
  APEv2: "APEv2",
  asf: "ASF/WMA",
  AIFF: "AIFF",
  matroska: "Matroska",
};

function filenameTitle(fileName: string) {
  return fileName.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
}

const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);

function commentText(parsed: IAudioMetadata) {
  const comments = (parsed.common.comment ?? []) as Array<string | { text?: string }>;
  for (const entry of comments) {
    const value = text(typeof entry === "string" ? entry : entry?.text);
    if (value) return value;
  }
  return null;
}

/** Pure summary of a parsed file so it can be tested and reused. */
export function summarizeParsedAudio(parsed: IAudioMetadata, fileName: string): Omit<ImportedAudioMetadata, "metadata"> & { metadata: Record<string, unknown> } {
  const common = parsed.common;
  const tags: AudioTagFields = {
    title: text(common.title),
    artist: text(common.artist),
    album: text(common.album),
    albumArtist: text(common.albumartist),
    trackNumber: common.track?.no ?? null,
    trackTotal: common.track?.of ?? null,
    year: common.year ?? null,
    genre: common.genre?.length ? common.genre.map((g) => g.trim()).filter(Boolean).join("; ") || null : null,
    comment: commentText(parsed),
  };
  const tagFormats = Object.keys(parsed.native ?? {})
    .filter((key) => (parsed.native[key] ?? []).length > 0)
    .map((key) => TAG_FORMAT_LABELS[key] ?? key);

  const pictures = common.picture ?? [];
  const front = pictures.find((p) => /front/i.test(p.type ?? "")) ?? pictures[0];
  const cover: EmbeddedCover | null = front?.data?.length
    ? { mime: front.format?.includes("/") ? front.format : `image/${front.format || "jpeg"}`, data: new Uint8Array(front.data), type: front.type ?? null, description: front.description ?? null }
    : null;

  const warnings: string[] = [];
  for (const warning of parsed.quality?.warnings ?? []) {
    // music-metadata 11.15 raises this for every valid WAV (it compares the chunk size after already subtracting it).
    // ABCC checks the RIFF chunk layout itself in checkRiffLayout instead.
    if (warning.message === "Data chunk size exceeds file size") continue;
    // Zero-byte ID3 padding (written by ffmpeg and many taggers) is read as an empty frame ID: that is legal padding, not damage.
    if (/^Invalid ID3v2\.\d frame-header-ID:[\s\u0000]*$/.test(warning.message) || /^id3v2\.\d header has empty tag type=[\s\u0000]*$/.test(warning.message)) continue;
    warnings.push(`Reader warning: ${warning.message}`);
  }
  if (tagFormats.includes("ID3v2.3")) warnings.push("Tags are ID3v2.3 (older). ABCC export rewrites them as ID3v2.4.");
  if (tagFormats.includes("ID3v2.2")) warnings.push("Tags are ID3v2.2 (very old, poorly supported). ABCC export rewrites them as ID3v2.4.");
  if (tagFormats.includes("ID3v1") && tagFormats.some((f) => f.startsWith("ID3v2"))) {
    const v1 = parsed.native.ID3v1?.find((t) => t.id === "title")?.value;
    if (typeof v1 === "string" && tags.title && !tags.title.startsWith(v1.trim())) warnings.push("ID3v1 and ID3v2 titles disagree.");
  }
  if (tags.trackNumber && tags.trackTotal && tags.trackNumber > tags.trackTotal) warnings.push(`Track number ${tags.trackNumber} is higher than the track total ${tags.trackTotal}.`);
  if (tags.year !== null && (tags.year < 1860 || tags.year > new Date().getFullYear() + 1)) warnings.push(`Year ${tags.year} looks wrong.`);
  if (pictures.length > 1) warnings.push(`${pictures.length} embedded pictures found; ABCC shows and keeps the front cover only.`);
  if (front && !/front/i.test(front.type ?? "")) warnings.push(`Embedded picture is marked "${front.type ?? "unknown"}", not "Cover (front)".`);
  if (front && !front.data?.length) warnings.push("An embedded picture entry is empty.");
  for (const [field, value] of Object.entries(tags)) {
    if (typeof value === "string" && /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffd]/.test(value)) warnings.push(`The ${field} tag contains control or replacement characters (likely a wrong text encoding).`);
  }

  const duration = Number.isFinite(parsed.format.duration) ? Math.round(parsed.format.duration as number) : null;
  const titleSource = tags.title ? "tag" : "filename";
  const metadata = {
    source: "imported-local-file",
    originalFilename: fileName,
    titleSource,
    tagFormats,
    artist: tags.artist ?? "",
    album: tags.album ?? "",
    albumArtist: tags.albumArtist ?? "",
    genre: common.genre ?? [],
    year: tags.year,
    track: tags.trackNumber,
    trackTotal: tags.trackTotal,
    comment: tags.comment ?? "",
    disk: common.disk?.no ?? null,
    bpm: common.bpm ?? null,
    key: common.key ?? "",
    composer: common.composer ?? [],
    copyright: common.copyright ?? "",
    hasEmbeddedCover: Boolean(cover),
    codec: parsed.format.codec ?? "",
    container: parsed.format.container ?? "",
    bitrate: parsed.format.bitrate ?? null,
    sampleRate: parsed.format.sampleRate ?? null,
    channels: parsed.format.numberOfChannels ?? null,
  };
  return {
    title: tags.title ?? filenameTitle(fileName),
    titleSource,
    tags,
    tagFormats,
    cover,
    pictureCount: pictures.length,
    warnings,
    artist: tags.artist ?? "",
    album: tags.album ?? "",
    genre: common.genre ?? [],
    year: tags.year,
    durationSeconds: duration,
    bitrate: parsed.format.bitrate ?? null,
    codec: parsed.format.codec ?? "",
    container: parsed.format.container ?? "",
    metadata,
  };
}

/** Walks RIFF/WAVE chunk headers and reports a truncated or inconsistent file. Returns [] for non-RIFF files. */
export async function checkRiffLayout(file: Blob): Promise<string[]> {
  const head = new DataView(await file.slice(0, 12).arrayBuffer());
  if (head.byteLength < 12 || head.getUint32(0, false) !== 0x52494646 || head.getUint32(8, false) !== 0x57415645) return [];
  const problems: string[] = [];
  const riffSize = head.getUint32(4, true);
  if (riffSize + 8 > file.size) problems.push(`WAV header says ${riffSize + 8} bytes but the file is ${file.size} bytes (truncated download or copy?).`);
  let offset = 12;
  for (let guard = 0; offset + 8 <= file.size && guard < 10_000; guard++) {
    const view = new DataView(await file.slice(offset, offset + 8).arrayBuffer());
    const id = String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3));
    const size = view.getUint32(4, true);
    if (offset + 8 + size > file.size) { problems.push(`WAV "${id.trim()}" chunk runs past the end of the file (truncated).`); break; }
    offset += 8 + size + (size % 2);
  }
  return problems;
}

/** Reads tags and embedded cover art locally in the browser. The original file is not uploaded by this function. */
export async function inspectAudioFile(file: File): Promise<ImportedAudioMetadata> {
  const parsed = await parseBlob(file, { duration: true, skipCovers: false });
  const summary = summarizeParsedAudio(parsed, file.name);
  summary.warnings.push(...(await checkRiffLayout(file)));
  return { ...summary, metadata: { ...summary.metadata, mimeType: file.type || null } };
}
