ALTER TABLE `pages` ADD `platformsJson` text DEFAULT ('[]') NOT NULL;--> statement-breakpoint
ALTER TABLE `videos` ADD `platformsJson` text DEFAULT ('[]') NOT NULL;--> statement-breakpoint
ALTER TABLE `pages` DROP COLUMN `platforms`;--> statement-breakpoint
ALTER TABLE `videos` DROP COLUMN `platforms`;