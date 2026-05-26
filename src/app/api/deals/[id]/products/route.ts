import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { dealProducts, products, deals } from "@/db/schema";
import { eq } from "drizzle-orm";
import { parseMoneyToCents } from "@/lib/money";
import { recordStockMovement } from "@/lib/inventory";

/**
 * GET /api/deals/[id]/products
 * Lists products attached to a deal with computed totals.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const deal = db.select().from(deals).where(eq(deals.id, id)).get();
  if (!deal) return NextResponse.json({ error: "Deal not found" }, { status: 404 });

  const rows = db
    .select({
      id: dealProducts.id,
      dealId: dealProducts.dealId,
      productId: dealProducts.productId,
      productName: products.name,
      productSku: products.sku,
      productBrand: products.brand,
      quantity: dealProducts.quantity,
      unitPrice: dealProducts.unitPrice,
      discount: dealProducts.discount,
      notes: dealProducts.notes,
      stockDeducted: dealProducts.stockDeducted,
      isService: products.isService,
      trackStock: products.trackStock,
    })
    .from(dealProducts)
    .leftJoin(products, eq(dealProducts.productId, products.id))
    .where(eq(dealProducts.dealId, id))
    .all();

  // Totals computed server-side to avoid drift
  const subtotal = rows.reduce(
    (acc, r) => acc + r.unitPrice * r.quantity - r.discount,
    0
  );
  const igv = Math.round(subtotal * 0.18);
  const total = subtotal + igv;

  return NextResponse.json({
    items: rows,
    totals: { subtotal, igv, total },
  });
}

/**
 * POST /api/deals/[id]/products
 * Adds a product to a deal. Defaults unitPrice to product.price if not provided.
 * Body: { productId, quantity?, unitPrice?, discount?, notes? }
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = (await request.json()) as Record<string, unknown>;

  const deal = db.select().from(deals).where(eq(deals.id, id)).get();
  if (!deal) return NextResponse.json({ error: "Deal not found" }, { status: 404 });

  const productId = body.productId as string;
  if (!productId)
    return NextResponse.json({ error: "productId required" }, { status: 400 });

  const product = db
    .select()
    .from(products)
    .where(eq(products.id, productId))
    .get();
  if (!product) return NextResponse.json({ error: "Product not found" }, { status: 404 });

  const quantity =
    typeof body.quantity === "number" ? Math.max(1, Math.floor(body.quantity)) : 1;

  let unitPrice: number;
  if (body.unitPrice !== undefined) {
    const parsed = parseMoneyToCents(body.unitPrice as string | number);
    if (parsed === null)
      return NextResponse.json({ error: "Invalid unitPrice" }, { status: 400 });
    unitPrice = parsed;
  } else {
    unitPrice = product.price;
  }

  let discount = 0;
  if (body.discount !== undefined) {
    const parsed = parseMoneyToCents(body.discount as string | number);
    if (parsed === null || parsed < 0)
      return NextResponse.json({ error: "Invalid discount" }, { status: 400 });
    discount = parsed;
  }

  const inserted = db
    .insert(dealProducts)
    .values({
      dealId: id,
      productId,
      quantity,
      unitPrice,
      discount,
      notes: (body.notes as string) || null,
      stockDeducted: false,
    })
    .returning()
    .get();

  return NextResponse.json(inserted, { status: 201 });
}

/**
 * DELETE /api/deals/[id]/products?lineId=...
 * Removes a line item. If stock was already deducted (deal was won), restocks it.
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { searchParams } = new URL(request.url);
  const lineId = searchParams.get("lineId");
  if (!lineId)
    return NextResponse.json({ error: "lineId required" }, { status: 400 });

  const line = db
    .select()
    .from(dealProducts)
    .where(eq(dealProducts.id, lineId))
    .get();
  if (!line) return NextResponse.json({ error: "Line not found" }, { status: 404 });
  if (line.dealId !== id)
    return NextResponse.json(
      { error: "Line does not belong to this deal" },
      { status: 400 }
    );

  // If stock was deducted, return it
  if (line.stockDeducted) {
    recordStockMovement({
      productId: line.productId,
      type: "return",
      quantity: line.quantity,
      dealId: id,
      reason: `Producto removido del deal ${id}`,
    });
  }

  db.delete(dealProducts).where(eq(dealProducts.id, lineId)).run();
  return NextResponse.json({ ok: true });
}

/**
 * PATCH /api/deals/[id]/products
 * Updates a line. Body: { lineId, quantity?, unitPrice?, discount?, notes? }
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = (await request.json()) as Record<string, unknown>;
  const lineId = body.lineId as string;
  if (!lineId)
    return NextResponse.json({ error: "lineId required" }, { status: 400 });

  const line = db
    .select()
    .from(dealProducts)
    .where(eq(dealProducts.id, lineId))
    .get();
  if (!line) return NextResponse.json({ error: "Line not found" }, { status: 404 });
  if (line.dealId !== id)
    return NextResponse.json(
      { error: "Line does not belong to this deal" },
      { status: 400 }
    );

  const patch: Record<string, unknown> = {};
  if (typeof body.quantity === "number")
    patch.quantity = Math.max(1, Math.floor(body.quantity));
  if (body.unitPrice !== undefined) {
    const p = parseMoneyToCents(body.unitPrice as string | number);
    if (p === null)
      return NextResponse.json({ error: "Invalid unitPrice" }, { status: 400 });
    patch.unitPrice = p;
  }
  if (body.discount !== undefined) {
    const p = parseMoneyToCents(body.discount as string | number);
    if (p === null || p < 0)
      return NextResponse.json({ error: "Invalid discount" }, { status: 400 });
    patch.discount = p;
  }
  if (body.notes === null || typeof body.notes === "string") {
    patch.notes = body.notes;
  }

  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
  }

  db.update(dealProducts).set(patch).where(eq(dealProducts.id, lineId)).run();
  return NextResponse.json({ ok: true });
}
