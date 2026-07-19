CREATE TABLE `budget_months` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`year` integer NOT NULL,
	`month` integer NOT NULL,
	`source` text DEFAULT 'manual' NOT NULL,
	`notes` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `budget_months_year_month_unique` ON `budget_months` (`year`,`month`);
--> statement-breakpoint
ALTER TABLE `budget_lines` ADD `month_id` integer REFERENCES `budget_months`(`id`) ON DELETE cascade;
