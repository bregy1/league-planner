CREATE TABLE `account_rank` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`account_id` text NOT NULL,
	`queue` text NOT NULL,
	`tier` text NOT NULL,
	`division` text NOT NULL,
	`points` integer NOT NULL,
	FOREIGN KEY (`account_id`) REFERENCES `account`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `account_rank_account_queue` ON `account_rank` (`account_id`,`queue`);--> statement-breakpoint
ALTER TABLE `account` ADD `side_listed_at` integer;--> statement-breakpoint
ALTER TABLE `match` ADD `tournament` integer;--> statement-breakpoint
ALTER TABLE `sync_job` ADD `tournament` integer DEFAULT false NOT NULL;--> statement-breakpoint
-- Games stored before say in Riot's answer whether they have a tournament code, so nothing is loaded again. The app
-- gives SQLite the function that reads it. Ranked games count anyway.
UPDATE `match` SET `tournament` = has_tournament_code((SELECT `body` FROM `match_raw` WHERE `match_raw`.`match_id` = `match`.`id`))
WHERE `queue_id` NOT IN (420, 440, 710);--> statement-breakpoint
-- The solo rank that was stored so far stays. It was the only one.
INSERT INTO `account_rank` (`id`, `updated_at`, `account_id`, `queue`, `tier`, `division`, `points`)
SELECT lower(hex(randomblob(16))), `updated_at`, `id`, 'solo', `tier`, coalesce(`division`, ''), coalesce(`points`, 0) FROM `account` WHERE `tier` IS NOT NULL;--> statement-breakpoint
ALTER TABLE `account` DROP COLUMN `tier`;--> statement-breakpoint
ALTER TABLE `account` DROP COLUMN `division`;--> statement-breakpoint
ALTER TABLE `account` DROP COLUMN `points`;