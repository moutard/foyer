ALTER TABLE `settings` ADD `onboarding_completed_at` integer;
--> statement-breakpoint
UPDATE `settings`
SET `onboarding_completed_at` = unixepoch()
WHERE EXISTS (SELECT 1 FROM `users` LIMIT 1)
  AND `onboarding_completed_at` IS NULL;
