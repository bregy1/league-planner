CREATE TABLE `match_course` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`match_id` text NOT NULL,
	`body` blob,
	`tries` integer NOT NULL,
	FOREIGN KEY (`match_id`) REFERENCES `match`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `match_course_match_id_unique` ON `match_course` (`match_id`);--> statement-breakpoint
ALTER TABLE `match_player` ADD `gold` integer;