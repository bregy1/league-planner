CREATE TABLE `shared_entry` (
	`kind` text NOT NULL,
	`key` text NOT NULL,
	`value` text NOT NULL,
	`version` integer NOT NULL,
	`deleted` integer NOT NULL,
	`changed_by` text NOT NULL,
	`changed_at` integer NOT NULL,
	`mine` integer NOT NULL,
	`overtaken_by` text,
	`removed_at` integer,
	PRIMARY KEY(`kind`, `key`)
);
--> statement-breakpoint
CREATE TABLE `shared_entry_place` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`database_id` text NOT NULL,
	`player` text,
	`last_player` text,
	`place` text NOT NULL,
	`compared_at` integer
);
