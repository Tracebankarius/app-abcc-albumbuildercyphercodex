import { parseBlob } from "music-metadata";

export type ImportedAudioMetadata = {
  title: string;
  artist: string;
  album: string;
  genre: string[];
  year: number | null;
  durationSeconds: number | null;
  bitrate: number | null;
  codec: string;
  metadata: Record<string, unknown>;
};

function filenameTitle(fileName: string) {
  return fileName.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
}

/** Reads tags locally in the browser. The original file is not uploaded by this function. */
export async function inspectAudioFile(file: File): Promise<ImportedAudioMetadata> {
  const parsed = await parseBlob(file, { duration: true, skipCovers: true });
  const title = parsed.common.title?.trim() || filenameTitle(file.name);
  const duration = Number.isFinite(parsed.format.duration) ? Math.round(parsed.format.duration as number) : null;
  const metadata = {
    source: "imported-local-file",
    originalFilename: file.name,
    mimeType: file.type || null,
    artist: parsed.common.artist ?? "",
    album: parsed.common.album ?? "",
    albumArtist: parsed.common.albumartist ?? "",
    genre: parsed.common.genre ?? [],
    year: parsed.common.year ?? null,
    track: parsed.common.track.no ?? null,
    disk: parsed.common.disk.no ?? null,
    bpm: parsed.common.bpm ?? null,
    key: parsed.common.key ?? "",
    composer: parsed.common.composer ?? [],
    copyright: parsed.common.copyright ?? "",
    codec: parsed.format.codec ?? "",
    bitrate: parsed.format.bitrate ?? null,
    sampleRate: parsed.format.sampleRate ?? null,
    channels: parsed.format.numberOfChannels ?? null,
  };
  return {
    title,
    artist: parsed.common.artist ?? "",
    album: parsed.common.album ?? "",
    genre: parsed.common.genre ?? [],
    year: parsed.common.year ?? null,
    durationSeconds: duration,
    bitrate: parsed.format.bitrate ?? null,
    codec: parsed.format.codec ?? "",
    metadata,
  };
}
