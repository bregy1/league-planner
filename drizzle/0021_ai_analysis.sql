CREATE TABLE `ai_analysis` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`own_team_id` text NOT NULL,
	`team_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`games_us` integer NOT NULL,
	`games_them` integer NOT NULL,
	`stored` integer NOT NULL,
	`asked` text NOT NULL,
	`question` text NOT NULL,
	`answer` text NOT NULL,
	FOREIGN KEY (`own_team_id`) REFERENCES `team`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`team_id`) REFERENCES `team`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `ai_analysis_teams` ON `ai_analysis` (`own_team_id`,`team_id`);--> statement-breakpoint
CREATE TABLE `ai_ask` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`asked` text NOT NULL,
	`question` text NOT NULL
);
