ALTER TABLE `fixture` ADD `riot_games` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `fixture` ADD `looked_at` integer;--> statement-breakpoint
ALTER TABLE `fixture_game` ADD `riot_game` text;