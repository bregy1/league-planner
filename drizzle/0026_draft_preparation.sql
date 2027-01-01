CREATE TABLE `team_preparation` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`team_id` text NOT NULL,
	`text` text NOT NULL,
	`answers` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`team_id`) REFERENCES `team`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `team_preparation_team_id_unique` ON `team_preparation` (`team_id`);--> statement-breakpoint
-- spec: DRAFT-017.S3 — answers that were written into a game move to the team: those of its newest game that has any.
INSERT INTO `team_preparation` (`id`, `updated_at`, `team_id`, `text`, `answers`, `created_at`)
SELECT lower(hex(randomblob(16))), `updated_at`, `team_id`, '', `notes`, `updated_at`
FROM (
  SELECT `f`.`team_id`, `g`.`notes`, `g`.`updated_at`,
    row_number() OVER (PARTITION BY `f`.`team_id` ORDER BY `f`.`date` DESC, `f`.rowid DESC, `g`.`number` DESC) AS `place`
  FROM `fixture_game` `g`
  JOIN `fixture` `f` ON `f`.`id` = `g`.`fixture_id`
  JOIN `team` `t` ON `t`.`id` = `f`.`team_id`
  WHERE EXISTS (
    SELECT 1 FROM json_each(CASE WHEN json_valid(`g`.`notes`) THEN `g`.`notes` ELSE '{}' END) WHERE trim(`value`) <> ''
  )
)
WHERE `place` = 1;
--> statement-breakpoint
ALTER TABLE `fixture_game` DROP COLUMN `notes`;