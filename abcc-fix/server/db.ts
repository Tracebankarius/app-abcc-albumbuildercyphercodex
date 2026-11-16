import { count, desc, eq, and, gt, isNotNull, isNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { users, artists, albums, tracks, shares, animalNames, subscriptions, entitlements, albumReleases, releaseShareEvents, releaseExportEvents, appSettings, appSettingVersions, accessCodes, accessCodeRedemptions, temporaryAccessGrants, processedStripeEvents, independentCredentials, independentAuthSessions, independentEmailVerificationTokens, independentPinResetTokens, independentAuthSecurityEvents, InsertUser, User, Artist, Album, Track, Share, AnimalName, Subscription, InsertSubscription, Entitlement, InsertEntitlement, AlbumRelease } from "../drizzle/schema";
import { ENV } from './_core/env';
import { ABCC_RULES } from "../shared/abcc";

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function getUserById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function getUserByEmail(email: string) {
  const db = await getDb();
  if (!db) return undefined;
  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  return user;
}

export async function createIndependentUser(input: { email: string; openId: string }) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(users).values({ openId: input.openId, email: input.email, loginMethod: "independent_email_pin", name: input.email.split("@")[0] });
  return getUserByOpenId(input.openId);
}

export async function getArtistsByUserId(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(artists).where(eq(artists.userId, userId));
}

export async function getAlbumsByArtistId(artistId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(albums).where(eq(albums.artistId, artistId));
}

export async function getAlbumsByArtistForUser(artistId: number, userId: number) {
  const db = await getDb();
  if (!db) return [];
  const artist = await db.select({ id: artists.id }).from(artists).where(and(eq(artists.id, artistId), eq(artists.userId, userId))).limit(1);
  if (!artist.length) return [];
  return db.select().from(albums).where(eq(albums.artistId, artistId));
}

export async function getTracksByAlbumId(albumId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(tracks).where(eq(tracks.albumId, albumId));
}

export async function getTracksByAlbumForUser(albumId: number, userId: number) {
  const db = await getDb();
  if (!db) return [];
  const album = await db
    .select({ id: albums.id })
    .from(albums)
    .innerJoin(artists, eq(albums.artistId, artists.id))
    .where(and(eq(albums.id, albumId), eq(artists.userId, userId)))
    .limit(1);
  if (!album.length) return [];
  return db.select().from(tracks).where(eq(tracks.albumId, albumId));
}

export async function getSharesByReferrerId(referrerId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(shares).where(eq(shares.referrerId, referrerId));
}

export async function getAnimalNamesByUserId(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(animalNames).where(eq(animalNames.userId, userId));
}

export async function createArtist(userId: number, name: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(artists).values({ userId, name });
  return result;
}

export async function createAlbum(artistId: number, title: string, description?: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(albums).values({ artistId, title, description });
  return result;
}

export async function createAlbumForUser(userId: number, artistId: number, title: string, description?: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const artist = await db.select({ id: artists.id }).from(artists).where(and(eq(artists.id, artistId), eq(artists.userId, userId))).limit(1);
  if (!artist.length) throw new Error("Artist not found or not owned by this account");
  return db.insert(albums).values({ artistId, title, description });
}

export async function createTrack(albumId: number, title: string, trackNumber: number, audioUrl?: string, lyrics?: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(tracks).values({ albumId, title, trackNumber, audioUrl, lyrics });
  return result;
}

export async function createTrackForUser(
  userId: number,
  albumId: number,
  title: string,
  trackNumber: number,
  input: { audioUrl?: string; lyrics?: string; durationSeconds?: number; metadataJson?: string } = {},
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const album = await db
    .select({ id: albums.id })
    .from(albums)
    .innerJoin(artists, eq(albums.artistId, artists.id))
    .where(and(eq(albums.id, albumId), eq(artists.userId, userId)))
    .limit(1);
  if (!album.length) throw new Error("Album not found or not owned by this account");
  const existingTracks = await db.select({ id: tracks.id }).from(tracks).where(eq(tracks.albumId, albumId));
  if (existingTracks.length >= ABCC_RULES.maxTracksPerAlbum) throw new Error(`An ABCC album can contain up to ${ABCC_RULES.maxTracksPerAlbum} tracks`);
  return db.insert(tracks).values({ albumId, title, trackNumber, ...input });
}

