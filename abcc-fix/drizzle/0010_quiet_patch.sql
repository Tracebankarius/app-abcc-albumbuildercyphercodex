CREATE TABLE `accessCodeRedemptions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`accessCodeId` int NOT NULL,
	`userId` int NOT NULL,
	`redeemedAt` timestamp NOT NULL DEFAULT (now()),
	`accessEndsAt` timestamp NOT NULL,
	CONSTRAINT `accessCodeRedemptions_id` PRIMARY KEY(`id`),
	CONSTRAINT `access_code_redemption_unique` UNIQUE(`accessCodeId`,`userId`)
);
--> statement-breakpoint
CREATE TABLE `accessCodes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`codeHash` varchar(128) NOT NULL,
	`codeHint` varchar(12) NOT NULL,
	`plan` enum('creator','master') NOT NULL DEFAULT 'master',
	`durationHours` int NOT NULL,
	`maxUses` int NOT NULL DEFAULT 1,
	`usedCount` int NOT NULL DEFAULT 0,
	`expiresAt` timestamp,
	`active` boolean NOT NULL DEFAULT true,
	`createdByUserId` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `accessCodes_id` PRIMARY KEY(`id`),
	CONSTRAINT `accessCodes_codeHash_unique` UNIQUE(`codeHash`)
);
--> statement-breakpoint
ALTER TABLE `accessCodeRedemptions` ADD CONSTRAINT `accessCodeRedemptions_accessCodeId_accessCodes_id_fk` FOREIGN KEY (`accessCodeId`) REFERENCES `accessCodes`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `accessCodeRedemptions` ADD CONSTRAINT `accessCodeRedemptions_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `accessCodes` ADD CONSTRAINT `accessCodes_createdByUserId_users_id_fk` FOREIGN KEY (`createdByUserId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `access_code_redemption_user_idx` ON `accessCodeRedemptions` (`userId`);--> statement-breakpoint
CREATE INDEX `access_codes_active_expiry_idx` ON `accessCodes` (`active`,`expiresAt`);