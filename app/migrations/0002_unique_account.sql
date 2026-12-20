-- Two first sign-ins with GitHub or Google at the same moment would save the same
-- account twice, and then the library refuses each later sign-in with it.
CREATE UNIQUE INDEX `account_providerId_accountId_uidx` ON `account` (`provider_id`,`account_id`);