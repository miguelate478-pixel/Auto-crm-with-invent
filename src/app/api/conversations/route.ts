import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import {
  conversations,
  contacts,
  whatsappNumbers,
} from "@/db/schema";
import { desc, eq, like, or } from "drizzle-orm";

/**
 * GET /api/conversations?search=&numberId=&unreadOnly=
 * Returns conversations enriched with contact + business number info.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search")?.trim();
  const numberId = searchParams.get("numberId")?.trim();
  const unreadOnly = searchParams.get("unreadOnly") === "true";

  // Build the join query
  let query = db
    .select({
      id: conversations.id,
      customerPhone: conversations.customerPhone,
      customerName: conversations.customerName,
      lastMessageAt: conversations.lastMessageAt,
      lastMessagePreview: conversations.lastMessagePreview,
      unreadCount: conversations.unreadCount,
      isArchived: conversations.isArchived,
      contactId: conversations.contactId,
      contactName: contacts.name,
      contactTemperature: contacts.temperature,
      whatsappNumberId: conversations.whatsappNumberId,
      whatsappLabel: whatsappNumbers.label,
      whatsappDisplay: whatsappNumbers.displayPhone,
    })
    .from(conversations)
    .leftJoin(contacts, eq(conversations.contactId, contacts.id))
    .leftJoin(
      whatsappNumbers,
      eq(conversations.whatsappNumberId, whatsappNumbers.id)
    )
    .$dynamic();

  if (numberId) {
    query = query.where(eq(conversations.whatsappNumberId, numberId));
  }

  if (search) {
    query = query.where(
      or(
        like(conversations.customerPhone, `%${search}%`),
        like(conversations.customerName, `%${search}%`),
        like(contacts.name, `%${search}%`)
      )
    );
  }

  let results = query.orderBy(desc(conversations.lastMessageAt)).all();

  if (unreadOnly) {
    results = results.filter((r) => (r.unreadCount ?? 0) > 0);
  }

  return NextResponse.json(results);
}
