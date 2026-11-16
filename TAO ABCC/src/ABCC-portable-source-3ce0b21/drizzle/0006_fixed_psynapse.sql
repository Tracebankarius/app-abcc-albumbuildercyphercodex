ALTER TABLE `albums` ADD `metadataJson` text;--> statement-breakpoint
ALTER TABLE `albums` ADD `metadataJson` text;--> statement-breakpoint
ALTER TABLE `albums` ADD `presentationJson` text;--> statement-breakpoint
ALTER TABLE `tracks` ADD `durationSeconds` int;--> statement-breakpoint
ALTER TABLE `tracks` ADD `metadataJson` text;--> statement-breakpoint
ALTER TABLE `tracks` ADD `isSecret` boolean DEFAULT false NOT NULL;
