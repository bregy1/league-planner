CREATE TABLE `ai_feedback` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`answer_id` text,
	`rated_by` text,
	`kind` text NOT NULL,
	`version` text NOT NULL,
	`rating` text,
	`missing` text NOT NULL,
	`wanted` text NOT NULL,
	`model` text,
	`language` text NOT NULL,
	`app` text NOT NULL,
	`look_ups` text NOT NULL,
	`rated_at` integer NOT NULL,
	`is_sent` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ai_feedback_answer_id_unique` ON `ai_feedback` (`answer_id`);--> statement-breakpoint
CREATE INDEX `ai_feedback_at` ON `ai_feedback` (`rated_at`);--> statement-breakpoint
CREATE TABLE `ai_prompt` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`version` integer,
	`text` text,
	`taken_at` integer,
	`draft` text
);
--> statement-breakpoint
CREATE TABLE `shared_ai_place` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`database_id` text NOT NULL,
	`place` text NOT NULL
);
--> statement-breakpoint
ALTER TABLE `ai_analysis` ADD `prompt` text;--> statement-breakpoint
ALTER TABLE `ai_chat` ADD `prompt` text;