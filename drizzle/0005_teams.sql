CREATE TABLE `team` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`kind` text NOT NULL,
	`name` text NOT NULL,
	`league` text,
	`match_day` text,
	`kept` integer NOT NULL,
	`looked_at` integer,
	`renewed_at` integer
);
--> statement-breakpoint
CREATE TABLE `team_account` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`player_id` text NOT NULL,
	`account_id` text NOT NULL,
	`position` integer NOT NULL,
	FOREIGN KEY (`player_id`) REFERENCES `team_player`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`account_id`) REFERENCES `account`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `team_account_pair` ON `team_account` (`player_id`,`account_id`);--> statement-breakpoint
CREATE INDEX `team_account_account` ON `team_account` (`account_id`);--> statement-breakpoint
CREATE TABLE `team_player` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`team_id` text NOT NULL,
	`name` text NOT NULL,
	`role` text,
	`substitute` integer NOT NULL,
	`position` integer NOT NULL,
	`me` integer NOT NULL,
	FOREIGN KEY (`team_id`) REFERENCES `team`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `team_player_team` ON `team_player` (`team_id`);--> statement-breakpoint
ALTER TABLE `account` ADD `own` integer DEFAULT true NOT NULL;