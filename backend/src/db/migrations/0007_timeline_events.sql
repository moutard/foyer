ALTER TABLE `scenario_assumptions` ADD `emergency_fund_floor_cents` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE `scenario_events` ADD `title` text;
--> statement-breakpoint
ALTER TABLE `scenario_events` ADD `description` text;
--> statement-breakpoint
ALTER TABLE `scenario_events` ADD `enabled` integer DEFAULT 1 NOT NULL;
--> statement-breakpoint
UPDATE `scenario_events` SET `type` = 'home_purchase' WHERE `type` = 'buy_home';
--> statement-breakpoint
UPDATE `scenario_events` SET `type` = 'retirement' WHERE `type` = 'retire';
