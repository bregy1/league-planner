CREATE TABLE `champion_label` (
	`updated_at` integer NOT NULL,
	`champion_id` integer NOT NULL,
	`label` text NOT NULL,
	`value` text NOT NULL,
	PRIMARY KEY(`champion_id`, `label`)
);
--> statement-breakpoint
CREATE TABLE `own_label` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`name` text NOT NULL,
	`meaning` text NOT NULL,
	`deleted` integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE `champion_kit` ADD `damage_kind` text;