export type AlbumDraftChanges = Partial<Pick<Album, "title" | "description" | "artworkUrl" | "socialMediaImage" | "socialMediaText" | "metadataJson" | "presentationJson">>;
export type TrackDraftChanges = Partial<Pick<Track, "title" | "audioUrl" | "lyrics" | "notes" | "filmClipUrl" | "durationSeconds" | "metadataJson" | "isSecret" | "trackNumber">>;

export async function getAlbumDraftForUser(albumId: number, userId: number) {
  const owned = await getAlbumForUser(albumId, userId);
  if (!owned) return undefined;
  const albumTracks = await getTracksByAlbumForUser(albumId, userId);
  return { ...owned, tracks: albumTracks.sort((left, right) => left.trackNumber - right.trackNumber) };
}

export async function updateAlbumDraftForUser(userId: number, albumId: number, changes: AlbumDraftChanges) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const owned = await getAlbumForUser(albumId, userId);
  if (!owned) throw new Error("Album not found or not owned by this account");
  return db.update(albums).set({ ...changes, updatedAt: new Date() }).where(eq(albums.id, albumId));
}

export async function updateTrackDraftForUser(userId: number, trackId: number, changes: TrackDraftChanges) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const owned = await db
    .select({ id: tracks.id })
    .from(tracks)
    .innerJoin(albums, eq(tracks.albumId, albums.id))
    .innerJoin(artists, eq(albums.artistId, artists.id))
    .where(and(eq(tracks.id, trackId), eq(artists.userId, userId)))
    .limit(1);
  if (!owned.length) throw new Error("Track not found or not owned by this account");
  return db.update(tracks).set({ ...changes, updatedAt: new Date() }).where(eq(tracks.id, trackId));
}

export async function deleteTrackForUser(userId: number, trackId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const owned = await db
    .select({ id: tracks.id })
    .from(tracks)
    .innerJoin(albums, eq(tracks.albumId, albums.id))
    .innerJoin(artists, eq(albums.artistId, artists.id))
    .where(and(eq(tracks.id, trackId), eq(artists.userId, userId)))
    .limit(1);
  if (!owned.length) throw new Error("Track not found or not owned by this account");
  return db.delete(tracks).where(eq(tracks.id, trackId));
}

export async function recordShare(referrerId: number, albumId?: number, referredUserId?: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(shares).values({ referrerId, albumId, referredUserId, isSuccessful: false });
  return result;
}

export async function markShareAsSuccessful(shareId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.update(shares).set({ isSuccessful: true }).where(eq(shares.id, shareId));
  return result;
}

export async function createAnimalName(userId: number, name: string, type: 'cat' | 'dog', imageUrl?: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(animalNames).values({ userId, name, type, imageUrl });
  return result;
}

export async function updateUserShares(userId: number, newShareCount: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.update(users).set({ totalShares: newShareCount }).where(eq(users.id, userId));
  return result;
}

export async function updateUserSlots(userId: number, newSlotCount: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.update(users).set({ currentSlots: newSlotCount }).where(eq(users.id, userId));
  return result;
}

export async function incrementEarnedAnimalNames(userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const user = await getUserById(userId);
  if (!user) throw new Error("User not found");
  const newCount = (user.earnedAnimalNames || 0) + 1;
  const result = await db.update(users).set({ earnedAnimalNames: newCount }).where(eq(users.id, userId));
  return result;
}

export async function getSuccessfulShareCount(userId: number) {
  const db = await getDb();
  if (!db) return 0;
  const result = await db.select().from(shares).where(and(eq(shares.referrerId, userId), eq(shares.isSuccessful, true)));
  return result.length;
}

