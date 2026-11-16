CREATE TABLE `appSettingVersions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`settingKey` varchar(96) NOT NULL,
	`valueJson` text NOT NULL,
	`changeSummary` varchar(512) NOT NULL,
	`sourceVersionId` int,
	`appliedByUserId` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `appSettingVersions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `appSettingVersions` ADD CONSTRAINT `appSettingVersions_appliedByUserId_users_id_fk` FOREIGN KEY (`appliedByUserId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `app_setting_versions_key_created_idx` ON `appSettingVersions` (`settingKey`,`createdAt`);