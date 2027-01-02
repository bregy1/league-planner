CREATE TABLE `ai_chat` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	`asked_at` integer NOT NULL,
	`about` text NOT NULL,
	`subject` text NOT NULL,
	`text` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `ai_chat_asked` ON `ai_chat` (`asked_at`);--> statement-breakpoint
CREATE TABLE `ai_message` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`chat_id` text NOT NULL,
	`number` integer NOT NULL,
	`whose` text NOT NULL,
	`text` text NOT NULL,
	`created_at` integer NOT NULL,
	`model` text,
	`sent` integer,
	`received` integer,
	`is_cut` integer DEFAULT false NOT NULL,
	FOREIGN KEY (`chat_id`) REFERENCES `ai_chat`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ai_message_number` ON `ai_message` (`chat_id`,`number`);