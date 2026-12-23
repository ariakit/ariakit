DROP INDEX `team_creditPurchaseId_uidx`;--> statement-breakpoint
CREATE INDEX `team_creditPurchaseId_idx` ON `team` (`credit_purchase_id`);