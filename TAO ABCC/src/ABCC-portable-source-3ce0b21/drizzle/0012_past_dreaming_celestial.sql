CREATE TABLE `independentAuthSecurityEvents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int,
	`eventType` varchar(64) NOT NULL,
	`metadataJson` text,
	`occurredAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `independentAuthSecurityEvents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `independentAuthSessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`sessionHash` varchar(128) NOT NULL,
	`expiresAt` timestamp NOT NULL,
	`lastSeenAt` timestamp NOT NULL DEFAULT (now()),
	`revokedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `independentAuthSessions_id` PRIMARY KEY(`id`),
	CONSTRAINT `independentAuthSessions_sessionHash_unique` UNIQUE(`sessionHash`)
);
--> statement-breakpoint
CREATE TABLE `independentCredentials` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`emailNormalized` varchar(320) NOT NULL,
	`emailVerifiedAt` timestamp,
	`pinHash` varchar(255) NOT NULL,
	`pinSalt` varchar(255) NOT NULL,
	`pinChangedAt` timestamp NOT NULL DEFAULT (now()),
	`failedAttemptCount` int NOT NULL DEFAULT 0,
	`nextAttemptAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `independentCredentials_id` PRIMARY KEY(`id`),
	CONSTRAINT `independentCredentials_userId_unique` UNIQUE(`userId`),
	CONSTRAINT `independentCredentials_emailNormalized_unique` UNIQUE(`emailNormalized`)
);
--> statement-breakpoint
CREATE TABLE `independentEmailVerificationTokens` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`tokenHash` varchar(128) NOT NULL,
	`expiresAt` timestamp NOT NULL,
	`usedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `independentEmailVerificationTokens_id` PRIMARY KEY(`id`),
	CONSTRAINT `independentEmailVerificationTokens_tokenHash_unique` UNIQUE(`tokenHash`)
);
--> statement-breakpoint
CREATE TABLE `independentPinResetTokens` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`tokenHash` varchar(128) NOT NULL,
	`expiresAt` timestamp NOT NULL,
	`usedAt` timestamp,
	`requestedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `independentPinResetTokens_id` PRIMARY KEY(`id`),
	CONSTRAINT `independentPinResetTokens_tokenHash_unique` UNIQUE(`tokenHash`)
);
--> statement-breakpoint
ALTER TABLE `independentAuthSecurityEvents` ADD CONSTRAINT `independentAuthSecurityEvents_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `independentAuthSessions` ADD CONSTRAINT `independentAuthSessions_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `independentCredentials` ADD CONSTRAINT `independentCredentials_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `independentEmailVerificationTokens` ADD CONSTRAINT `independentEmailVerificationTokens_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `independentPinResetTokens` ADD CONSTRAINT `independentPinResetTokens_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `independent_auth_events_user_time_idx` ON `independentAuthSecurityEvents` (`userId`,`occurredAt`);--> statement-breakpoint
CREATE INDEX `independent_auth_sessions_user_expiry_idx` ON `independentAuthSessions` (`userId`,`expiresAt`);--> statement-breakpoint
CREATE INDEX `independent_verify_tokens_user_expiry_idx` ON `independentEmailVerificationTokens` (`userId`,`expiresAt`);--> statement-breakpoint
CREATE INDEX `independent_pin_reset_user_expiry_idx` ON `independentPinResetTokens` (`userId`,`expiresAt`);