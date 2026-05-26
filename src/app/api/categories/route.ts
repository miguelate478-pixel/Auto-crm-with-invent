import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { productCategories } from "@/db/schema";
import { asc, eq } from "drizzle-orm";

export async function GET() {
  const rows = db
    .select()
    .from(productCategories)
    .orderBy(asc(productCategories.order), asc(productCategories.name))
    .all();
  return NextResponse.json(rows);
}

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const name = (body.name as string)?.trim();
  if (!name) {
    return NextResponse.json({ error: "name is required" }, { status: 400 });
  }

  try {
    const inserted = db
      .insert(productCategories)
      .values({
        name,
        description: (body.description as string) ?? null,
        order: typeof body.order === "number" ? body.order : 0,
        isActive: body.isActive !== false,
      })
      .returning()
      .get();
    return NextResponse.json(inserted, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

export async function PATCH(request: NextRequest) {
  const body = (await request.json()) as Record<string, unknown>;
  const id = body.id as string;
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const patch: Record<string, unknown> = {};
  if (typeof body.name === "string") patch.name = body.name.trim();
  if (typeof body.description === "string" || body.description === null)
    patch.description = body.description;
  if (typeof body.order === "number") patch.order = body.order;
  if (typeof body.isActive === "boolean") patch.isActive = body.isActive;

  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
  }

  db.update(productCategories)
    .set(patch)
    .where(eq(productCategories.id, id))
    .run();

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  db.delete(productCategories)
    .where(eq(productCategories.id, id))
    .run();
  return NextResponse.json({ ok: true });
}
