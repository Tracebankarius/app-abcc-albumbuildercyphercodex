import { boolean, index, int, mysqlEnum, mysqlTable, text, timestamp, uniqueIndex, varchar } from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
  accountName: varchar("accountName", { length: 256 }).unique(),
  totalShares: int("totalShares").default(0).notNull(),
  /** @deprecated Legacy Cat/Dog-era archive field retained during ABCC consolidation. */
  earnedAnimalNames: int("earnedAnimalNames").default(0).notNull(),
  /** @deprecated Legacy slot system; ABCC plan limits live in entitlements. */
  currentSlots: int("currentSlots").default(10).notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * Independent ABCC sign-in material. This table deliberately links to the
 * existing numeric user ID so email/PIN cutover never duplicates creator
 * albums, releases, entitlements, or owner permissions. The raw PIN never
 * appears here: only a salted, peppered server-side KDF result may be stored.
 */
export const independentCredentials = mysqlTable("independentCredentials", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().references(() => users.id).unique(),
  emailNormalized: varchar("emailNormalized", { length: 320 }).notNull().unique(),
  emailVerifiedAt: timestamp("emailVerifiedAt"),
  pinHash: varchar("pinHash", { length: 255 }).notNull(),
  pinSalt: varchar("pinSalt", { length: 255 }).notNull(),
  pinChangedAt: timestamp("pinChangedAt").defaultNow().notNull(),
  failedAttemptCount: int("failedAttemptCount").default(0).notNull(),
  nextAttemptAt: timestamp("nextAttemptAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

/** Opaque independent-session identifiers are stored only as hashes. */
export const independentAuthSessions = mysqlTable("independentAuthSessions", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().references(() => users.id),
  sessionHash: varchar("sessionHash", { length: 128 }).notNull().unique(),
  expiresAt: timestamp("expiresAt").notNull(),
  lastSeenAt: timestamp("lastSeenAt").defaultNow().notNull(),
  revokedAt: timestamp("revokedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [index("independent_auth_sessions_user_expiry_idx").on(table.userId, table.expiresAt)]);

/** Verification links use a random single-use token; its plaintext is never persisted. */
export const independentEmailVerificationTokens = mysqlTable("independentEmailVerificationTokens", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().references(() => users.id),
  tokenHash: varchar("tokenHash", { length: 128 }).notNull().unique(),
  expiresAt: timestamp("expiresAt").notNull(),
  usedAt: timestamp("usedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [index("independent_verify_tokens_user_expiry_idx").on(table.userId, table.expiresAt)]);

/** PIN reset links use the same random, single-use, hashed-token pattern. */
export const independentPinResetTokens = mysqlTable("independentPinResetTokens", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().references(() => users.id),
  tokenHash: varchar("tokenHash", { length: 128 }).notNull().unique(),
  expiresAt: timestamp("expiresAt").notNull(),
  usedAt: timestamp("usedAt"),
  requestedAt: timestamp("requestedAt").defaultNow().notNull(),
}, (table) => [index("independent_pin_reset_user_expiry_idx").on(table.userId, table.expiresAt)]);

/** Minimal event trail for throttling/diagnosis; it never stores credentials, raw tokens, or full IP addresses. */
export const independentAuthSecurityEvents = mysqlTable("independentAuthSecurityEvents", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").references(() => users.id),
  eventType: varchar("eventType", { length: 64 }).notNull(),
  metadataJson: text("metadataJson"),
  occurredAt: timestamp("occurredAt").defaultNow().notNull(),
}, (table) => [index("independent_auth_events_user_time_idx").on(table.userId, table.occurredAt)]);

export const artists = mysqlTable("artists", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().references(() => users.id),
  name: varchar("name", { length: 256 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Artist = typeof artists.$inferSelect;
export type InsertArtist = typeof artists.$inferInsert;

export const albums = mysqlTable("albums", {
  id: int("id").autoincrement().primaryKey(),
  artistId: int("artistId").notNull().references(() => artists.id),
  title: varchar("title", { length: 256 }).notNull(),
  artworkUrl: text("artworkUrl"),
  description: text("description"),
  socialMediaImage: text("socialMediaImage"),
  socialMediaText: text("socialMediaText"),
  /** Creator-editable release information such as genre, year, credits, and external links. */
  metadataJson: text("metadataJson"),
  /** Creator-editable visual layer configuration used by hosted and portable release renderers. */
  presentationJson: text("presentationJson"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Album = typeof albums.$inferSelect;
export type InsertAlbum = typeof albums.$inferInsert;

export const tracks = mysqlTable("tracks", {
  id: int("id").autoincrement().primaryKey(),
  albumId: int("albumId").notNull().references(() => albums.id),
  title: varchar("title", { length: 256 }).notNull(),
  audioUrl: text("audioUrl"),
  lyrics: text("lyrics"),
  notes: text("notes"),
  filmClipUrl: text("filmClipUrl"),
  durationSeconds: int("durationSeconds"),
  /** Creator-editable source/provenance and musical metadata for the current draft. */
  metadataJson: text("metadataJson"),
  /** A playful hidden bonus item. It is not DRM and is omitted from the default visible track list. */
  isSecret: boolean("isSecret").default(false).notNull(),
  trackNumber: int("trackNumber").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Track = typeof tracks.$inferSelect;
export type InsertTrack = typeof tracks.$inferInsert;

export const shares = mysqlTable("shares", {
  id: int("id").autoincrement().primaryKey(),
  referrerId: int("referrerId").notNull().references(() => users.id),
  referredUserId: int("referredUserId").references(() => users.id),
  albumId: int("albumId").references(() => albums.id),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
  isSuccessful: boolean("isSuccessful").default(false).notNull(),
});

export type Share = typeof shares.$inferSelect;
export type InsertShare = typeof shares.$inferInsert;

/** @deprecated Legacy Cat/Dog data archive. Not shown in the ABCC customer experience. */
export const animalNames = mysqlTable("animalNames", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().references(() => users.id),
  name: varchar("name", { length: 50 }).notNull(),
  type: mysqlEnum("type", ["cat", "dog"]).notNull(),
  imageUrl: text("imageUrl"),
  brandLink: text("brandLink"),
  isBranded: boolean("isBranded").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type AnimalName = typeof animalNames.$inferSelect;
export type InsertAnimalName = typeof animalNames.$inferInsert;

/** @deprecated Retained for existing Stripe records while entitlements become canonical. */
export const subscriptions = mysqlTable("subscriptions", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().references(() => users.id),
  stripeCustomerId: varchar("stripeCustomerId", { length: 256 }).notNull().unique(),
  stripeSubscriptionId: varchar("stripeSubscriptionId", { length: 256 }).notNull().unique(),
  status: mysqlEnum("status", ["active", "canceled", "past_due", "unpaid", "trialing"]).default("active").notNull(),
  currentPeriodStart: timestamp("currentPeriodStart"),
  currentPeriodEnd: timestamp("currentPeriodEnd"),
  canceledAt: timestamp("canceledAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Subscription = typeof subscriptions.$inferSelect;
export type InsertSubscription = typeof subscriptions.$inferInsert;

/**
 * Canonical ABCC access record. It separates plan access from a particular
 * payment processor, which keeps Free, annual, lifetime, and access-code
 * entitlements consistent.
 */
export const entitlements = mysqlTable("entitlements", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().references(() => users.id),
  plan: mysqlEnum("plan", ["free", "creator", "master", "lifetime"]).notNull().default("free"),
  status: mysqlEnum("status", ["active", "grace_quiet", "grace_attention", "expired", "canceled"]).notNull().default("active"),
  source: mysqlEnum("source", ["system", "stripe", "access_code", "manual"]).notNull().default("system"),
  albumAllowance: int("albumAllowance").notNull().default(10),
  unlimitedAlbums: boolean("unlimitedAlbums").notNull().default(false),
  watermarkRemoved: boolean("watermarkRemoved").notNull().default(false),
  renewalAnchorAt: timestamp("renewalAnchorAt"),
  graceEndsAt: timestamp("graceEndsAt"),
  expiresAt: timestamp("expiresAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => [uniqueIndex("entitlements_user_unique").on(table.userId)]);

export type Entitlement = typeof entitlements.$inferSelect;
export type InsertEntitlement = typeof entitlements.$inferInsert;

/** A release is an immutable, versioned public edition of an editable album draft. */
export const albumReleases = mysqlTable("albumReleases", {
  id: int("id").autoincrement().primaryKey(),
  albumId: int("albumId").notNull().references(() => albums.id),
  version: int("version").notNull().default(1),
  status: mysqlEnum("status", ["draft", "published", "archived"]).notNull().default("draft"),
  slug: varchar("slug", { length: 128 }).notNull().unique(),
  manifestJson: text("manifestJson"),
  manifestHash: varchar("manifestHash", { length: 128 }),
  exportedAt: timestamp("exportedAt"),
  publishedAt: timestamp("publishedAt"),
  lockedAt: timestamp("lockedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (table) => [uniqueIndex("album_release_version_unique").on(table.albumId, table.version)]);

export type AlbumRelease = typeof albumReleases.$inferSelect;
export type InsertAlbumRelease = typeof albumReleases.$inferInsert;

/**
 * Privacy-conscious release interaction records. These capture event totals and
 * optional referral codes, not listener accounts, device fingerprints, or IPs.
 */
export const releaseShareEvents = mysqlTable("releaseShareEvents", {
  id: int("id").autoincrement().primaryKey(),
  releaseId: int("releaseId").notNull().references(() => albumReleases.id),
  referralCode: varchar("referralCode", { length: 80 }),
  eventType: mysqlEnum("eventType", ["opened", "native_share", "web_share", "copied_link"]).notNull(),
  channel: varchar("channel", { length: 48 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [
  index("release_share_events_release_idx").on(table.releaseId),
  index("release_share_events_referral_idx").on(table.referralCode),
]);

export type ReleaseShareEvent = typeof releaseShareEvents.$inferSelect;

/** Owner-authorized export totals. These events deliberately contain no listener,
 * device, downloaded bytes, or media content—only the immutable release and format. */
export const releaseExportEvents = mysqlTable("releaseExportEvents", {
  id: int("id").autoincrement().primaryKey(),
  releaseId: int("releaseId").notNull().references(() => albumReleases.id),
  format: mysqlEnum("format", ["html", "zip"]).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [index("release_export_events_release_time_idx").on(table.releaseId, table.createdAt)]);

export type ReleaseExportEvent = typeof releaseExportEvents.$inferSelect;

/** Owner-controlled application settings. Values are JSON so the control centre
 * can evolve without scattering configuration across source files. */
export const appSettings = mysqlTable("appSettings", {
  id: int("id").autoincrement().primaryKey(),
  settingKey: varchar("settingKey", { length: 96 }).notNull().unique(),
  valueJson: text("valueJson").notNull(),
  updatedByUserId: int("updatedByUserId").references(() => users.id),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type AppSetting = typeof appSettings.$inferSelect;

/** Append-only history of owner setting applications and rollbacks. It never
 * touches published release manifests, which remain a separate immutable record. */
export const appSettingVersions = mysqlTable("appSettingVersions", {
  id: int("id").autoincrement().primaryKey(),
  settingKey: varchar("settingKey", { length: 96 }).notNull(),
  valueJson: text("valueJson").notNull(),
  changeSummary: varchar("changeSummary", { length: 512 }).notNull(),
  sourceVersionId: int("sourceVersionId"),
  appliedByUserId: int("appliedByUserId").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [index("app_setting_versions_key_created_idx").on(table.settingKey, table.createdAt)]);

export type AppSettingVersion = typeof appSettingVersions.$inferSelect;

/** Owner-issued temporary access. The human-readable code is shown only at
 * creation time; the database stores its SHA-256 hash and a safe short hint. */
export const accessCodes = mysqlTable("accessCodes", {
  id: int("id").autoincrement().primaryKey(),
  codeHash: varchar("codeHash", { length: 128 }).notNull().unique(),
  codeHint: varchar("codeHint", { length: 12 }).notNull(),
  plan: mysqlEnum("plan", ["creator", "master"]).notNull().default("master"),
  durationHours: int("durationHours").notNull(),
  maxUses: int("maxUses").notNull().default(1),
  usedCount: int("usedCount").notNull().default(0),
  expiresAt: timestamp("expiresAt"),
  active: boolean("active").notNull().default(true),
  createdByUserId: int("createdByUserId").references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [index("access_codes_active_expiry_idx").on(table.active, table.expiresAt)]);

export const accessCodeRedemptions = mysqlTable("accessCodeRedemptions", {
  id: int("id").autoincrement().primaryKey(),
  accessCodeId: int("accessCodeId").notNull().references(() => accessCodes.id),
  userId: int("userId").notNull().references(() => users.id),
  redeemedAt: timestamp("redeemedAt").defaultNow().notNull(),
  accessEndsAt: timestamp("accessEndsAt").notNull(),
}, (table) => [uniqueIndex("access_code_redemption_unique").on(table.accessCodeId, table.userId), index("access_code_redemption_user_idx").on(table.userId)]);

/** Temporary access-code grants remain distinct from a purchased entitlement.
 * This lets a short-term trial upgrade access temporarily without overwriting
 * a Creator, Master, or Lifetime purchase record. */
export const temporaryAccessGrants = mysqlTable("temporaryAccessGrants", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().references(() => users.id),
  accessCodeRedemptionId: int("accessCodeRedemptionId").notNull().references(() => accessCodeRedemptions.id).unique(),
  plan: mysqlEnum("plan", ["creator", "master"]).notNull(),
  accessEndsAt: timestamp("accessEndsAt").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (table) => [index("temporary_access_grants_user_expiry_idx").on(table.userId, table.accessEndsAt)]);

export type TemporaryAccessGrant = typeof temporaryAccessGrants.$inferSelect;

/** Stripe event ids already applied, so webhook retries/replays are no-ops. */
export const processedStripeEvents = mysqlTable("processedStripeEvents", {
  eventId: varchar("eventId", { length: 255 }).primaryKey(),
  type: varchar("type", { length: 128 }).notNull(),
  processedAt: timestamp("processedAt").defaultNow().notNull(),
});
