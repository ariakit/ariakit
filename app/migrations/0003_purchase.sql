CREATE TABLE `purchase` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text,
	`stripe_account` text,
	`stripe_payment_id` text,
	`stripe_customer_id` text,
	`grant_reason` text,
	`status` text DEFAULT 'active' NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "purchase_origin_check" CHECK(("purchase"."stripe_payment_id" is null) = ("purchase"."stripe_account" is null) and ("purchase"."stripe_payment_id" is null) <> ("purchase"."grant_reason" is null))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `purchase_stripeAccount_stripePaymentId_uidx` ON `purchase` (`stripe_account`,`stripe_payment_id`);--> statement-breakpoint
CREATE INDEX `purchase_userId_idx` ON `purchase` (`user_id`);