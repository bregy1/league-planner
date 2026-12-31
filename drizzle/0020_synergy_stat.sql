CREATE TABLE `answer_rule` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`they` text NOT NULL,
	`we` text NOT NULL,
	`deleted` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `synergy_load` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`champion_id` integer NOT NULL,
	`role` text NOT NULL,
	`partner_role` text NOT NULL,
	`asked_at` integer NOT NULL,
	`loaded_at` integer,
	`patch` text,
	`newer_since` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `synergy_load_what` ON `synergy_load` (`champion_id`,`role`,`partner_role`);--> statement-breakpoint
CREATE TABLE `synergy_stat` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`source` text NOT NULL,
	`patch` text NOT NULL,
	`champion_id` integer NOT NULL,
	`role` text NOT NULL,
	`partner_id` integer NOT NULL,
	`partner_role` text NOT NULL,
	`games` integer NOT NULL,
	`wins` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `synergy_stat_pair` ON `synergy_stat` (`champion_id`,`role`,`partner_id`,`partner_role`);--> statement-breakpoint
CREATE TABLE `team_check` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`off` integer NOT NULL
);
