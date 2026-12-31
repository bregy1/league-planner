CREATE TABLE `lane_stat` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`champion_id` integer NOT NULL,
	`role` text NOT NULL,
	`games` integer NOT NULL,
	`won` integer NOT NULL,
	`lost` integer NOT NULL,
	`ahead` real NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `lane_stat_champion` ON `lane_stat` (`champion_id`,`role`);--> statement-breakpoint
ALTER TABLE `match` ADD `lane_counted` integer DEFAULT false NOT NULL;