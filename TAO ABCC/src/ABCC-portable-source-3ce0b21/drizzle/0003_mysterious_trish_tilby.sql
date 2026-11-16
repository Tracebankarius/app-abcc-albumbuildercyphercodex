CREATE TABLE `albumReleases` (
	`id` int AUTO_INCREMENT NOT NULL,
	`albumId` int NOT NULL,
	`version` int NOT NULL DEFAULT 1,
	`status` enum('draft','published','archived') NOT NULL DEFAULT 'draft',
	`slug` varchar(128) NOT NULL,
	`manifestHash` varchar(128),
	`exportedAt` timestamp,
	`publishedAt` timestamp,
	`lockedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `albumReleases_id` PRIMARY KEY(`id`),
	CONSTRAINT `albumReleases_slug_unique` UNIQUE(`slug`),
	CONSTRAINT `album_release_version_unique` UNIQUE(`albumId`,`version`)
);
--> statement-breakpoint
CREATE TABLE `entitlements` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`plan` enum('free','creator','master','lifetime') NOT NULL DEFAULT 'free',
	`status` enum('active','grace_quiet','grace_attention','expired','canceled') NOT NULL DEFAULT 'active',
	`source` enum('system','stripe','access_code','manual') NOT NULL DEFAULT 'system',
	`albumAllowance` int NOT NULL DEFAULT 10,
	`watermarkRemoved` boolean NOT NULL DEFAULT false,
	`renewalAnchorAt` timestamp,
	`graceEndsAt` timestamp,
	`expiresAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `entitlements_id` PRIMARY KEY(`id`),
	CONSTRAINT `entitlements_user_unique` UNIQUE(`userId`)
);
--> statement-breakpoint
ALTER TABLE `albumReleases` ADD CONSTRAINT `albumReleases_albumId_albums_id_fk` FOREIGN KEY (`albumId`) REFERENCES `albums`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `entitlements` ADD CONSTRAINT `entitlements_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;