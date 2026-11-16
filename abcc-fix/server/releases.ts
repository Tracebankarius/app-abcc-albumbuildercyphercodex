import { createHash, randomBytes } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { ABCC_RULES } from "../shared/abcc";
import {
  ABCC_RELEASE_MANIFEST_VERSION,
  parseReleaseMetadata,
  parseAbccSocialLinks,
  parseReleasePresentation,
  safeMediaUrl,
  type AbccReleaseManifest,
} from "../shared/releaseManifest";
import * as db from "./db";
import { createStandaloneReleaseHtml } from "./standaloneExport";
import { createPortableReleaseZip } from "./portableReleaseZip";
import { getAbccFeatureFlags } from "./featureFlags";
import { getAccessForUser } from "./entitlements";
import { protectedProcedure, publicProcedure, router } from "./_core/trpc";

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72) || "album";
}

function publicReleaseSlug(title: string, version: number) {
  return `${slugify(title)}-v${version}-${randomBytes(3).toString("hex")}`;
}

/** Public readers never receive secret tracks (audio, lyrics, titles). The owner's stored manifest/hash is untouched. */
function withoutSecretTracks(manifest: { tracks?: Array<{ isSecret?: boolean }> } & Record<string, unknown>) {
  if (!Array.isArray(manifest?.tracks)) return manifest;
  return { ...manifest, tracks: manifest.tracks.filter((track) => !track.isSecret) };
}

