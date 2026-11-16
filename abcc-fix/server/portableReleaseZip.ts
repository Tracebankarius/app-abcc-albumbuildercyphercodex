import { ZipArchive } from "archiver";
import { PassThrough } from "node:stream";
import path from "node:path";
import type { AbccReleaseManifest } from "../shared/releaseManifest";
import { createStandaloneReleaseHtml } from "./standaloneExport";
import { writeAudioTags, type AbccAudioTags, type CoverInstruction } from "./audioTagWriter";

type ArchiveInstance = ZipArchive;

const MAX_MEDIA_BYTES = 100 * 1024 * 1024;
const MAX_SINGLE_MEDIA_BYTES = 20 * 1024 * 1024;

type PortableMediaEntry = { manifestUrl: string; sourceUrl: string; archivePath: string; kind: "artwork" | "geometry" | "audio"; trackIndex?: number };

const str = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : undefined);
const num = (value: unknown) => {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number.parseInt(value, 10) : NaN;
  return Number.isInteger(n) && n > 0 && n <= 9999 ? n : undefined;
};
const genreOf = (value: unknown) => (Array.isArray(value) ? str(value.filter((g) => typeof g === "string").join("; ")) : str(value));

/** Tag values come only from the release manifest; anything ABCC does not know is left as the file already has it. */
export function releaseTrackTags(manifest: AbccReleaseManifest, trackIndex: number): AbccAudioTags {
  const track = manifest.tracks[trackIndex];
  const album = manifest.album.metadata ?? {};
  const meta = track.metadata ?? {};
  return {
    title: track.title,
    artist: str(meta.artist) ?? manifest.artist.name,
    album: manifest.album.title,
    albumArtist: str(album.albumArtist) ?? manifest.artist.name,
    trackNumber: track.number,
    trackTotal: manifest.tracks.length,
    year: num(album.year) ?? num(meta.year),
    genre: genreOf(meta.genre) ?? genreOf(album.genre),
    comment: str(meta.comment),
  };
}

function safeFileName(value: string, fallback: string) {
  const fromUrl = path.basename(new URL(value, "https://abcc.invalid").pathname).replace(/[^a-zA-Z0-9._-]/g, "-");
  return (fromUrl || fallback).slice(0, 150);
}

function configuredOrigins(canonicalUrl: string) {
  const origins = new Set<string>();
  if (canonicalUrl) origins.add(new URL(canonicalUrl).origin);
  for (const origin of (process.env.ABCC_EXPORT_MEDIA_ORIGINS ?? "").split(",").map((value) => value.trim()).filter(Boolean)) {
    origins.add(new URL(origin).origin);
  }
  return origins;
}

function collectMedia(manifest: AbccReleaseManifest, canonicalUrl: string) {
  const assets: Array<{ url: string | null | undefined; prefix: string; fallback: string; kind: PortableMediaEntry["kind"]; trackIndex?: number }> = [
    { url: manifest.album.artworkUrl, prefix: "media/artwork", fallback: "artwork", kind: "artwork" },
    { url: manifest.album.presentation?.geometryAssetUrl, prefix: "media/geometry", fallback: "geometry", kind: "geometry" },
    ...manifest.tracks.map((track, trackIndex) => ({ url: track.audioUrl, prefix: "media/audio", fallback: `track-${String(track.number).padStart(2, "0")}`, kind: "audio" as const, trackIndex })),
  ];
  const known = new Set<string>();
  return assets.flatMap((asset, index) => {
    if (!asset.url || known.has(asset.url)) return [];
    known.add(asset.url);
    const sourceUrl = new URL(asset.url, canonicalUrl).toString();
    return [{ manifestUrl: asset.url, sourceUrl, kind: asset.kind, trackIndex: asset.trackIndex, archivePath: `${asset.prefix}-${String(index + 1).padStart(2, "0")}-${safeFileName(sourceUrl, asset.fallback)}` }];
  });
}

async function fetchTrustedMedia(entry: PortableMediaEntry, allowedOrigins: Set<string>) {
  const url = new URL(entry.sourceUrl);
  if (url.protocol !== "https:" || !allowedOrigins.has(url.origin)) return undefined;
  const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(15_000) });
  const contentType = response.headers.get("content-type") ?? "";
  const length = Number(response.headers.get("content-length") ?? 0);
  if (!response.ok || (!contentType.startsWith("audio/") && !contentType.startsWith("image/")) || length > MAX_SINGLE_MEDIA_BYTES) return undefined;
  const bytes = Buffer.from(await response.arrayBuffer());
  if (!bytes.length || bytes.length > MAX_SINGLE_MEDIA_BYTES) return undefined;
  return bytes;
}

