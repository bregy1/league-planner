CREATE TABLE `account` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`name` text NOT NULL,
	`tag` text NOT NULL,
	`region` text NOT NULL,
	`puuid` text,
	`position` integer NOT NULL,
	`selected` integer NOT NULL,
	`not_found` integer NOT NULL,
	`tier` text,
	`division` text,
	`points` integer,
	`checked_at` integer,
	`name_checked_at` integer,
	`removed_at` integer
);
--> statement-breakpoint
CREATE TABLE `champion` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`riot_id` integer NOT NULL,
	`key` text NOT NULL,
	`name` text NOT NULL,
	`version` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `champion_riot_id_unique` ON `champion` (`riot_id`);--> statement-breakpoint
CREATE TABLE `match_player` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`match_id` text NOT NULL,
	`account_id` text,
	`number` integer NOT NULL,
	`side` integer NOT NULL,
	`role` text,
	`champion_id` integer NOT NULL,
	`champion_name` text NOT NULL,
	`win` integer NOT NULL,
	`kills` integer NOT NULL,
	`deaths` integer NOT NULL,
	`assists` integer NOT NULL,
	`cs` integer NOT NULL,
	`vision` integer NOT NULL,
	FOREIGN KEY (`match_id`) REFERENCES `match`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`account_id`) REFERENCES `account`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `match_player_number` ON `match_player` (`match_id`,`number`);--> statement-breakpoint
CREATE INDEX `match_player_account` ON `match_player` (`account_id`);--> statement-breakpoint
CREATE TABLE `match_raw` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`match_id` text NOT NULL,
	`body` blob NOT NULL,
	FOREIGN KEY (`match_id`) REFERENCES `match`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `match_raw_match_id_unique` ON `match_raw` (`match_id`);--> statement-breakpoint
CREATE TABLE `sync_job` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`riot_match_id` text NOT NULL,
	`account_id` text NOT NULL,
	`tries` integer NOT NULL,
	FOREIGN KEY (`account_id`) REFERENCES `account`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sync_job_match_account` ON `sync_job` (`riot_match_id`,`account_id`);--> statement-breakpoint
ALTER TABLE `match` ADD `queue_id` integer NOT NULL;--> statement-breakpoint
ALTER TABLE `match` ADD `started_at` integer NOT NULL;--> statement-breakpoint
ALTER TABLE `match` ADD `seconds` integer NOT NULL;--> statement-breakpoint
ALTER TABLE `match` ADD `patch` text NOT NULL;--> statement-breakpoint
ALTER TABLE `match` ADD `outcome` text NOT NULL;--> statement-breakpoint
ALTER TABLE `source_state` ADD `version_at` integer;