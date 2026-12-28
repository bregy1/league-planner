CREATE TABLE `champion_stat` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`role` text NOT NULL,
	`champion_id` integer NOT NULL,
	`games` integer NOT NULL,
	`wins` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `champion_stat_role` ON `champion_stat` (`role`,`champion_id`);--> statement-breakpoint
CREATE TABLE `matchup_note` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`champion_id` integer NOT NULL,
	`opponent_id` integer NOT NULL,
	`mark` text,
	`note` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `matchup_note_pair` ON `matchup_note` (`champion_id`,`opponent_id`);--> statement-breakpoint
CREATE TABLE `matchup_stat` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`source` text NOT NULL,
	`champion_id` integer NOT NULL,
	`role` text NOT NULL,
	`opponent_id` integer NOT NULL,
	`games` integer NOT NULL,
	`edge` real NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `matchup_stat_pair` ON `matchup_stat` (`source`,`champion_id`,`role`,`opponent_id`);--> statement-breakpoint
CREATE TABLE `public_load` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`source` text NOT NULL,
	`champion_id` integer NOT NULL,
	`role` text NOT NULL,
	`asked_at` integer NOT NULL,
	`loaded_at` integer,
	`patch` text,
	`games` integer NOT NULL,
	`missing` integer NOT NULL,
	`newer_since` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `public_load_what` ON `public_load` (`source`,`champion_id`,`role`);