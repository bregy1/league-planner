CREATE TABLE `shared_request` (
	`account_id` text PRIMARY KEY NOT NULL,
	`asked_at` integer NOT NULL,
	`whole` integer NOT NULL,
	`courses` integer NOT NULL,
	`done_at` integer
);
