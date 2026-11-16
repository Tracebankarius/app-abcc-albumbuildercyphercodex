CREATE TABLE `temporaryAccessGrants` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`accessCodeRedemptionId` int NOT NULL,
	`plan` enum('creator','master') NOT NULL,
	`accessEndsAt` timestamp NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `temporaryAccessGrants_id` PRIMARY KEY(`id`),
	CONSTRAINT `temporaryAccessGrants_accessCodeRedemptionId_unique` UNIQUE(`accessCodeRedemptionId`)
);
--> statement-breakpoint
ALTER TABLE `temporaryAccessGrants` ADD CONSTRAINT `tag_user_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `temporaryAccessGrants` ADD CONSTRAINT `tag_redemption_fk` FOREIGN KEY (`accessCodeRedemptionId`) REFERENCES `accessCodeRedemptions`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `temporary_access_grants_user_expiry_idx` ON `temporaryAccessGrants` (`userId`,`accessEndsAt`);
