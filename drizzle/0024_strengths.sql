CREATE TABLE `match_kills` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`match_id` text NOT NULL,
	`state` text NOT NULL,
	`tries` integer DEFAULT 0 NOT NULL,
	`early` text,
	`body` blob,
	FOREIGN KEY (`match_id`) REFERENCES `match`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `match_kills_match_id_unique` ON `match_kills` (`match_id`);--> statement-breakpoint
CREATE TABLE `match_measure` (
	`match_id` text NOT NULL,
	`number` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`opponent_number` integer NOT NULL,
	`lane_won` real,
	`early_takedowns` real,
	`cs_10` real,
	`solo_kills` real,
	`cs` real,
	`vision` real,
	`control_wards` real,
	`wards_cleared` real,
	`deaths` real,
	`kill_share` real,
	PRIMARY KEY(`match_id`, `number`),
	FOREIGN KEY (`match_id`) REFERENCES `match`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
ALTER TABLE `match` ADD `measured` integer DEFAULT false NOT NULL;