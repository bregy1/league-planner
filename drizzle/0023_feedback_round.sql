CREATE TABLE `champion_tier` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`patch` text NOT NULL,
	`role` text NOT NULL,
	`champion_id` integer NOT NULL,
	`tier` integer NOT NULL,
	`rank` integer NOT NULL,
	`rank_before` integer,
	`games` integer NOT NULL,
	`wins` integer NOT NULL,
	`pick_rate` real NOT NULL,
	`ban_rate` real NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `champion_tier_what` ON `champion_tier` (`patch`,`role`,`champion_id`);--> statement-breakpoint
CREATE TABLE `lane_pair` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`champion_id` integer NOT NULL,
	`role` text NOT NULL,
	`opponent_id` integer NOT NULL,
	`games` integer NOT NULL,
	`gold` real,
	`cs` real,
	`xp` real
);
--> statement-breakpoint
CREATE UNIQUE INDEX `lane_pair_what` ON `lane_pair` (`champion_id`,`role`,`opponent_id`);--> statement-breakpoint
CREATE TABLE `lane_pair_load` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`champion_id` integer NOT NULL,
	`role` text NOT NULL,
	`asked_at` integer NOT NULL,
	`loaded_at` integer,
	`patch` text,
	`elo` text,
	`page` text,
	`missing` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `lane_pair_load_what` ON `lane_pair_load` (`champion_id`,`role`);--> statement-breakpoint
CREATE TABLE `past_rank` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`account_id` text NOT NULL,
	`year` integer NOT NULL,
	`tier` text,
	`division` text,
	`points` integer,
	`peak_tier` text,
	`peak_division` text,
	`peak_points` integer,
	`peak_at` integer,
	FOREIGN KEY (`account_id`) REFERENCES `account`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `past_rank_account_year` ON `past_rank` (`account_id`,`year`);--> statement-breakpoint
CREATE TABLE `patch_pair` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`patch` text NOT NULL,
	`champion_id` integer NOT NULL,
	`role` text NOT NULL,
	`partner_id` integer NOT NULL,
	`partner_role` text NOT NULL,
	`games` integer NOT NULL,
	`wins` integer NOT NULL,
	`together` real NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `patch_pair_what` ON `patch_pair` (`patch`,`champion_id`,`role`,`partner_id`,`partner_role`);--> statement-breakpoint
CREATE TABLE `setting` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
ALTER TABLE `account` ADD `normals_wanted` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `account` ADD `normals_end` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `account` ADD `past_asked_at` integer;--> statement-breakpoint
ALTER TABLE `account` ADD `past_loaded_at` integer;--> statement-breakpoint
ALTER TABLE `ai_analysis` ADD `model` text;--> statement-breakpoint
ALTER TABLE `match_player` ADD `place` integer;--> statement-breakpoint
ALTER TABLE `sync_job` ADD `normal` integer DEFAULT false NOT NULL;