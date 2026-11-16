CREATE TABLE `releaseExportEvents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`releaseId` int NOT NULL,
	`format` enum('html','zip') NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `releaseExportEvents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `releaseExportEvents` ADD CONSTRAINT `releaseExportEvents_releaseId_albumReleases_id_fk` FOREIGN KEY (`releaseId`) REFERENCES `albumReleases`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `release_export_events_release_time_idx` ON `releaseExportEvents` (`releaseId`,`createdAt`);