export async function createSubscription(subscription: InsertSubscription) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(subscriptions).values(subscription);
  return result;
}

export async function getSubscriptionByUserId(userId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(subscriptions).where(eq(subscriptions.userId, userId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function getEntitlementByUserId(userId: number): Promise<Entitlement | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(entitlements).where(eq(entitlements.userId, userId)).limit(1);
  return result[0];
}

export async function getActiveTemporaryAccessGrantsByUserId(userId: number, now = new Date()) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(temporaryAccessGrants).where(and(eq(temporaryAccessGrants.userId, userId), gt(temporaryAccessGrants.accessEndsAt, now)));
}

export async function upsertEntitlement(entitlement: InsertEntitlement) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.insert(entitlements).values(entitlement).onDuplicateKeyUpdate({
    set: {
      plan: entitlement.plan,
      status: entitlement.status,
      source: entitlement.source,
      albumAllowance: entitlement.albumAllowance,
      unlimitedAlbums: entitlement.unlimitedAlbums,
      watermarkRemoved: entitlement.watermarkRemoved,
      renewalAnchorAt: entitlement.renewalAnchorAt,
      graceEndsAt: entitlement.graceEndsAt,
      expiresAt: entitlement.expiresAt,
      updatedAt: new Date(),
    },
  });
}

export async function getSubscriptionByStripeCustomerId(stripeCustomerId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(subscriptions).where(eq(subscriptions.stripeCustomerId, stripeCustomerId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function updateSubscriptionStatus(subscriptionId: number, status: string, currentPeriodEnd?: Date) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const updateData: Record<string, unknown> = { status };
  if (currentPeriodEnd) {
    updateData.currentPeriodEnd = currentPeriodEnd;
  }
  const result = await db.update(subscriptions).set(updateData).where(eq(subscriptions.id, subscriptionId));
  return result;
}

export async function syncStripeSubscription(input: InsertSubscription) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const existing = await getSubscriptionByUserId(input.userId);
  if (!existing) return db.insert(subscriptions).values(input);
  return db.update(subscriptions).set({
    stripeCustomerId: input.stripeCustomerId,
    stripeSubscriptionId: input.stripeSubscriptionId,
    status: input.status,
    currentPeriodStart: input.currentPeriodStart,
    currentPeriodEnd: input.currentPeriodEnd,
    canceledAt: input.canceledAt,
    updatedAt: new Date(),
  }).where(eq(subscriptions.id, existing.id));
}

export async function getAlbumForUser(albumId: number, userId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select({ album: albums, artist: artists })
    .from(albums)
    .innerJoin(artists, eq(albums.artistId, artists.id))
    .where(and(eq(albums.id, albumId), eq(artists.userId, userId)))
    .limit(1);
  return result[0];
}

export async function getAlbumReleasesForUser(albumId: number, userId: number): Promise<AlbumRelease[]> {
  const db = await getDb();
  if (!db) return [];
  const ownedAlbum = await getAlbumForUser(albumId, userId);
  if (!ownedAlbum) return [];
  return db.select().from(albumReleases).where(eq(albumReleases.albumId, albumId));
}

export async function getNextReleaseVersion(albumId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const releases = await db.select({ version: albumReleases.version }).from(albumReleases).where(eq(albumReleases.albumId, albumId));
  return releases.reduce((maximum, release) => Math.max(maximum, release.version), 0) + 1;
}

export async function createAlbumRelease(input: { albumId: number; version: number; slug: string; manifestJson: string; manifestHash: string }) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const now = new Date();
  return db.insert(albumReleases).values({
    ...input,
    status: "published",
    exportedAt: now,
    publishedAt: now,
    lockedAt: now,
  });
}

export async function getPublicReleaseBySlug(slug: string): Promise<AlbumRelease | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(albumReleases).where(and(eq(albumReleases.slug, slug), eq(albumReleases.status, "published"))).limit(1);
  return result[0];
}

