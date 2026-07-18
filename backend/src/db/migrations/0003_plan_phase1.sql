ALTER TABLE `family_members` ADD `date_of_birth` text;--> statement-breakpoint
ALTER TABLE `family_members` ADD `annual_salary_cents` integer;--> statement-breakpoint
ALTER TABLE `family_members` ADD `salary_currency` text;--> statement-breakpoint
CREATE TABLE `budget_categories` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`icon_key` text DEFAULT 'other' NOT NULL,
	`color` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`archived` integer DEFAULT false NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL
);--> statement-breakpoint
CREATE TABLE `budget_lines` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`category_id` integer NOT NULL,
	`label` text,
	`amount_cents` integer NOT NULL,
	`currency` text NOT NULL,
	`recurrence` text DEFAULT 'monthly' NOT NULL,
	`notes` text,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`category_id`) REFERENCES `budget_categories`(`id`) ON UPDATE no action ON DELETE cascade
);--> statement-breakpoint
CREATE TABLE `scenarios` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`is_baseline` integer DEFAULT false NOT NULL,
	`seeded_at` integer DEFAULT (unixepoch()) NOT NULL,
	`seeded_annual_spending_cents` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL
);--> statement-breakpoint
CREATE TABLE `scenario_assumptions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`scenario_id` integer NOT NULL,
	`inflation_bps` integer DEFAULT 200 NOT NULL,
	`salary_growth_bps` integer DEFAULT 200 NOT NULL,
	`investment_return_bps` integer DEFAULT 700 NOT NULL,
	`cash_return_bps` integer DEFAULT 200 NOT NULL,
	`annual_investment_contribution_cents` integer DEFAULT 0 NOT NULL,
	`retirement_age` integer DEFAULT 65 NOT NULL,
	`retirement_spending_cents` integer,
	`projection_end_age` integer DEFAULT 95 NOT NULL,
	`annual_spending_cents` integer,
	`display_currency` text DEFAULT 'EUR' NOT NULL,
	FOREIGN KEY (`scenario_id`) REFERENCES `scenarios`(`id`) ON UPDATE no action ON DELETE cascade
);--> statement-breakpoint
CREATE UNIQUE INDEX `scenario_assumptions_scenario_id_unique` ON `scenario_assumptions` (`scenario_id`);--> statement-breakpoint
CREATE TABLE `scenario_members` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`scenario_id` integer NOT NULL,
	`family_member_id` integer,
	`first_name` text NOT NULL,
	`last_name` text NOT NULL,
	`date_of_birth` text,
	`annual_salary_cents` integer,
	`salary_currency` text,
	FOREIGN KEY (`scenario_id`) REFERENCES `scenarios`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`family_member_id`) REFERENCES `family_members`(`id`) ON UPDATE no action ON DELETE set null
);--> statement-breakpoint
CREATE TABLE `scenario_balances` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`scenario_id` integer NOT NULL,
	`kind` text NOT NULL,
	`name` text NOT NULL,
	`amount_cents` integer NOT NULL,
	`currency` text NOT NULL,
	`metadata_json` text,
	FOREIGN KEY (`scenario_id`) REFERENCES `scenarios`(`id`) ON UPDATE no action ON DELETE cascade
);--> statement-breakpoint
CREATE TABLE `scenario_events` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`scenario_id` integer NOT NULL,
	`type` text NOT NULL,
	`year` integer NOT NULL,
	`label` text,
	`payload_json` text DEFAULT '{}' NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`scenario_id`) REFERENCES `scenarios`(`id`) ON UPDATE no action ON DELETE cascade
);
