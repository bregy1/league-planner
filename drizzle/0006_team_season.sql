ALTER TABLE `account` ADD `listed_from` integer;--> statement-breakpoint
ALTER TABLE `team` ADD `whole_season` integer DEFAULT false NOT NULL;--> statement-breakpoint
CREATE INDEX `match_player_champion` ON `match_player` (`champion_id`);