export type ReleaseShareEventType = "opened" | "native_share" | "web_share" | "copied_link";

export async function recordPublicReleaseEvent(input: {
  slug: string;
  eventType: ReleaseShareEventType;
  channel?: string;
  referralCode?: string;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const release = await getPublicReleaseBySlug(input.slug);
  if (!release) return false;
  await db.insert(releaseShareEvents).values({
    releaseId: release.id,
    eventType: input.eventType,
    channel: input.channel?.slice(0, 48) || null,
    referralCode: input.referralCode?.slice(0, 80) || null,
  });
  return true;
}

export async function recordReleaseExportEvent(releaseId: number, format: "html" | "zip") {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(releaseExportEvents).values({ releaseId, format });
}

export async function getReleaseAnalyticsForUser(albumId: number, userId: number) {
  const db = await getDb();
  if (!db) return [];
  const releases = await getAlbumReleasesForUser(albumId, userId);
  return Promise.all(releases.map(async (release) => {
    const events = await db.select().from(releaseShareEvents).where(eq(releaseShareEvents.releaseId, release.id));
    const totals = events.reduce<Record<string, number>>((current, event) => {
      current[event.eventType] = (current[event.eventType] ?? 0) + 1;
      return current;
    }, {});
    return {
      slug: release.slug,
      version: release.version,
      publishedAt: release.publishedAt,
      opens: totals.opened ?? 0,
      nativeShares: totals.native_share ?? 0,
      webShares: totals.web_share ?? 0,
      copiedLinks: totals.copied_link ?? 0,
    };
  }));
}

export async function getAppSettingsByKeys(keys: string[]) {
  const db = await getDb();
  if (!db || keys.length === 0) return {} as Record<string, unknown>;
  const settings = await db.select().from(appSettings);
  return settings.filter((setting) => keys.includes(setting.settingKey)).reduce<Record<string, unknown>>((current, setting) => {
    try { current[setting.settingKey] = JSON.parse(setting.valueJson); }
    catch { current[setting.settingKey] = null; }
    return current;
  }, {});
}

export async function upsertAppSetting(settingKey: string, value: unknown, userId: number, changeSummary = "Owner updated this ABCC setting.", sourceVersionId?: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const valueJson = JSON.stringify(value);
  await db.insert(appSettings).values({ settingKey, valueJson, updatedByUserId: userId }).onDuplicateKeyUpdate({
    set: { valueJson, updatedByUserId: userId, updatedAt: new Date() },
  });
  const result = await db.insert(appSettingVersions).values({ settingKey, valueJson, changeSummary, sourceVersionId, appliedByUserId: userId });
  return result;
}

export async function getAppSettingHistory(settingKey?: string) {
  const db = await getDb();
  if (!db) return [];
  return settingKey
    ? db.select().from(appSettingVersions).where(eq(appSettingVersions.settingKey, settingKey)).orderBy(desc(appSettingVersions.createdAt)).limit(24)
    : db.select().from(appSettingVersions).orderBy(desc(appSettingVersions.createdAt)).limit(48);
}

export async function restoreAppSettingVersion(versionId: number, userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [version] = await db.select().from(appSettingVersions).where(eq(appSettingVersions.id, versionId)).limit(1);
  if (!version) throw new Error("Setting version not found");
  const value = JSON.parse(version.valueJson) as unknown;
  await upsertAppSetting(version.settingKey, value, userId, `Restored settings from version ${version.id}.`, version.id);
  return { settingKey: version.settingKey, restoredVersionId: version.id, value };
}

export async function createAccessCodeRecord(input: typeof accessCodes.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(accessCodes).values(input);
  const [created] = await db.select().from(accessCodes).where(eq(accessCodes.codeHash, input.codeHash)).limit(1);
  return created;
}

export async function getAccessCodesForOwner() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(accessCodes).orderBy(desc(accessCodes.createdAt)).limit(50);
}

