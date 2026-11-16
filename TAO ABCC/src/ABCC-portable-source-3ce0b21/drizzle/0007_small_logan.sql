CREATE TABLE `releaseShareEvents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`releaseId` int NOT NULL,
	`referralCode` varchar(80),
	`eventType` enum('opened','native_share','web_share','copied_link') NOT NULL,
	`channel` varchar(48),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `releaseShareEvents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `releaseShareEvents` ADD CONSTRAINT `releaseShareEvents_releaseId_albumReleases_id_fk` FOREIGN KEY (`releaseId`) REFERENCES `albumReleases`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `release_share_events_release_idx` ON `releaseShareEvents` (`releaseId`);--> statement-breakpoint
CREATE INDEX `release_share_events_referral_idx` ON `releaseShareEvents` (`referralCode`);