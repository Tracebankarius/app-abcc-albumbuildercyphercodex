import { ZipArchive } from "archiver";
import { PassThrough } from "node:stream";
import path from "node:path";
import type { AbccReleaseManifest } from "../shared/releaseManifest";
import { createStandaloneReleaseHtml } from "./standaloneExport";

type ArchiveInstance = ZipArchive;

const MAX_MEDIA_BYTES = 100 * 1024 * 1024;
const MAX_SINGLE_MEDIA_BYTES = 20 * 1024 * 1024;

type PortableMediaEntry = { manifestUrl: string; sourceUrl: string; archivePath: string };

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
  const assets: Array<{ url: string | null | undefined; prefix: string; fallback: string }> = [
    { url: manifest.album.artworkUrl, prefix: "media/artwork", fallback: "artwork" },
    { url: manifest.album.presentation.geometryAssetUrl, prefix: "media/geometry", fallback: "geometry" },
    ...manifest.tracks.map((track) => ({ url: track.audioUrl, prefix: "media/audio", fallback: `track-${String(track.number).padStart(2, "0")}` })),
  ];
  const known = new Set<string>();
  return assets.flatMap((asset, index) => {
    if (!asset.url || known.has(asset.url)) return [];
    known.add(asset.url);
    const sourceUrl = new URL(asset.url, canonicalUrl).toString();
    return [{ manifestUrl: asset.url, sourceUrl, archivePath: `${asset.prefix}-${String(index + 1).padStart(2, "0")}-${safeFileName(sourceUrl, asset.fallback)}` }];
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

  const html = createStandaloneReleaseHtml({ ...input, mediaUrlOverrides });
  const readme = [
    "ABCC portable release package",
    "Open index.html in a modern browser.",
    "Included media is copied only from trusted HTTPS media origins and is capped at 100 MB per export.",
    "Any omitted assets remain referenced by their original online URL; this package is not DRM and its official edition is verified by manifest.json and the manifest hash shown in the listener.",
    omittedMedia.length ? `Omitted media (${omittedMedia.length}):\n${omittedMedia.join("\n")}` : "All eligible trusted media was packaged.",
  ].join("\n\n");

  const buffer = await archiveToBuffer(async (archive) => {
    archive.append(html, { name: "index.html" });
    archive.append(JSON.stringify(input.manifest, null, 2), { name: "manifest.json" });
    archive.append(readme, { name: "README.txt" });
    for (const mediaFile of includedMedia) archive.append(mediaFile.bytes, { name: mediaFile.entry.archivePath });
  });

  return { buffer, includedMediaCount: includedMedia.length, omittedMediaCount: omittedMedia.length, totalMediaBytes: usedBytes };
}
