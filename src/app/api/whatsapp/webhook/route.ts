import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import {
  whatsappNumbers,
  conversations,
  messages,
  contacts,
} from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { parseWebhook, type IncomingMessage } from "@/lib/whatsapp";

/**
 * GET /api/whatsapp/webhook
 * Meta calls this once when you register the webhook URL.
 * It expects the `hub.challenge` echoed back if the `hub.verify_token`
 * matches the one you configured in your .env (WHATSAPP_WEBHOOK_VERIFY_TOKEN).
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  const expected = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN;

  if (mode === "subscribe" && expected && token === expected) {
    return new NextResponse(challenge || "", { status: 200 });
  }
  return new NextResponse("Forbidden", { status: 403 });
}

/**
 * POST /api/whatsapp/webhook
 * Meta posts incoming messages and status updates here.
 */
export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = parseWebhook(body);

  // Persist incoming messages
  for (const incoming of parsed.incoming) {
    try {
      await processIncomingMessage(incoming);
    } catch (err) {
      console.error("[whatsapp webhook] failed to process message", err);
    }
  }

  // Update outgoing message statuses
  for (const s of parsed.statuses) {
    if (!s.whatsappMessageId) continue;
    try {
      db.update(messages)
        .set({
          status: s.status,
          errorMessage: s.errorMessage ?? null,
        })
        .where(eq(messages.whatsappMessageId, s.whatsappMessageId))
        .run();
    } catch (err) {
      console.error("[whatsapp webhook] failed to update status", err);
    }
  }

  // Meta requires a 200 quickly; always ack.
  return NextResponse.json({ ok: true });
}

async function processIncomingMessage(incoming: IncomingMessage) {
  // 1. Find which business number this came in to
  const businessNumber = db
    .select()
    .from(whatsappNumbers)
    .where(eq(whatsappNumbers.phoneNumberId, incoming.phoneNumberId))
    .get();

  if (!businessNumber) {
    console.warn(
      `[whatsapp webhook] received message for unregistered phone_number_id=${incoming.phoneNumberId}. Add it in /chat/settings.`
    );
    return;
  }

  // 2. Idempotency: if we already stored this message id, skip
  if (incoming.whatsappMessageId) {
    const existing = db
      .select()
      .from(messages)
      .where(eq(messages.whatsappMessageId, incoming.whatsappMessageId))
      .get();
    if (existing) return;
  }

  // 3. Find or create the conversation
  let conv = db
    .select()
    .from(conversations)
    .where(
      and(
        eq(conversations.whatsappNumberId, businessNumber.id),
        eq(conversations.customerPhone, incoming.fromPhone)
      )
    )
    .get();

  // 4. Try to auto-link to an existing contact by phone
  let contactId: string | null = conv?.contactId ?? null;
  if (!contactId) {
    const allContacts = db.select().from(contacts).all();
    const match = allContacts.find((c) => {
      if (!c.phone) return false;
      const normalized = c.phone.replace(/\D/g, "");
      return (
        normalized === incoming.fromPhone ||
        normalized.endsWith(incoming.fromPhone) ||
        incoming.fromPhone.endsWith(normalized)
      );
    });
    if (match) contactId = match.id;
  }

  const preview = (incoming.text || `[${incoming.type}]`).slice(0, 120);

  if (!conv) {
    const inserted = db
      .insert(conversations)
      .values({
        whatsappNumberId: businessNumber.id,
        customerPhone: incoming.fromPhone,
        customerName: incoming.customerName ?? null,
        contactId: contactId,
        lastMessageAt: incoming.timestamp,
        lastMessagePreview: preview,
        unreadCount: 1,
      })
      .returning()
      .get();
    conv = inserted;
  } else {
    db.update(conversations)
      .set({
        lastMessageAt: incoming.timestamp,
        lastMessagePreview: preview,
        unreadCount: (conv.unreadCount ?? 0) + 1,
        customerName: incoming.customerName ?? conv.customerName,
        contactId: conv.contactId ?? contactId,
        updatedAt: new Date(),
      })
      .where(eq(conversations.id, conv.id))
      .run();
  }

  // 5. Store the message
  db.insert(messages)
    .values({
      conversationId: conv.id,
      whatsappMessageId: incoming.whatsappMessageId,
      direction: "inbound",
      type: incoming.type,
      content: incoming.text ?? null,
      mediaUrl: incoming.mediaId ? `wa-media://${incoming.mediaId}` : null,
      mediaMimeType: incoming.mediaMimeType ?? null,
      status: "delivered",
      createdAt: incoming.timestamp,
    })
    .run();
}
