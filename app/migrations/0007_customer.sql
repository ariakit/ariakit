CREATE TABLE `customer` (
	`user_id` text PRIMARY KEY NOT NULL,
	`stripe_customer_id` text NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `customer_stripe_customer_id_unique` ON `customer` (`stripe_customer_id`);--> statement-breakpoint
CREATE INDEX `purchase_stripeCustomerId_idx` ON `purchase` (`stripe_customer_id`);