CREATE TABLE `pending_checkout` (
	`session_id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`license` text NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `pending_checkout_userId_idx` ON `pending_checkout` (`user_id`);--> statement-breakpoint
-- drizzle-kit leaves out what happens after the deletion of an account. Without
-- it, nobody who sent an invitation could delete their account.
ALTER TABLE `invitation` ADD `invited_by` text REFERENCES user(id) ON DELETE SET NULL;