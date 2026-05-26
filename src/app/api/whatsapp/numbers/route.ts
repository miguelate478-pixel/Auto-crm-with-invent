import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { whatsappNumbers } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function GET() {
  const rows = db
    .select()
    .from(whatsappNumbers)
    .orderBy(whatsappNumbers.createdAt)
    .all();
  // Hide the access token from clients; keep it server-side only
  const safe = rows.map((r) => ({ ...r, accessToken: r.accessToken ? "***" : null }));
  return NextResponse.json(safe);
}

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const label = (body.label as string)?.trim();
  const phoneNumberId = (body.phoneNumberId as string)?.trim();
  const displayPhone = (body.displayPhone as string)?.trim();
  const accessToken = (body.accessToken as string | undefined)?.trim() || null;
  const isDefault = Boolean(body.isDefault);

  if (!label || !phoneNumberId || !displayPhone) {
    return NextResponse.json(
      { error: "label, phoneNumberId and displayPhone are required" },
      { status: 400 }
    );
  }

  // If this one is default, unflag the others
  if (isDefault) {
    db.update(whatsappNumbers).set({ isDefault: false }).run();
  }

  try {
    const inserted = db
      .insert(whatsappNumbers)
      .values({
        label,
        phoneNumberId,
        displayPhone,
        accessToken,
        isActive: true,
        isDefault,
      })
      .returning()
      .get();
    return NextResponse.json({ ...inserted, accessToken: inserted.accessToken ? "***" : null });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  db.delete(whatsappNumbers).where(eq(whatsappNumbers.id, id)).run();
  return NextResponse.json({ ok: true });
}
