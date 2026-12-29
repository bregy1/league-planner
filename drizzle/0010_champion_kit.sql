CREATE TABLE `champion_kit` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`champion_id` integer NOT NULL,
	`tags` text NOT NULL,
	`damage` integer NOT NULL,
	`durability` integer NOT NULL,
	`crowd_control` integer NOT NULL,
	`ranged` integer NOT NULL,
	`patch` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `champion_kit_champion_id_unique` ON `champion_kit` (`champion_id`);