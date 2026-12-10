ALTER TABLE `messages` ADD `provider_delivery_id` text;
--> statement-breakpoint
ALTER TABLE `messages` ADD `delivery_status` text;
--> statement-breakpoint
ALTER TABLE `messages` ADD `delivery_error` text;
--> statement-breakpoint
ALTER TABLE `messages` ADD `delivery_event_at` integer;
--> statement-breakpoint
CREATE INDEX `messages_provider_delivery_idx` ON `messages` (`provider_delivery_id`);
