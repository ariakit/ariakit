-- A new password ends all sessions of the account in the same step. Keep the
-- SQL keywords in capital letters, or D1 cannot split this file.
CREATE TRIGGER `account_password_end_sessions`
AFTER UPDATE OF `password` ON `account`
BEGIN
	DELETE FROM `session` WHERE `user_id` = NEW.`user_id`;
END;
