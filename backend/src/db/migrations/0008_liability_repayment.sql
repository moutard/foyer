ALTER TABLE `liabilities` ADD `repayment_type` text DEFAULT 'amortising' NOT NULL;
--> statement-breakpoint
ALTER TABLE `liabilities` ADD `due_date` text;
