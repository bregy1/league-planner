CREATE TABLE `rank_seen` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`account_id` text NOT NULL,
	`queue` text NOT NULL,
	`season` integer NOT NULL,
	`peak_tier` text NOT NULL,
	`peak_division` text NOT NULL,
	`peak_points` integer NOT NULL,
	`peak_at` integer NOT NULL,
	`last_tier` text NOT NULL,
	`last_division` text NOT NULL,
	`last_points` integer NOT NULL,
	`last_at` integer NOT NULL,
	`games` integer,
	`first_at` integer NOT NULL,
	FOREIGN KEY (`account_id`) REFERENCES `account`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `rank_seen_account_queue_season` ON `rank_seen` (`account_id`,`queue`,`season`);
--> statement-breakpoint
-- spec: STAT-033.S7 — the ranks stored before are taken over as seen on the day they were fetched. Their season is that
-- of the year of that day, and never a later one than the patch of Data Dragon says.
INSERT INTO `rank_seen` (`id`, `updated_at`, `account_id`, `queue`, `season`, `peak_tier`, `peak_division`, `peak_points`, `peak_at`, `last_tier`, `last_division`, `last_points`, `last_at`, `games`, `first_at`)
SELECT lower(hex(randomblob(16))), `updated_at`, `account_id`, `queue`,
	min(
		CAST(strftime('%Y', `updated_at` / 1000, 'unixepoch') AS INTEGER) - 2010,
		coalesce((SELECT CAST(`version` AS INTEGER) FROM `source_state` WHERE `source` = 'dataDragon' AND `version` IS NOT NULL), 9999)
	),
	`tier`, `division`, `points`, `updated_at`, `tier`, `division`, `points`, `updated_at`, NULL, `updated_at`
FROM `account_rank`;
--> statement-breakpoint
-- They have no number of games, which says when Riot resets. So the ranks of team accounts are asked for once more; those
-- of the own accounts are asked for with every update anyway.
UPDATE `account` SET `mastery_at` = NULL WHERE `own` = 0 AND `id` IN (SELECT `account_id` FROM `account_rank`);
