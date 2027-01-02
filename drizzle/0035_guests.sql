CREATE TABLE `gone_guest` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`name` text NOT NULL,
	`tag` text NOT NULL,
	`region` text NOT NULL,
	`gone_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `guest` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`kept` integer NOT NULL,
	`created_at` integer NOT NULL,
	`opened_at` integer NOT NULL,
	`counts_from` integer NOT NULL,
	`renewed_at` integer,
	`courses` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE `guest_account` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`guest_id` text NOT NULL,
	`account_id` text NOT NULL,
	`position` integer NOT NULL,
	FOREIGN KEY (`guest_id`) REFERENCES `guest`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`account_id`) REFERENCES `account`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `guest_account_account_id_unique` ON `guest_account` (`account_id`);--> statement-breakpoint
CREATE INDEX `guest_account_guest` ON `guest_account` (`guest_id`);