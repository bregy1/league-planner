CREATE TABLE `live_match` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`fixture_id` text NOT NULL,
	FOREIGN KEY (`fixture_id`) REFERENCES `fixture`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "live_match_one" CHECK("live_match"."id" = 'live')
);
