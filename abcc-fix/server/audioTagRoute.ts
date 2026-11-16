import type { Express, Request } from "express";
import express from "express";
import { z } from "zod";
import { MAX_COVER_BYTES, MAX_TAG_AUDIO_BYTES, isAudioTaggingAvailable, writeAudioTags, type CoverInstruction } from "./audioTagWriter";

const text = z.string().max(4000).nullable().optional();
const whole = z.number().int().min(0).max(9999).nullable().optional();
const tagSchema = z.object({ title: text, artist: text, album: text, albumArtist: text, genre: text, comment: text, trackNumber: whole, trackTotal: whole, year: whole }).strict();

export type AudioTagFormResult = { status: number; error?: string; body?: Buffer; fileName?: string; mime?: string; notes?: string[] };

/** Validates the multipart form (audio, tags JSON, coverMode keep|replace|remove, optional cover) and returns a NEW tagged file. */
export async function handleAudioTagForm(form: FormData): Promise<AudioTagFormResult> {
  const audio = form.get("audio");
  if (!(audio instanceof Blob) || !audio.size) return { status: 400, error: "Choose an audio file to tag." };
  if (audio.size > MAX_TAG_AUDIO_BYTES) return { status: 413, error: "Audio file is larger than the 100 MB tagging limit." };
  let tags: z.infer<typeof tagSchema>;
  try {
    tags = tagSchema.parse(JSON.parse(String(form.get("tags") ?? "{}")));
  } catch {
    return { status: 400, error: "Tag fields are invalid. Track number, track total and year must be whole numbers." };
  }
  const coverMode = String(form.get("coverMode") ?? "keep");
  let cover: CoverInstruction = "keep";
  if (coverMode === "remove") cover = "remove";
  else if (coverMode === "replace") {
    const image = form.get("cover");
    if (!(image instanceof Blob) || !image.size) return { status: 400, error: "Choose a cover image, or keep the existing cover." };
    if (image.size > MAX_COVER_BYTES) return { status: 413, error: "Cover image is larger than 10 MB." };
    cover = { bytes: Buffer.from(await image.arrayBuffer()), mime: image.type === "image/png" ? "image/png" : "image/jpeg" };
  } else if (coverMode !== "keep") return { status: 400, error: "Cover choice must be keep, replace or remove." };

  try {
    const fileName = audio instanceof File ? audio.name : "track";
    const result = await writeAudioTags({ audio: Buffer.from(await audio.arrayBuffer()), fileName, tags, cover });
    return { status: 200, body: result.audio, fileName: result.fileName, mime: result.mime, notes: result.notes };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Tagging failed.";
    return { status: /ffmpeg failed|ENOENT/.test(message) ? 500 : 400, error: message.replace(/^ff(mpeg|probe) failed: /, "Could not tag this file: ") };
  }
}

async function requestFormData(req: Request, raw: Buffer) {
  return new Response(new Uint8Array(raw), { headers: { "content-type": String(req.headers["content-type"] ?? "") } }).formData();
}

/** POST /api/audio/tag (signed-in users only). Responds with the tagged file as an attachment; nothing is stored. */
export function registerAudioTagRoute(app: Express, authenticate: (req: Request) => Promise<unknown>) {
  app.get("/api/audio/tag/status", async (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.json({ available: await isAudioTaggingAvailable() });
  });
  app.post("/api/audio/tag", express.raw({ type: "multipart/form-data", limit: MAX_TAG_AUDIO_BYTES + MAX_COVER_BYTES + 1024 * 1024 }), async (req, res) => {
    const user = await authenticate(req).catch(() => null);
    if (!user) return res.status(401).json({ error: "Sign in to export tagged audio." });
    if (!(await isAudioTaggingAvailable())) return res.status(503).json({ error: "Audio tagging is not available on this server (ffmpeg is not installed)." });
    if (!Buffer.isBuffer(req.body)) return res.status(400).json({ error: "Send the file as multipart form data." });
    const result = await handleAudioTagForm(await requestFormData(req, req.body)).catch(() => ({ status: 400, error: "Could not read the upload." }) as AudioTagFormResult);
    if (result.status !== 200 || !result.body) return res.status(result.status).json({ error: result.error });
    res.setHeader("Content-Type", result.mime ?? "application/octet-stream");
    res.setHeader("Content-Disposition", `attachment; filename="${result.fileName!.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "'")}"; filename*=UTF-8''${encodeURIComponent(result.fileName!)}`);
    res.setHeader("X-ABCC-Tag-Notes", encodeURIComponent((result.notes ?? []).join(" ")));
    res.setHeader("Cache-Control", "private, no-store");
    return res.send(result.body);
  });
}