function archiveToBuffer(build: (archive: ArchiveInstance) => Promise<void>) {
  return new Promise<Buffer>((resolve, reject) => {
    const output = new PassThrough();
    const chunks: Buffer[] = [];
    output.on("data", (chunk: Buffer) => chunks.push(Buffer.from(chunk)));
    output.on("error", reject);
    output.on("end", () => resolve(Buffer.concat(chunks)));
    const archive = new ZipArchive({ zlib: { level: 9 } });
    archive.on("error", reject);
    archive.pipe(output);
    build(archive).then(() => archive.finalize()).catch(reject);
  });
}

export async function createPortableReleaseZip(input: {
  manifest: AbccReleaseManifest;
  manifestHash: string | null;
  canonicalUrl: string;
}) {
  const mediaUrlOverrides: Record<string, string> = {};
  const omittedMedia: string[] = [];
  const media = collectMedia(input.manifest, input.canonicalUrl);
  const allowedOrigins = configuredOrigins(input.canonicalUrl);
  let usedBytes = 0;
  const includedMedia: Array<{ entry: PortableMediaEntry; bytes: Buffer }> = [];

  for (const entry of media) {
    const bytes = await fetchTrustedMedia(entry, allowedOrigins).catch(() => undefined);
    if (!bytes || usedBytes + bytes.length > MAX_MEDIA_BYTES) {
      omittedMedia.push(entry.sourceUrl);
      continue;
    }
    usedBytes += bytes.length;
    includedMedia.push({ entry, bytes });
    mediaUrlOverrides[entry.sourceUrl] = entry.archivePath;
    mediaUrlOverrides[entry.manifestUrl] = entry.archivePath;
  }

  // Write title/artist/album/track/year/genre/comment + the album cover into each packaged audio copy.
  // The stored source media is never changed; only the copy inside this ZIP is tagged.
  const artwork = includedMedia.find((item) => item.entry.kind === "artwork")?.bytes;
  const coverIsImage = artwork && ((artwork[0] === 0xff && artwork[1] === 0xd8) || (artwork[0] === 0x89 && artwork[1] === 0x50));
  const cover: CoverInstruction = coverIsImage ? { bytes: artwork, mime: artwork[0] === 0x89 ? "image/png" : "image/jpeg" } : "keep";
  const taggedAudio: string[] = [];
  const untaggedAudio: string[] = [];
  for (const item of includedMedia) {
    if (item.entry.kind !== "audio" || item.entry.trackIndex === undefined) continue;
    const track = input.manifest.tracks[item.entry.trackIndex];
    try {
      const tagged = await writeAudioTags({ audio: item.bytes, fileName: item.entry.archivePath, tags: releaseTrackTags(input.manifest, item.entry.trackIndex), cover });
      const newPath = item.entry.archivePath.replace(/\.[^./]+$/, "") + tagged.fileName.slice(tagged.fileName.lastIndexOf("."));
      item.bytes = tagged.audio;
      item.entry.archivePath = newPath;
      mediaUrlOverrides[item.entry.sourceUrl] = newPath;
      mediaUrlOverrides[item.entry.manifestUrl] = newPath;
      taggedAudio.push(`${track.number}. ${track.title} -> ${newPath}${tagged.notes.length ? ` (${tagged.notes.join(" ")})` : ""}`);
    } catch (error) {
      untaggedAudio.push(`${track.number}. ${track.title}: ${error instanceof Error ? error.message : "tagging failed"} (original file packaged unchanged)`);
    }
  }

  const html = createStandaloneReleaseHtml({ ...input, mediaUrlOverrides });
  const readme = [
    "ABCC portable release package",
    "Open index.html in a modern browser.",
    "Included media is copied only from trusted HTTPS media origins and is capped at 100 MB per export.",
    "Any omitted assets remain referenced by their original online URL; this package is not DRM and its official edition is verified by manifest.json and the manifest hash shown in the listener.",
    taggedAudio.length ? `Tagged audio (${taggedAudio.length}): title, artist, album, album artist, track number, year, genre, comment${coverIsImage ? " and the album cover" : ""} are written into each file, so they travel with the track.\n${taggedAudio.join("\n")}` : "No packaged audio was tagged.",
    untaggedAudio.length ? `Audio NOT tagged (${untaggedAudio.length}):\n${untaggedAudio.join("\n")}` : "",
    omittedMedia.length ? `Omitted media (${omittedMedia.length}):\n${omittedMedia.join("\n")}` : "All eligible trusted media was packaged.",
  ].filter(Boolean).join("\n\n");

  const buffer = await archiveToBuffer(async (archive) => {
    archive.append(html, { name: "index.html" });
    archive.append(JSON.stringify(input.manifest, null, 2), { name: "manifest.json" });
    archive.append(readme, { name: "README.txt" });
    for (const mediaFile of includedMedia) archive.append(mediaFile.bytes, { name: mediaFile.entry.archivePath });
  });

  return { buffer, taggedAudioCount: taggedAudio.length, untaggedAudioCount: untaggedAudio.length, includedMediaCount: includedMedia.length, omittedMediaCount: omittedMedia.length, totalMediaBytes: usedBytes };
}
