import { and, eq, isNull, lte, or } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { messages } from "@/db/schema";
import { getEnv } from "@/lib/cloudflare";
import { getEmailAddress, getEmailAddressList } from "@/lib/email/address";
import { getResendApiKey } from "@/lib/email/outbound-provider";
import { intakeProviderMail } from "@/lib/email/provider-intake";
import { getReceivedEmail } from "@/lib/email/resend-api";
import { parseResendDeliveryEvent, shouldApplyResendDeliveryEvent } from "@/lib/email/resend-delivery";
import { verifySvixSignature } from "@/lib/email/svix";
import { getResendWebhookSecret } from "@/lib/domains/resend-receiving";

export const dynamic = "force-dynamic";

type ReceivedEvent = { type?: string; data?: { email_id?: string; id?: string } };

/**
 * Shared Resend webhook endpoint. Verifies the raw Svix-signed body before
 * handling either inbound email.received events or outbound delivery events.
 */
export async function POST(request: Request) {
	const env = getEnv();
	const secret = await getResendWebhookSecret(env);
	if (!secret) return NextResponse.json({ error: "Resend webhook is not configured" }, { status: 503 });
	const body = await request.text();
	const valid = await verifySvixSignature(secret, {
		id: request.headers.get("svix-id"),
		timestamp: request.headers.get("svix-timestamp"),
		signature: request.headers.get("svix-signature"),
	}, body);
	if (!valid) return NextResponse.json({ error: "Invalid signature" }, { status: 401 });

	let event: ReceivedEvent;
	try { event = JSON.parse(body) as ReceivedEvent; } catch { return NextResponse.json({ error: "Invalid body" }, { status: 400 }); }

	const delivery = parseResendDeliveryEvent(event);
	if (delivery) {
		const db = getDb(env);
		const [message] = await db
			.select({ id: messages.id, deliveryEventAt: messages.deliveryEventAt })
			.from(messages)
			.where(eq(messages.providerDeliveryId, delivery.emailId))
			.limit(1);
		if (!message) return NextResponse.json({ received: true, matched: false });
		if (!shouldApplyResendDeliveryEvent(message.deliveryEventAt, delivery.occurredAt)) {
			return NextResponse.json({ received: true, ignored: "stale_event" });
		}
		await db.update(messages)
			.set({
				deliveryStatus: delivery.status,
				deliveryError: delivery.error,
				deliveryEventAt: delivery.occurredAt,
			})
			.where(and(
				eq(messages.id, message.id),
				or(isNull(messages.deliveryEventAt), lte(messages.deliveryEventAt, delivery.occurredAt)),
			));
		return NextResponse.json({ received: true, matched: true });
	}

	if (event.type !== "email.received") return NextResponse.json({ ignored: true });
	const emailId = event.data?.email_id ?? event.data?.id;
	if (!emailId) return NextResponse.json({ error: "Missing email id" }, { status: 400 });

	const apiKey = await getResendApiKey(env);
	const email = await getReceivedEmail(apiKey, emailId);
	const download = email.raw?.download_url;
	if (!download) return NextResponse.json({ error: "Resend did not provide the raw message" }, { status: 502 });
	const rawResponse = await fetch(download);
	if (!rawResponse.ok) return NextResponse.json({ error: "Could not download the raw message" }, { status: 502 });

	const recipients = [...(email.to ?? []), ...(email.cc ?? []), ...(email.bcc ?? [])].flatMap((value) => getEmailAddressList(value));
	const result = await intakeProviderMail(env, { from: getEmailAddress(email.from), recipients, raw: await rawResponse.arrayBuffer() });
	return NextResponse.json(result);
}
