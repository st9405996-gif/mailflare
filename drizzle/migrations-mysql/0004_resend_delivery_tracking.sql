ALTER TABLE `messages` ADD COLUMN `provider_delivery_id` text NULL;--> statement-breakpoint
ALTER TABLE `messages` ADD COLUMN `delivery_status` text NULL;--> statement-breakpoint
ALTER TABLE `messages` ADD COLUMN `delivery_error` text NULL;--> statement-breakpoint
ALTER TABLE `messages` ADD COLUMN `delivery_event_at` bigint NULL;--> statement-breakpoint
CREATE INDEX `messages_provider_delivery_idx` ON `messages` (`provider_delivery_id`(191));