export async function getOwnerOperationalMetrics() {
  const db = await getDb();
  const empty = {
    accounts: 0,
    albumDrafts: 0,
    publishedReleases: 0,
    releaseEvents: { opens: 0, sharingActions: 0, referredActions: 0 },
    exports: { html: 0, zip: 0 },
    mediaReferences: { audio: 0, artwork: 0 },
    accessCodes: { issued: 0, redemptions: 0, activeTemporaryGrants: 0 },
    paidAccess: { creator: 0, master: 0, lifetime: 0, attentionGrace: 0 },
    subscriptions: { active: 0, paymentAttention: 0 },
    boundaries: {
      storage: "Media totals count stored audio and artwork references only; byte totals are not yet instrumented by the current adapter.",
      exports: "Export totals count only owner-authorized HTML and ZIP export completions; they do not identify listeners or record downloaded file data.",
      payments: "Subscription state reflects stored webhook records, not an independent Stripe reconciliation.",
    },
  };
  if (!db) return empty;

  const now = new Date();
  const [accountRows, albumRows, releaseRows, eventRows, referralRows, exportRows, audioRows, artworkRows, codeRows, redemptionRows, grantRows, entitlementRows, subscriptionRows] = await Promise.all([
    db.select({ total: count() }).from(users),
    db.select({ total: count() }).from(albums),
    db.select({ total: count() }).from(albumReleases).where(eq(albumReleases.status, "published")),
    db.select({ eventType: releaseShareEvents.eventType, total: count() }).from(releaseShareEvents).groupBy(releaseShareEvents.eventType),
    db.select({ total: count() }).from(releaseShareEvents).where(isNotNull(releaseShareEvents.referralCode)),
    db.select({ format: releaseExportEvents.format, total: count() }).from(releaseExportEvents).groupBy(releaseExportEvents.format),
    db.select({ total: count() }).from(tracks).where(isNotNull(tracks.audioUrl)),
    db.select({ total: count() }).from(albums).where(isNotNull(albums.artworkUrl)),
    db.select({ total: count() }).from(accessCodes),
    db.select({ total: count() }).from(accessCodeRedemptions),
    db.select({ total: count() }).from(temporaryAccessGrants).where(gt(temporaryAccessGrants.accessEndsAt, now)),
    db.select({ plan: entitlements.plan, status: entitlements.status, total: count() }).from(entitlements).groupBy(entitlements.plan, entitlements.status),
    db.select({ status: subscriptions.status, total: count() }).from(subscriptions).groupBy(subscriptions.status),
  ]);
  const number = (value: unknown) => Number(value ?? 0);
  const events = eventRows.reduce<Record<string, number>>((current, row) => ({ ...current, [row.eventType]: number(row.total) }), {});
  const exports = exportRows.reduce<Record<string, number>>((current, row) => ({ ...current, [row.format]: number(row.total) }), {});
  const activeAccess = entitlementRows.reduce<Record<string, number>>((current, row) => {
    if (row.status === "active" || row.status === "grace_quiet" || row.status === "grace_attention") current[row.plan] = (current[row.plan] ?? 0) + number(row.total);
    return current;
  }, {});
  const subscriptionCounts = subscriptionRows.reduce<Record<string, number>>((current, row) => ({ ...current, [row.status]: number(row.total) }), {});
  return {
    ...empty,
    accounts: number(accountRows[0]?.total),
    albumDrafts: number(albumRows[0]?.total),
    publishedReleases: number(releaseRows[0]?.total),
    releaseEvents: {
      opens: events.opened ?? 0,
      sharingActions: (events.native_share ?? 0) + (events.web_share ?? 0) + (events.copied_link ?? 0),
      referredActions: number(referralRows[0]?.total),
    },
    exports: { html: exports.html ?? 0, zip: exports.zip ?? 0 },
    mediaReferences: { audio: number(audioRows[0]?.total), artwork: number(artworkRows[0]?.total) },
    accessCodes: {
      issued: number(codeRows[0]?.total),
      redemptions: number(redemptionRows[0]?.total),
      activeTemporaryGrants: number(grantRows[0]?.total),
    },
    paidAccess: {
      creator: activeAccess.creator ?? 0,
      master: activeAccess.master ?? 0,
      lifetime: activeAccess.lifetime ?? 0,
      attentionGrace: entitlementRows.filter((row) => row.status === "grace_attention").reduce((total, row) => total + number(row.total), 0),
    },
    subscriptions: {
      active: (subscriptionCounts.active ?? 0) + (subscriptionCounts.trialing ?? 0),
      paymentAttention: (subscriptionCounts.past_due ?? 0) + (subscriptionCounts.unpaid ?? 0),
    },
  };
}

