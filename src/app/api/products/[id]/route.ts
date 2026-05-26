import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { products, productCategories, stockMovements } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { parseMoneyToCents } from "@/lib/money";
import { setStockTo } from "@/lib/inventory";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const row = db
    .select({
      id: products.id,
      sku: products.sku,
      name: products.name,
      brand: products.brand,
      categoryId: products.categoryId,
      categoryName: productCategories.name,
      description: products.description,
      price: products.price,
      cost: products.cost,
      stock: products.stock,
      minStock: products.minStock,
      trackStock: products.trackStock,
      isService: products.isService,
      attributes: products.attributes,
      imageUrl: products.imageUrl,
      isActive: products.isActive,
      createdAt: products.createdAt,
      updatedAt: products.updatedAt,
    })
    .from(products)
    .leftJoin(productCategories, eq(products.categoryId, productCategories.id))
    .where(eq(products.id, id))
    .get();

  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Include last 20 stock movements for the detail view
  const movements = db
    .select()
    .from(stockMovements)
    .where(eq(stockMovements.productId, id))
    .orderBy(desc(stockMovements.createdAt))
    .limit(20)
    .all();

  return NextResponse.json({ ...row, movements });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = (await request.json()) as Record<string, unknown>;

  const existing = db.select().from(products).where(eq(products.id, id)).get();
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const patch: Record<string, unknown> = { updatedAt: new Date() };

  if (typeof body.sku === "string") patch.sku = body.sku.trim();
  if (typeof body.name === "string") patch.name = body.name.trim();
  if (body.brand === null || typeof body.brand === "string")
    patch.brand = body.brand;
  if (body.categoryId === null || typeof body.categoryId === "string")
    patch.categoryId = body.categoryId;
  if (body.description === null || typeof body.description === "string")
    patch.description = body.description;

  if (body.price !== undefined) {
    const p = parseMoneyToCents(body.price as string | number);
    if (p === null)
      return NextResponse.json({ error: "Invalid price" }, { status: 400 });
    patch.price = p;
  }
  if (body.cost !== undefined) {
    const c = parseMoneyToCents(body.cost as string | number);
    if (c === null)
      return NextResponse.json({ error: "Invalid cost" }, { status: 400 });
    patch.cost = c;
  }
  if (typeof body.minStock === "number")
    patch.minStock = Math.max(0, Math.floor(body.minStock));
  if (typeof body.trackStock === "boolean") patch.trackStock = body.trackStock;
  if (typeof body.isService === "boolean") patch.isService = body.isService;
  if (typeof body.isActive === "boolean") patch.isActive = body.isActive;
  if (typeof body.imageUrl === "string" || body.imageUrl === null)
    patch.imageUrl = body.imageUrl;

  if (body.attributes !== undefined) {
    if (body.attributes === null) {
      patch.attributes = null;
    } else if (typeof body.attributes === "string") {
      patch.attributes = body.attributes;
    } else if (typeof body.attributes === "object") {
      patch.attributes = JSON.stringify(body.attributes);
    }
  }

  // Stock changes go through the stock movement system for audit
  if (typeof body.stock === "number") {
    const result = setStockTo(
      id,
      Math.max(0, Math.floor(body.stock)),
      (body.stockReason as string) || "Ajuste manual desde UI"
    );
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
  }

  if (Object.keys(patch).length > 1) {
    try {
      db.update(products).set(patch).where(eq(products.id, id)).run();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      return NextResponse.json({ error: msg }, { status: 400 });
    }
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  // Soft delete: mark as inactive instead of removing (preserves deal_products refs)
  db.update(products)
    .set({ isActive: false, updatedAt: new Date() })
    .where(eq(products.id, id))
    .run();
  return NextResponse.json({ ok: true });
}
