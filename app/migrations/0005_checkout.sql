CREATE TABLE `invitation` (
	`id` text PRIMARY KEY NOT NULL,
	`team_id` text NOT NULL,
	`email` text NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`team_id`) REFERENCES `team`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "invitation_email_check" CHECK("invitation"."email" = lower("invitation"."email"))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `invitation_teamId_email_uidx` ON `invitation` (`team_id`,`email`);--> statement-breakpoint
CREATE INDEX `invitation_email_idx` ON `invitation` (`email`);--> statement-breakpoint
CREATE TABLE `price` (
	`id` text PRIMARY KEY NOT NULL,
	`license` text NOT NULL,
	`currency` text NOT NULL,
	`country` text,
	`amount` integer NOT NULL,
	`stripe_price_id` text NOT NULL,
	`stripe_product_id` text NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	CONSTRAINT "price_amount_check" CHECK("price"."amount" > 0),
	CONSTRAINT "price_currency_check" CHECK(length("price"."currency") = 3 and "price"."currency" = lower("price"."currency")),
	CONSTRAINT "price_country_check" CHECK(length("price"."country") = 2 and "price"."country" = upper("price"."country"))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `price_license_currency_country_uidx` ON `price` (`license`,`currency`,`country`);--> statement-breakpoint
CREATE UNIQUE INDEX `price_license_currency_uidx` ON `price` (`license`,`currency`) WHERE "price"."country" is null;--> statement-breakpoint
CREATE UNIQUE INDEX `price_stripePriceId_uidx` ON `price` (`stripe_price_id`);--> statement-breakpoint
CREATE TABLE `promotion` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text,
	`code` text,
	`license` text,
	`percent_off` integer NOT NULL,
	`expires_at` integer,
	`max_redemptions` integer,
	`redemptions` integer DEFAULT 0 NOT NULL,
	`stripe_promotion_code_id` text NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "promotion_audience_check" CHECK("promotion"."user_id" is null or "promotion"."code" is null),
	CONSTRAINT "promotion_code_check" CHECK("promotion"."code" = upper("promotion"."code")),
	CONSTRAINT "promotion_percentOff_check" CHECK("promotion"."percent_off" between 1 and 100),
	CONSTRAINT "promotion_maxRedemptions_check" CHECK("promotion"."max_redemptions" > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `promotion_stripePromotionCodeId_uidx` ON `promotion` (`stripe_promotion_code_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `promotion_code_uidx` ON `promotion` (`code`);--> statement-breakpoint
CREATE INDEX `promotion_userId_idx` ON `promotion` (`user_id`);--> statement-breakpoint
CREATE TABLE `seat` (
	`id` text PRIMARY KEY NOT NULL,
	`team_id` text NOT NULL,
	`user_id` text NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`team_id`) REFERENCES `team`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `seat_teamId_userId_uidx` ON `seat` (`team_id`,`user_id`);--> statement-breakpoint
CREATE INDEX `seat_userId_idx` ON `seat` (`user_id`);--> statement-breakpoint
CREATE TABLE `team` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`owner_id` text NOT NULL,
	`purchase_id` text NOT NULL,
	`credit_purchase_id` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`owner_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`purchase_id`) REFERENCES `purchase`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`credit_purchase_id`) REFERENCES `purchase`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `team_purchaseId_uidx` ON `team` (`purchase_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `team_creditPurchaseId_uidx` ON `team` (`credit_purchase_id`);--> statement-breakpoint
CREATE INDEX `team_ownerId_idx` ON `team` (`owner_id`);--> statement-breakpoint
ALTER TABLE `purchase` ADD `license` text DEFAULT 'personal' NOT NULL;--> statement-breakpoint
ALTER TABLE `purchase` ADD `amount` integer;--> statement-breakpoint
ALTER TABLE `purchase` ADD `currency` text;