export async function getIndependentCredentialByEmail(emailNormalized: string) {
  const db = await getDb();
  if (!db) return undefined;
  const [credential] = await db.select().from(independentCredentials).where(eq(independentCredentials.emailNormalized, emailNormalized)).limit(1);
  return credential;
}

export async function getIndependentCredentialByUserId(userId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const [credential] = await db.select().from(independentCredentials).where(eq(independentCredentials.userId, userId)).limit(1);
  return credential;
}

export async function createIndependentCredential(input: typeof independentCredentials.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(independentCredentials).values(input);
  return getIndependentCredentialByUserId(input.userId);
}

export async function recordIndependentLoginFailure(userId: number, failedAttemptCount: number, nextAttemptAt: Date | null) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(independentCredentials).set({ failedAttemptCount, nextAttemptAt }).where(eq(independentCredentials.userId, userId));
}

export async function clearIndependentLoginFailures(userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(independentCredentials).set({ failedAttemptCount: 0, nextAttemptAt: null }).where(eq(independentCredentials.userId, userId));
}

export async function createIndependentSession(input: typeof independentAuthSessions.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(independentAuthSessions).values(input);
}

export async function getIndependentSessionByHash(sessionHash: string) {
  const db = await getDb();
  if (!db) return undefined;
  const [session] = await db.select().from(independentAuthSessions).where(eq(independentAuthSessions.sessionHash, sessionHash)).limit(1);
  return session;
}

export async function revokeIndependentSessionByHash(sessionHash: string) {
  const db = await getDb();
  if (!db) return;
  await db.update(independentAuthSessions).set({ revokedAt: new Date() }).where(and(eq(independentAuthSessions.sessionHash, sessionHash), isNull(independentAuthSessions.revokedAt)));
}

export async function revokeIndependentSessionsForUser(userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(independentAuthSessions).set({ revokedAt: new Date() }).where(and(eq(independentAuthSessions.userId, userId), isNull(independentAuthSessions.revokedAt)));
}

export async function createIndependentVerificationToken(input: typeof independentEmailVerificationTokens.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(independentEmailVerificationTokens).set({ usedAt: new Date() }).where(and(eq(independentEmailVerificationTokens.userId, input.userId), isNull(independentEmailVerificationTokens.usedAt)));
  await db.insert(independentEmailVerificationTokens).values(input);
}

export async function consumeIndependentVerificationToken(tokenHash: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.transaction(async (tx) => {
    const [token] = await tx.select().from(independentEmailVerificationTokens).where(eq(independentEmailVerificationTokens.tokenHash, tokenHash)).limit(1).for("update");
    if (!token || token.usedAt || token.expiresAt <= new Date()) return undefined;
    const now = new Date();
    await tx.update(independentEmailVerificationTokens).set({ usedAt: now }).where(eq(independentEmailVerificationTokens.id, token.id));
    await tx.update(independentCredentials).set({ emailVerifiedAt: now }).where(eq(independentCredentials.userId, token.userId));
    return token;
  });
}

export async function createIndependentPinResetToken(input: typeof independentPinResetTokens.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(independentPinResetTokens).set({ usedAt: new Date() }).where(and(eq(independentPinResetTokens.userId, input.userId), isNull(independentPinResetTokens.usedAt)));
  await db.insert(independentPinResetTokens).values(input);
}

