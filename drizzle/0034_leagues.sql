ALTER TABLE `fixture` ADD `starts_at` integer;--> statement-breakpoint
ALTER TABLE `fixture` ADD `page` text;--> statement-breakpoint
ALTER TABLE `team` ADD `pages` text;--> statement-breakpoint
-- Until now this app left out the new parts of what the others sent, and took that for everything. So it takes teams, matches and the
-- last look at the league once more: as if it knew only what was there before, and as somebody who has joined long ago.
UPDATE `shared_entry` SET `version` = `version` - 1 WHERE `kind` IN ('team', 'match');--> statement-breakpoint
UPDATE `shared_entry_place` SET `place` = '1' WHERE `place` <> '0';
