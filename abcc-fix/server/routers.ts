import { COOKIE_NAME } from "@shared/const";
import { getIndependentSessionCookieOptions, getSessionCookieOptions, INDEPENDENT_SESSION_COOKIE } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router, protectedProcedure } from "./_core/trpc";
import { z } from "zod";
import * as db from "./db";
import { stripeRouter } from "./stripe";
import { TRPCError } from "@trpc/server";
import { getAccessForUser } from "./entitlements";
import { releasesRouter } from "./releases";
import { storeAbccMedia } from "./mediaStorage";
import { ACCESS_CODE_DURATIONS, issueAccessCode, redeemAccessCode } from "./accessCodes";
import { DEFAULT_ABCC_PUBLIC_EXPERIENCE, getPublicAbccExperience, normalizeFeatureFlags, normalizePublicExperience } from "./featureFlags";
import { randomUUID } from "node:crypto";
import { parse as parseCookie } from "cookie";
import { createIndependentOpaqueToken, getIndependentAuthPepper, hashIndependentPin, hashIndependentToken, nextLoginAttemptAt, normalizeIndependentEmail, verifyIndependentPin } from "./independentAuth";
import { isIndependentEmailDeliveryConfigured, resetEmail, sendIndependentEmail, verificationEmail } from "./independentEmail";
import { isSafeMediaUrl } from "../shared/releaseManifest";
const mediaUrl = z.string().max(4096).refine(isSafeMediaUrl, "Media URLs must be https:// or uploaded to ABCC storage.");


const INDEPENDENT_SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 1000;
const EMAIL_TOKEN_DURATION_MS = 20 * 60 * 1000;
const GENERIC_SIGN_IN_FAILURE = "We could not sign you in with those details.";

function independentAuthIsEnabled() {
  try { getIndependentAuthPepper(); }
  catch { return false; }
  return process.env.ABCC_INDEPENDENT_AUTH_ENABLED === "true" && isIndependentEmailDeliveryConfigured();
}

function requireIndependentAuthEnabled() {
  if (!independentAuthIsEnabled()) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Independent email-and-PIN sign-in is not active yet." });
}

async function issueIndependentSession(ctx: { req: Parameters<typeof getIndependentSessionCookieOptions>[0]; res: { cookie: (name: string, value: string, options: Record<string, unknown>) => unknown } }, userId: number) {
  const { token, tokenHash } = createIndependentOpaqueToken();
  const expiresAt = new Date(Date.now() + INDEPENDENT_SESSION_DURATION_MS);
  await db.createIndependentSession({ userId, sessionHash: tokenHash, expiresAt });
  ctx.res.cookie(INDEPENDENT_SESSION_COOKIE, token, { ...getIndependentSessionCookieOptions(ctx.req), maxAge: INDEPENDENT_SESSION_DURATION_MS });
}

const ownerProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "ABCC Control Centre is owner-only." });
  return next();
});

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  independentAuth: router({
    status: publicProcedure.query(() => {
      const credentialProtectionReady = Boolean((process.env.ABCC_AUTH_PIN_PEPPER ?? process.env.AUTH_PIN_PEPPER)?.length && (process.env.ABCC_AUTH_PIN_PEPPER ?? process.env.AUTH_PIN_PEPPER)!.length >= 32);
      const emailDeliveryReady = isIndependentEmailDeliveryConfigured();
      const enabled = independentAuthIsEnabled();
      return {
        enabled,
        credentialProtectionReady,
        emailDeliveryReady,
        currentMode: enabled ? "independent" as const : "managed_bridge" as const,
      };
    }),
    register: publicProcedure
      .input(z.object({ email: z.string().max(320), pin: z.string().max(16) }))
      .mutation(async ({ input }) => {
        requireIndependentAuthEnabled();
        const email = normalizeIndependentEmail(input.email);
        const pepper = getIndependentAuthPepper();
        const existingCredential = await db.getIndependentCredentialByEmail(email);
        if (existingCredential) {
          if (!existingCredential.emailVerifiedAt) {
            const { token, tokenHash } = createIndependentOpaqueToken();
            await db.createIndependentVerificationToken({ userId: existingCredential.userId, tokenHash, expiresAt: new Date(Date.now() + EMAIL_TOKEN_DURATION_MS) });
            await sendIndependentEmail(verificationEmail(email, token));
          }
          return { success: true };
        }
        const existingUser = await db.getUserByEmail(email);
        const user = existingUser ?? await db.createIndependentUser({ email, openId: `independent:${randomUUID()}` });
        if (!user) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Account setup could not be completed." });
        const stored = await hashIndependentPin(input.pin, pepper);
        await db.createIndependentCredential({ userId: user.id, emailNormalized: email, pinHash: stored.hash, pinSalt: stored.salt });
        const { token, tokenHash } = createIndependentOpaqueToken();
        await db.createIndependentVerificationToken({ userId: user.id, tokenHash, expiresAt: new Date(Date.now() + EMAIL_TOKEN_DURATION_MS) });
        await sendIndependentEmail(verificationEmail(email, token));
        await db.recordIndependentAuthSecurityEvent({ userId: user.id, eventType: "registration_started" });
        return { success: true };
      }),
    verifyEmail: publicProcedure
      .input(z.object({ token: z.string().min(20).max(256) }))
      .mutation(async ({ input }) => {
        requireIndependentAuthEnabled();
        const verification = await db.consumeIndependentVerificationToken(hashIndependentToken(input.token));
        if (!verification) throw new TRPCError({ code: "BAD_REQUEST", message: "This verification link is no longer valid." });
        await db.recordIndependentAuthSecurityEvent({ userId: verification.userId, eventType: "email_verified" });
        return { success: true };
      }),
    signIn: publicProcedure
      .input(z.object({ email: z.string().max(320), pin: z.string().max(16) }))
      .mutation(async ({ ctx, input }) => {
        requireIndependentAuthEnabled();
        const email = normalizeIndependentEmail(input.email);
        const credential = await db.getIndependentCredentialByEmail(email);
        const genericFailure = async () => { throw new TRPCError({ code: "UNAUTHORIZED", message: GENERIC_SIGN_IN_FAILURE }); };
        if (!credential || !credential.emailVerifiedAt || (credential.nextAttemptAt && credential.nextAttemptAt > new Date())) return genericFailure();
        const valid = await verifyIndependentPin({ pin: input.pin, pepper: getIndependentAuthPepper(), salt: credential.pinSalt, hash: credential.pinHash });
        if (!valid) {
          const failedAttemptCount = credential.failedAttemptCount + 1;
          await db.recordIndependentLoginFailure(credential.userId, failedAttemptCount, nextLoginAttemptAt(failedAttemptCount));
          await db.recordIndependentAuthSecurityEvent({ userId: credential.userId, eventType: "sign_in_failed" });
          return genericFailure();
        }
        await db.clearIndependentLoginFailures(credential.userId);
        await issueIndependentSession(ctx, credential.userId);
        await db.recordIndependentAuthSecurityEvent({ userId: credential.userId, eventType: "sign_in_succeeded" });
        return { success: true };
      }),
    requestPinReset: publicProcedure
      .input(z.object({ email: z.string().max(320) }))
      .mutation(async ({ input }) => {
        requireIndependentAuthEnabled();
        const email = normalizeIndependentEmail(input.email);
        const credential = await db.getIndependentCredentialByEmail(email);
        if (credential?.emailVerifiedAt) {
          const { token, tokenHash } = createIndependentOpaqueToken();
          await db.createIndependentPinResetToken({ userId: credential.userId, tokenHash, expiresAt: new Date(Date.now() + EMAIL_TOKEN_DURATION_MS) });
          await sendIndependentEmail(resetEmail(email, token));
          await db.recordIndependentAuthSecurityEvent({ userId: credential.userId, eventType: "pin_reset_requested" });
        }
        return { success: true };
      }),
    resetPin: publicProcedure
      .input(z.object({ token: z.string().min(20).max(256), pin: z.string().max(16) }))
      .mutation(async ({ ctx, input }) => {
        requireIndependentAuthEnabled();
        const stored = await hashIndependentPin(input.pin, getIndependentAuthPepper());
        const reset = await db.resetIndependentPinFromToken({ tokenHash: hashIndependentToken(input.token), pinHash: stored.hash, pinSalt: stored.salt });
        if (!reset) throw new TRPCError({ code: "BAD_REQUEST", message: "This PIN-reset link is no longer valid." });
        await issueIndependentSession(ctx, reset.userId);
        await db.recordIndependentAuthSecurityEvent({ userId: reset.userId, eventType: "pin_reset_completed" });
        return { success: true };
      }),
    signOut: publicProcedure.mutation(async ({ ctx }) => {
      const rawSession = parseCookie(ctx.req.headers.cookie ?? "")[INDEPENDENT_SESSION_COOKIE];
      if (rawSession) await db.revokeIndependentSessionByHash(hashIndependentToken(rawSession));
      ctx.res.clearCookie(INDEPENDENT_SESSION_COOKIE, { ...getIndependentSessionCookieOptions(ctx.req), maxAge: -1 });
      return { success: true };
    }),
  }),

  access: router({
    current: protectedProcedure.query(({ ctx }) => getAccessForUser(ctx.user.id)),
    redeemCode: protectedProcedure
      .input(z.object({ code: z.string().min(8).max(64) }))
      .mutation(({ ctx, input }) => redeemAccessCode({ userId: ctx.user.id, rawCode: input.code })),
  }),

  control: router({
    getSettings: ownerProcedure.query(async () => {
      const stored = await db.getAppSettingsByKeys(["publicExperience", "featureFlags"]);
      return {
        publicExperience: normalizePublicExperience(stored.publicExperience ?? DEFAULT_ABCC_PUBLIC_EXPERIENCE),
        featureFlags: normalizeFeatureFlags(stored.featureFlags),
      };
    }),
    publicExperience: publicProcedure.query(() => getPublicAbccExperience()),
    updateSetting: ownerProcedure
      .input(z.object({
        settingKey: z.enum(["publicExperience", "featureFlags"]),
        value: z.record(z.string(), z.unknown()),
        changeSummary: z.string().min(6).max(512).optional(),
      }))
      .mutation(({ ctx, input }) => db.upsertAppSetting(input.settingKey, input.settingKey === "featureFlags" ? normalizeFeatureFlags(input.value) : normalizePublicExperience(input.value), ctx.user.id, input.changeSummary)),
    history: ownerProcedure
      .input(z.object({ settingKey: z.enum(["publicExperience", "featureFlags"]).optional() }).optional())
      .query(({ input }) => db.getAppSettingHistory(input?.settingKey)),
    restoreVersion: ownerProcedure
      .input(z.object({ versionId: z.number().int().positive() }))
      .mutation(({ ctx, input }) => db.restoreAppSettingVersion(input.versionId, ctx.user.id)),
    issueAccessCode: ownerProcedure
      .input(z.object({
        plan: z.enum(["creator", "master"]),
        duration: z.enum(["24h", "7d", "3m", "1y"]),
        maxUses: z.number().int().min(1).max(10_000).default(1),
        expiresAt: z.date().nullable().optional(),
      }))
      .mutation(({ ctx, input }) => issueAccessCode({ issuedByUserId: ctx.user.id, ...input })),
    listAccessCodes: ownerProcedure.query(() => db.getAccessCodesForOwner()),
    accessCodeDurations: ownerProcedure.query(() => ACCESS_CODE_DURATIONS),
    operationalMetrics: ownerProcedure.query(() => db.getOwnerOperationalMetrics()),
  }),

  albums: router({
    getArtists: protectedProcedure.query(({ ctx }) =>
      db.getArtistsByUserId(ctx.user.id)
    ),
    getAlbumsByArtist: protectedProcedure
      .input(z.object({ artistId: z.number() }))
      .query(({ ctx, input }) => db.getAlbumsByArtistForUser(input.artistId, ctx.user.id)),
    getTracksByAlbum: protectedProcedure
      .input(z.object({ albumId: z.number() }))
      .query(({ ctx, input }) => db.getTracksByAlbumForUser(input.albumId, ctx.user.id)),
    getDraft: protectedProcedure
      .input(z.object({ albumId: z.number().int().positive() }))
      .query(async ({ ctx, input }) => {
        const draft = await db.getAlbumDraftForUser(input.albumId, ctx.user.id);
        if (!draft) throw new TRPCError({ code: "NOT_FOUND", message: "Album draft not found." });
        return draft;
      }),
    createArtist: protectedProcedure
      .input(z.object({ name: z.string() }))
      .mutation(({ ctx, input }) => db.createArtist(ctx.user.id, input.name)),
    createAlbum: protectedProcedure
      .input(z.object({ artistId: z.number(), title: z.string(), description: z.string().optional() }))
      .mutation(async ({ ctx, input }) => {
        try {
          return await db.createAlbumForUser(ctx.user.id, input.artistId, input.title, input.description);
        } catch (error) {
          throw new TRPCError({ code: "FORBIDDEN", message: error instanceof Error ? error.message : "Album could not be created" });
        }
      }),
    createTrack: protectedProcedure
      .input(z.object({ albumId: z.number(), title: z.string().min(1).max(256), trackNumber: z.number().int().positive(), audioUrl: mediaUrl.optional(), lyrics: z.string().max(100000).optional(), durationSeconds: z.number().int().nonnegative().optional(), metadataJson: z.string().max(100000).optional() }))
      .mutation(async ({ ctx, input }) => {
        try {
          const { albumId, title, trackNumber, ...trackInput } = input;
          return await db.createTrackForUser(ctx.user.id, albumId, title, trackNumber, trackInput);
        } catch (error) {
          throw new TRPCError({ code: "FORBIDDEN", message: error instanceof Error ? error.message : "Track could not be created" });
        }
      }),
    updateDraft: protectedProcedure
      .input(z.object({
        albumId: z.number().int().positive(),
        title: z.string().min(1).max(256).optional(),
        description: z.string().max(100000).nullable().optional(),
        artworkUrl: mediaUrl.nullable().optional(),
        socialMediaImage: mediaUrl.nullable().optional(),
        socialMediaText: z.string().max(1000).nullable().optional(),
        metadataJson: z.string().max(100000).nullable().optional(),
        presentationJson: z.string().max(100000).nullable().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const { albumId, ...changes } = input;
        try {
          return await db.updateAlbumDraftForUser(ctx.user.id, albumId, changes);
        } catch (error) {
          throw new TRPCError({ code: "FORBIDDEN", message: error instanceof Error ? error.message : "Album draft could not be updated" });
        }
      }),
    updateTrack: protectedProcedure
      .input(z.object({
        trackId: z.number().int().positive(),
        title: z.string().min(1).max(256).optional(),
        audioUrl: mediaUrl.nullable().optional(),
        lyrics: z.string().max(100000).nullable().optional(),
        notes: z.string().max(100000).nullable().optional(),
        filmClipUrl: mediaUrl.nullable().optional(),
        durationSeconds: z.number().int().nonnegative().nullable().optional(),
        metadataJson: z.string().max(100000).nullable().optional(),
        isSecret: z.boolean().optional(),
        trackNumber: z.number().int().positive().max(21).optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const { trackId, ...changes } = input;
        try {
          return await db.updateTrackDraftForUser(ctx.user.id, trackId, changes);
        } catch (error) {
          throw new TRPCError({ code: "FORBIDDEN", message: error instanceof Error ? error.message : "Track could not be updated" });
        }
      }),
    deleteTrack: protectedProcedure
      .input(z.object({ trackId: z.number().int().positive() }))
      .mutation(async ({ ctx, input }) => {
        try {
          return await db.deleteTrackForUser(ctx.user.id, input.trackId);
        } catch (error) {
          throw new TRPCError({ code: "FORBIDDEN", message: error instanceof Error ? error.message : "Track could not be removed" });
        }
      }),
  }),

  shares: router({
    recordShare: protectedProcedure
      .input(z.object({ albumId: z.number().optional(), referredUserId: z.number().optional() }))
      .mutation(({ ctx, input }) => db.recordShare(ctx.user.id, input.albumId, input.referredUserId)),
    getShareCount: protectedProcedure.query(({ ctx }) =>
      db.getSuccessfulShareCount(ctx.user.id)
    ),
  }),

  media: router({
    upload: protectedProcedure
      .input(z.object({
        albumId: z.number().int().positive(),
        kind: z.enum(["audio", "artwork"]),
        fileName: z.string().min(1).max(256),
        mimeType: z.string().min(1).max(128),
        base64: z.string().min(4).max(28_000_000),
      }))
      .mutation(async ({ ctx, input }) => {
        const draft = await db.getAlbumDraftForUser(input.albumId, ctx.user.id);
        if (!draft) throw new TRPCError({ code: "NOT_FOUND", message: "Album draft not found." });
        try {
          return await storeAbccMedia({ userId: ctx.user.id, ...input });
        } catch (error) {
          throw new TRPCError({ code: "BAD_REQUEST", message: error instanceof Error ? error.message : "Media upload failed." });
        }
      }),
  }),

  releases: releasesRouter,

  stripe: stripeRouter,
});

export type AppRouter = typeof appRouter;
