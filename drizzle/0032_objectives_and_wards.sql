ALTER TABLE `match_measure` ADD `dragons` real;--> statement-breakpoint
ALTER TABLE `match_measure` ADD `void_monsters` real;--> statement-breakpoint
ALTER TABLE `match_measure` ADD `barons` real;--> statement-breakpoint
ALTER TABLE `match_measure` ADD `team_dragons` real;--> statement-breakpoint
ALTER TABLE `match_measure` ADD `team_early` real;--> statement-breakpoint
ALTER TABLE `match_measure` ADD `team_barons` real;--> statement-breakpoint
ALTER TABLE `match_measure` ADD `wards_placed` real;--> statement-breakpoint
UPDATE `match` SET `measured` = 0 WHERE `id` IN (SELECT `match_id` FROM `match_measure`);
