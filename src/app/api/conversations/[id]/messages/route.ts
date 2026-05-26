import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { conversations, messages, whatsappNumbers } from "@/db/schema";
import { asc, eq } from "drizzle-orm";
import { sendTextMessage } from "@/lib/whatsapp";

/**
 * GET /api/conversations/[id]/messages
 * Returns messages of the conversation ordered chronologically.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  // Verify the conversation exists
  const conv = db
    .select()
    .from(conversations)
    .where(eq(conversations.id, id))
    .get();
  if (!conv) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const rows = db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, id))
    .orderBy(asc(messages.createdAt))
    .all();

  return NextResponse.json(rows);
}

/**
 * POST /api/conversations/[id]/messages
 * Body: { text: string }
 * Sends a WhatsApp text message via Cloud API and stores it as "outbound".
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = (await request.json()) as { text?: string };
  const text = body.text?.trim();
  if (!text)
    return NextResponse.json(
      { error: "text is required" },
      { status: 400 }
    );

  // Find conversation + business number
  const conv = db
    .select()
    .from(conversations)
    .where(eq(conversations.id, id))
    .get();
  if (!conv) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const number = db
    .select()
    .from(whatsappNumbers)
    .where(eq(whatsappNumbers.id, conv.whatsappNumberId))
    .get();
  if (!number || !number.isActive) {
    return NextResponse.json(
      { error: "Business number not available" },
      { status: 400 }
    );
  }

  // Use the per-line token if set, else fall back to env
  const accessToken =
    number.accessToken || process.env.WHATSAPP_ACCESS_TOKEN || "";

  if (!accessToken) {
    return NextResponse.json(
      {
        error:
          "Missing WHATSAPP_ACCESS_TOKEN. Set it in .env or per business number.",
      },
      { status: 400 }
    );
  }

  // Insert the message in "sent" state, will update on status webhook
  const inserted = db
    .insert(messages)
    .values({
      conversationId: id,
      direction: "outbound",
      type: "text",
      content: text,
      status: "sent",
    })
    .returning()
    .get();

  // Send via Cloud API
  const result = await sendTextMessage({
    phoneNumberId: number.phoneNumberId,
    accessToken,
    toPhone: conv.customerPhone,
    text,
  });

  if (!result.success) {
    db.update(messages)
      .set({ status: "failed", errorMessage: result.error || "Unknown error" })
      .where(eq(messages.id, inserted.id))
      .run();
    return NextResponse.json(
      { error: result.error || "Send failed" },
      { status: 502 }
    );
  }

  // Attach the wamid for status tracking
  if (result.whatsappMessageId) {
    db.update(messages)
      .set({ whatsappMessageId: result.whatsappMessageId })
      .where(eq(messages.id, inserted.id))
      .run();
  }

  // Update conversation preview
  db.update(conversations)
    .set({
      lastMessageAt: new Date(),
      lastMessagePreview: text.slice(0, 120),
      updatedAt: new Date(),
    })
    .where(eq(conversations.id, id))
    .run();

  return NextResponse.json({
    ...inserted,
    whatsappMessageId: result.whatsappMessageId,
  });
}
