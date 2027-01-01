CREATE TABLE `rank_look` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`account_id` text NOT NULL,
	`queue` text NOT NULL,
	`at` integer NOT NULL,
	`tier` text NOT NULL,
	`division` text NOT NULL,
	`points` integer NOT NULL,
	`games` integer NOT NULL,
	`season` integer NOT NULL,
	FOREIGN KEY (`account_id`) REFERENCES `account`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `rank_look_account_queue_at` ON `rank_look` (`account_id`,`queue`,`at`);