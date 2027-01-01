CREATE TABLE `shared_account` (
	`account_id` text PRIMARY KEY NOT NULL,
	`shared_id` text NOT NULL,
	`place` text DEFAULT '0' NOT NULL,
	`look_at` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `shared_account_shared_id_unique` ON `shared_account` (`shared_id`);--> statement-breakpoint
CREATE TABLE `shared_part` (
	`riot_match_id` text NOT NULL,
	`part` text NOT NULL,
	`broken` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`riot_match_id`, `part`)
);
--> statement-breakpoint
CREATE TABLE `shared_seat` (
	`riot_match_id` text NOT NULL,
	`account_id` text NOT NULL,
	PRIMARY KEY(`riot_match_id`, `account_id`)
);
--> statement-breakpoint
CREATE TABLE `shared_state` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`database_id` text NOT NULL,
	`exchanged_at` integer
);
