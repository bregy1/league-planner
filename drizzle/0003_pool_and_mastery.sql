CREATE TABLE `mastery` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`account_id` text NOT NULL,
	`champion_id` integer NOT NULL,
	`points` integer NOT NULL,
	FOREIGN KEY (`account_id`) REFERENCES `account`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `mastery_account_champion` ON `mastery` (`account_id`,`champion_id`);--> statement-breakpoint
CREATE TABLE `pool_entry` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`champion_id` integer NOT NULL,
	`status` text,
	`rating` integer,
	`goal` integer,
	`note` text NOT NULL,
	`planned_at` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `pool_entry_champion_id_unique` ON `pool_entry` (`champion_id`);--> statement-breakpoint
ALTER TABLE `account` ADD `mastery_at` integer;