export async function resetIndependentPinFromToken(input: { tokenHash: string; pinHash: string; pinSalt: string }) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.transaction(async (tx) => {
    const [token] = await tx.select().from(independentPinResetTokens).where(eq(independentPinResetTokens.tokenHash, input.tokenHash)).limit(1).for("update");
    if (!token || token.usedAt || token.expiresAt <= new Date()) return undefined;
    const now = new Date();
    await tx.update(independentPinResetTokens).set({ usedAt: now }).where(eq(independentPinResetTokens.id, token.id));
    await tx.update(independentCredentials).set({ pinHash: input.pinHash, pinSalt: input.pinSalt, pinChangedAt: now, failedAttemptCount: 0, nextAttemptAt: null }).where(eq(independentCredentials.userId, token.userId));
    await tx.update(independentAuthSessions).set({ revokedAt: now }).where(and(eq(independentAuthSessions.userId, token.userId), isNull(independentAuthSessions.revokedAt)));
    return token;
  });
}

export async function recordIndependentAuthSecurityEvent(input: { userId?: number; eventType: string; metadata?: Record<string, string | number | boolean> }) {
  const db = await getDb();
  if (!db) return;
  await db.insert(independentAuthSecurityEvents).values({ userId: input.userId ?? null, eventType: input.eventType.slice(0, 64), metadataJson: input.metadata ? JSON.stringify(input.metadata) : null });
}

export async function getAccessCodeByHash(codeHash: string) {
  const db = await getDb();
  if (!db) return undefined;
  const [code] = await db.select().from(accessCodes).where(eq(accessCodes.codeHash, codeHash)).limit(1);
  return code;
}

export async function getAccessCodeRedemption(codeId: number, userId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const [redemption] = await db.select().from(accessCodeRedemptions).where(and(eq(accessCodeRedemptions.accessCodeId, codeId), eq(accessCodeRedemptions.userId, userId))).limit(1);
  return redemption;
}

export async function redeemAccessCodeRecord(codeId: number, userId: number, plan: "creator" | "master", accessEndsAt: Date) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.transaction(async (tx) => {
    const [code] = await tx.select().from(accessCodes).where(eq(accessCodes.id, codeId)).limit(1).for("update");
    if (!code || !code.active || code.usedCount >= code.maxUses) throw new Error("This access code is no longer available.");
    const [existingRedemption] = await tx.select().from(accessCodeRedemptions).where(and(eq(accessCodeRedemptions.accessCodeId, codeId), eq(accessCodeRedemptions.userId, userId))).limit(1);
    if (existingRedemption) throw new Error("This access code has already been used by this account.");
    await tx.insert(accessCodeRedemptions).values({ accessCodeId: codeId, userId, accessEndsAt });
    const [redemption] = await tx.select().from(accessCodeRedemptions).where(and(eq(accessCodeRedemptions.accessCodeId, codeId), eq(accessCodeRedemptions.userId, userId))).limit(1);
    if (!redemption) throw new Error("This access code could not be redeemed.");
    await tx.insert(temporaryAccessGrants).values({ userId, accessCodeRedemptionId: redemption.id, plan, accessEndsAt });
    await tx.update(accessCodes).set({ usedCount: code.usedCount + 1 }).where(eq(accessCodes.id, codeId));
    return code;
  });
}

export async function getAccessCodeById(codeId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const [code] = await db.select().from(accessCodes).where(eq(accessCodes.id, codeId)).limit(1);
  return code;
}

export async function hasProcessedStripeEvent(eventId: string) {
  const db = await getDb();
  if (!db) return false;
  const rows = await db.select().from(processedStripeEvents).where(eq(processedStripeEvents.eventId, eventId)).limit(1);
  return rows.length > 0;
}

export async function markStripeEventProcessed(eventId: string, type: string) {
  const db = await getDb();
  if (!db) return;
  await db.insert(processedStripeEvents).values({ eventId, type }).onDuplicateKeyUpdate({ set: { type } });
}
