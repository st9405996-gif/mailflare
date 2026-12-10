ALTER TABLE "messages" ADD COLUMN "provider_delivery_id" text;--> statement-breakpoint
ALTER TABLE "messages" ADD COLUMN "delivery_status" text;--> statement-breakpoint
ALTER TABLE "messages" ADD COLUMN "delivery_error" text;--> statement-breakpoint
ALTER TABLE "messages" ADD COLUMN "delivery_event_at" bigint;--> statement-breakpoint
CREATE INDEX "messages_provider_delivery_idx" ON "messages" ("provider_delivery_id");