export const releasesRouter = router({
  listForAlbum: protectedProcedure
    .input(z.object({ albumId: z.number().int().positive() }))
    .query(({ ctx, input }) => db.getAlbumReleasesForUser(input.albumId, ctx.user.id)),

  publish: protectedProcedure
    .input(z.object({ albumId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const owned = await db.getAlbumForUser(input.albumId, ctx.user.id);
      if (!owned) throw new TRPCError({ code: "FORBIDDEN", message: "Only the album owner can publish a release." });

      const tracks = await db.getTracksByAlbumForUser(input.albumId, ctx.user.id);
      if (tracks.length > ABCC_RULES.maxTracksPerAlbum) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `An ABCC release may contain up to ${ABCC_RULES.maxTracksPerAlbum} tracks.` });
      }

      const version = await db.getNextReleaseVersion(input.albumId);
      const access = await getAccessForUser(ctx.user.id);
      const manifest: AbccReleaseManifest = {
        schemaVersion: ABCC_RELEASE_MANIFEST_VERSION,
        product: ABCC_RULES.shortName,
        release: { version, createdAt: new Date().toISOString() },
        artist: { name: owned.artist.name, links: parseAbccSocialLinks(parseReleaseMetadata(owned.album.metadataJson).socialLinks), supportUrl: parseAbccSocialLinks([{ label: "Support", url: parseReleaseMetadata(owned.album.metadataJson).supportUrl }])[0]?.url ?? null },
        album: {
          title: owned.album.title,
          description: owned.album.description,
          artworkUrl: safeMediaUrl(owned.album.artworkUrl),
          socialMediaImage: safeMediaUrl(owned.album.socialMediaImage),
          socialMediaText: owned.album.socialMediaText,
          metadata: parseReleaseMetadata(owned.album.metadataJson),
          presentation: parseReleasePresentation(owned.album.presentationJson),
        },
        tracks: tracks
          .sort((left, right) => left.trackNumber - right.trackNumber)
          .map((track) => ({
            number: track.trackNumber,
            title: track.title,
            audioUrl: safeMediaUrl(track.audioUrl),
            filmClipUrl: safeMediaUrl(track.filmClipUrl),
            lyrics: track.lyrics,
            notes: track.notes,
            durationSeconds: track.durationSeconds,
            isSecret: track.isSecret,
            metadata: parseReleaseMetadata(track.metadataJson),
          })),
        invitation: {
          label: "Build your own album",
          path: "/abcc",
        },
        attribution: {
          required: !access.watermarkRemoved,
          label: "Built with Album Builder Cypher Codex (ABCC)",
        },
      };
      const manifestJson = JSON.stringify(manifest);
      const manifestHash = createHash("sha256").update(manifestJson).digest("hex");
      const slug = publicReleaseSlug(owned.album.title, version);
      await db.createAlbumRelease({ albumId: input.albumId, version, slug, manifestJson, manifestHash });
      return { slug, version, manifestHash };
    }),

  publicBySlug: publicProcedure
    .input(z.object({ slug: z.string().min(1).max(128) }))
    .query(async ({ input }) => {
      const release = await db.getPublicReleaseBySlug(input.slug);
      if (!release?.manifestJson) throw new TRPCError({ code: "NOT_FOUND", message: "Release not found." });
      return {
        slug: release.slug,
        version: release.version,
        publishedAt: release.publishedAt,
        manifestHash: release.manifestHash,
        manifest: withoutSecretTracks(JSON.parse(release.manifestJson)) as unknown,
      };
    }),

  recordShareEvent: publicProcedure
    .input(z.object({
      slug: z.string().min(1).max(128),
      eventType: z.enum(["opened", "native_share", "web_share", "copied_link"]),
      channel: z.string().min(1).max(48).optional(),
      referralCode: z.string().min(1).max(80).optional(),
    }))
    .mutation(async ({ input }) => {
      if (!(await getAbccFeatureFlags()).referralTracking) return false;
      return db.recordPublicReleaseEvent(input);
    }),

  analytics: protectedProcedure
    .input(z.object({ albumId: z.number().int().positive() }))
    .query(({ ctx, input }) => db.getReleaseAnalyticsForUser(input.albumId, ctx.user.id)),

  standaloneHtml: protectedProcedure
    .input(z.object({ albumId: z.number().int().positive(), slug: z.string().min(1).max(128), canonicalUrl: z.string().url().optional() }))
    .mutation(async ({ ctx, input }) => {
      if (!(await getAbccFeatureFlags()).standaloneExport) throw new TRPCError({ code: "FORBIDDEN", message: "Portable release exports are currently disabled by the owner." });
      const releases = await db.getAlbumReleasesForUser(input.albumId, ctx.user.id);
      const release = releases.find((item) => item.slug === input.slug && item.status === "published");
      if (!release?.manifestJson) throw new TRPCError({ code: "NOT_FOUND", message: "Published release not found." });
      await db.recordReleaseExportEvent(release.id, "html");
      return {
        filename: `${slugify(release.slug)}.html`,
        html: createStandaloneReleaseHtml({
          manifest: JSON.parse(release.manifestJson) as AbccReleaseManifest,
          manifestHash: release.manifestHash,
          canonicalUrl: input.canonicalUrl,
        }),
      };
    }),

  portableZipStatus: protectedProcedure.query(async () => {
    const flags = await getAbccFeatureFlags();
    if (!flags.standaloneExport) return { available: false, configured: false, detail: "Portable release exports are currently disabled by the owner." };
    return {
      available: true,
      configured: Boolean(process.env.PUBLIC_APP_ORIGIN),
      detail: process.env.PUBLIC_APP_ORIGIN
        ? "Trusted portable-media ZIP export is configured."
        : "Set PUBLIC_APP_ORIGIN before packaging trusted media into ZIP exports.",
    };
  }),
});

export async function streamPortableReleaseZip(input: { userId: number; albumId: number; slug: string; canonicalUrl: string }) {
  if (!(await getAbccFeatureFlags()).standaloneExport) throw new TRPCError({ code: "FORBIDDEN", message: "Portable release exports are currently disabled by the owner." });
  const releases = await db.getAlbumReleasesForUser(input.albumId, input.userId);
  const release = releases.find((item) => item.slug === input.slug && item.status === "published");
  if (!release?.manifestJson) throw new TRPCError({ code: "NOT_FOUND", message: "Published release not found." });
  const archive = await createPortableReleaseZip({
    manifest: JSON.parse(release.manifestJson) as AbccReleaseManifest,
    manifestHash: release.manifestHash,
    canonicalUrl: input.canonicalUrl,
  });
  await db.recordReleaseExportEvent(release.id, "zip");
  return archive;
}
