import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import {
  conversations,
  contacts,
  whatsappNumbers,
} from "@/db/schema";
import { eq } from "drizzle-orm";

/**
 * GET /api/conversations/[id]
 * Returns the conversation with its linked contact and business number.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const conv = db
    .select()
    .from(conversations)
    .where(eq(conversations.id, id))
    .get();
  if (!conv) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const contact = conv.contactId
    ? db.select().from(contacts).where(eq(contacts.id, conv.contactId)).get()
    : null;

  const number = db
    .select()
    .from(whatsappNumbers)
    .where(eq(whatsappNumbers.id, conv.whatsappNumberId))
    .get();

  return NextResponse.json({
    ...conv,
    contact,
    whatsappNumber: number
      ? { ...number, accessToken: number.accessToken ? "***" : null }
      : null,
  });
}

/**
 * PATCH /api/conversations/[id]
 * Body: { markRead?: boolean, contactId?: string, isArchived?: boolean }
 * Used to mark as read, link to a contact, or archive.
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = (await request.json()) as Record<string, unknown>;

  const patch: Record<string, unknown> = { updatedAt: new Date() };
  if (body.markRead === true) patch.unreadCount = 0;
  if (typeof body.contactId === "string") patch.contactId = body.contactId;
  if (body.contactId === null) patch.contactId = null;
  if (typeof body.isArchived === "boolean") patch.isArchived = body.isArchived;

  db.update(conversations)
    .set(patch)
    .where(eq(conversations.id, id))
    .run();

  return NextResponse.json({ ok: true });
}
