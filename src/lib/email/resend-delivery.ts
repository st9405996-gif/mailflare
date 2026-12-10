const deliveryStatuses = {
	"email.sent": "sent",
	"email.delivered": "delivered",
	"email.delivery_delayed": "delayed",
	"email.bounced": "bounced",
	"email.complained": "complained",
	"email.failed": "failed",
	"email.suppressed": "suppressed",
} as const;

export type ResendDeliveryStatus = (typeof deliveryStatuses)[keyof typeof deliveryStatuses];

export type ResendDeliveryUpdate = {
	emailId: string;
	status: ResendDeliveryStatus;
	occurredAt: Date;
	error: string | null;
};

function record(value: unknown): Record<string, unknown> | null {
	return value !== null && typeof value === "object" && !Array.isArray(value)
		? value as Record<string, unknown>
		: null;
}

/** Parse only Resend outbound delivery events. Inbound email.received is handled separately. */
export function parseResendDeliveryEvent(value: unknown): ResendDeliveryUpdate | null {
	const event = record(value);
	if (!event || typeof event.type !== "string" || !Object.prototype.hasOwnProperty.call(deliveryStatuses, event.type)) return null;
	const data = record(event.data);
	const emailId = data?.email_id;
	if (typeof emailId !== "string" || !emailId) return null;

	const rawTime = typeof event.created_at === "string" ? event.created_at
		: typeof data?.created_at === "string" ? data.created_at : null;
	if (!rawTime) return null;
	const occurredAt = new Date(rawTime);
	if (!Number.isFinite(occurredAt.getTime())) return null;

	const bounce = record(data?.bounce);
	const providerError = record(data?.error);
	const detail = [bounce?.message, providerError?.message, data?.reason, data?.message]
		.find((item): item is string => typeof item === "string" && item.trim().length > 0);

	return {
		emailId,
		status: deliveryStatuses[event.type as keyof typeof deliveryStatuses],
		occurredAt,
		error: detail ?? null,
	};
}

/** Webhook retries are safe, and older events must not roll a newer state backwards. */
export function shouldApplyResendDeliveryEvent(current: Date | null, incoming: Date): boolean {
	return !current || incoming.getTime() >= current.getTime();
}
