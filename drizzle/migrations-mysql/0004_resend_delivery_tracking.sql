ALTER TABLE `messages` ADD COLUMN `provider_delivery_id` varchar(191) NULL;--> statement-breakpoint
ALTER TABLE `messages` ADD COLUMN `delivery_status` text NULL;--> statement-breakpoint
ALTER TABLE `messages` ADD COLUMN `delivery_error` text NULL;--> statement-breakpoint
ALTER TABLE `messages` ADD COLUMN `delivery_event_at` bigint NULL;--> statement-breakpoint
CREATE INDEX `messages_provider_delivery_idx` ON `messages` (`provider_delivery_id`);
