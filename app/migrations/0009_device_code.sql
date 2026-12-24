CREATE TABLE `device_code` (
	`id` text PRIMARY KEY NOT NULL,
	`device_code` text NOT NULL,
	`user_code` text NOT NULL,
	`user_id` text,
	`expires_at` integer NOT NULL,
	`status` text NOT NULL,
	`last_polled_at` integer,
	`polling_interval` integer,
	`client_id` text,
	`scope` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `deviceCode_deviceCode_uidx` ON `device_code` (`device_code`);--> statement-breakpoint
CREATE UNIQUE INDEX `deviceCode_userCode_uidx` ON `device_code` (`user_code`);--> statement-breakpoint
ALTER TABLE `session` ADD `program` text;--> statement-breakpoint
-- A new password also ends each code that waits, or a program could still get a
-- session with a code that the account allowed before. Keep the SQL keywords in
-- capital letters, or D1 cannot split this file.
CREATE TRIGGER `account_password_end_device_codes`
AFTER UPDATE OF `password` ON `account`
BEGIN
	DELETE FROM `device_code` WHERE `user_id` = NEW.`user_id`;
END;
--> statement-breakpoint
-- The first password of an account adds a row, so the trigger in
-- 0001_sign_in.sql does not end the sessions. A program can use its code right
-- after Better Auth ended them, so this ends both in one step.
CREATE TRIGGER `account_first_password_end_sessions`
AFTER INSERT ON `account`
WHEN NEW.`password` IS NOT NULL
BEGIN
	DELETE FROM `device_code` WHERE `user_id` = NEW.`user_id`;
	DELETE FROM `session` WHERE `user_id` = NEW.`user_id`;
END;
--> statement-breakpoint
-- The table has no foreign key, because Better Auth does not add one.
CREATE TRIGGER `user_delete_device_codes`
AFTER DELETE ON `user`
BEGIN
	DELETE FROM `device_code` WHERE `user_id` = OLD.`id`;
END;
