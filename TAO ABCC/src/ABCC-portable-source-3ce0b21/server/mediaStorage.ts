import path from "node:path";
import { storagePut } from "./storage";

export const ABCC_UPLOAD_MAX_BYTES = 20 * 1024 * 1024;
export type AbccStorageDriver = "managed" | "external_s3";

export function getAbccStorageReadiness(env: NodeJS.ProcessEnv = process.env) {
  const requestedDriver: AbccStorageDriver = env.ABCC_STORAGE_DRIVER === "external_s3" ? "external_s3" : "managed";
  const externalConfigured = Boolean(env.ABCC_STORAGE_BUCKET && env.ABCC_STORAGE_REGION && env.ABCC_STORAGE_ACCESS_KEY && env.ABCC_STORAGE_SECRET_KEY);
  return {
    activeDriver: "managed" as const,
    requestedDriver,
    externalConfigurationPresent: externalConfigured,
    externalAdapterAvailable: false,
    note: requestedDriver === "external_s3"
      ? "External object-storage configuration is present, but this managed-runtime build continues using the managed adapter until the independent S3 adapter is deployed and tested."
      : "Managed storage is active. External object storage remains a deliberate independent-hosting migration step.",
  };
}

const allowedMimeTypes = new Set([
  "audio/mpeg", "audio/wav", "audio/x-wav", "audio/flac", "audio/ogg", "audio/mp4", "audio/aac", "image/jpeg", "image/png", "image/webp",
]);

function safeFilename(fileName: string) {
  const basename = path.basename(fileName).replace(/[^a-zA-Z0-9._-]/g, "-");
  return basename.slice(0, 180) || "media.bin";
}

export function validateAbccMediaUpload(input: { kind: "audio" | "artwork"; mimeType: string; bytes: number }) {
  if (!allowedMimeTypes.has(input.mimeType)) throw new Error("This media type is not supported by ABCC yet.");
  if (input.kind === "audio" && !input.mimeType.startsWith("audio/")) throw new Error("Audio uploads must use an audio MIME type.");
  if (input.kind === "artwork" && !input.mimeType.startsWith("image/")) throw new Error("Artwork uploads must use an image MIME type.");
  if (!input.bytes || input.bytes > ABCC_UPLOAD_MAX_BYTES) throw new Error("Upload must be between 1 byte and 20 MB.");
}

export async function storeAbccMedia(input: {
  userId: number;
  albumId: number;
  fileName: string;
  mimeType: string;
  base64: string;
  kind: "audio" | "artwork";
}) {
  const bytes = Buffer.from(input.base64, "base64");
  validateAbccMediaUpload({ kind: input.kind, mimeType: input.mimeType, bytes: bytes.length });
  const key = `abcc/users/${input.userId}/albums/${input.albumId}/${input.kind}/${safeFilename(input.fileName)}`;
  return storagePut(key, bytes, input.mimeType);
}
