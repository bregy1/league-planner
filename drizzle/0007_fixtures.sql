CREATE TABLE `damage_stat` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`champion_id` integer NOT NULL,
	`games` integer NOT NULL,
	`physical` integer NOT NULL,
	`magic` integer NOT NULL,
	`pure` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `damage_stat_champion_id_unique` ON `damage_stat` (`champion_id`);--> statement-breakpoint
CREATE TABLE `fixture` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`team_id` text,
	`team_name` text NOT NULL,
	`date` text NOT NULL,
	`league` text NOT NULL,
	`with_draft` integer NOT NULL,
	`fearless` integer NOT NULL,
	`lineup` text NOT NULL,
	FOREIGN KEY (`team_id`) REFERENCES `team`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `fixture_game` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`fixture_id` text NOT NULL,
	`number` integer NOT NULL,
	`first` text NOT NULL,
	`result` text,
	`log` text NOT NULL,
	`roles` text NOT NULL,
	`notes` text NOT NULL,
	FOREIGN KEY (`fixture_id`) REFERENCES `fixture`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `fixture_game_number` ON `fixture_game` (`fixture_id`,`number`);--> statement-breakpoint
DROP INDEX `matchup_stat_pair`;--> statement-breakpoint
ALTER TABLE `matchup_stat` ADD `opponent_role` text DEFAULT '' NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `matchup_stat_pair` ON `matchup_stat` (`source`,`champion_id`,`role`,`opponent_id`,`opponent_role`);--> statement-breakpoint
ALTER TABLE `match` ADD `damage_counted` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `team` ADD `created_at` integer;--> statement-breakpoint
-- What follows moves the data that is there already. It is written by hand. The migrator runs all of it in one transaction, once.
-- The numbers stored so far are those of the lane.
UPDATE `matchup_stat` SET `opponent_role` = `role`;--> statement-breakpoint
UPDATE `team` SET `created_at` = `updated_at`;--> statement-breakpoint
-- spec: A-104 — every enemy team with a match day becomes a match with this day, with a draft and fearless.
INSERT INTO `fixture` (`id`, `updated_at`, `team_id`, `team_name`, `date`, `league`, `with_draft`, `fearless`, `lineup`)
SELECT lower(hex(randomblob(16))), `updated_at`, `id`, `name`, `match_day`, CASE WHEN `league` = 'prime' THEN 'prime' ELSE 'alpine' END, 1, 1, '[]'
FROM `team` WHERE `kind` = 'enemy' AND `match_day` IS NOT NULL;--> statement-breakpoint
INSERT INTO `fixture_game` (`id`, `updated_at`, `fixture_id`, `number`, `first`, `result`, `log`, `roles`, `notes`)
SELECT lower(hex(randomblob(16))), `updated_at`, `id`, 1, 'us', NULL, '[]', '{}', '{}'
FROM `fixture`;
