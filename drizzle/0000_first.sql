CREATE TABLE `match` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`riot_id` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `match_riot_id_unique` ON `match` (`riot_id`);--> statement-breakpoint
CREATE TABLE `source_state` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`source` text NOT NULL,
	`last_success_at` integer,
	`last_error_at` integer,
	`last_error` text,
	`version` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `source_state_source_unique` ON `source_state` (`source`);