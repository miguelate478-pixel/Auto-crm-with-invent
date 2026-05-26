import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { stockMovements, products } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { recordStockMovement, type StockMovementType } from "@/lib/inventory";

const VALID_TYPES: StockMovementType[] = ["in", "out", "adjust", "return", "loss"];

/**
 * GET /api/stock-movements?productId=
 * Lists movements, optionally filtered by product. Newest first.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const productId = searchParams.get("productId");

  let query = db
    .select({
      id: stockMovements.id,
      productId: stockMovements.productId,
      productName: products.name,
      productSku: products.sku,
      type: stockMovements.type,
      quantity: stockMovements.quantity,
      dealId: stockMovements.dealId,
      reason: stockMovements.reason,
      stockAfter: stockMovements.stockAfter,
      createdAt: stockMovements.createdAt,
    })
    .from(stockMovements)
    .leftJoin(products, eq(stockMovements.productId, products.id))
    .$dynamic();

  if (productId) {
    query = query.where(eq(stockMovements.productId, productId));
  }

  const rows = query.orderBy(desc(stockMovements.createdAt)).limit(200).all();
  return NextResponse.json(rows);
}

/**
 * POST /api/stock-movements
 * Body: { productId, type: "in"|"out"|"adjust"|"return"|"loss", quantity, reason? }
 * For "adjust", quantity is the SIGNED delta (positive or negative).
 * For others, quantity must be positive.
 */
export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const productId = body.productId as string;
  const type = body.type as StockMovementType;
  const quantity = body.quantity;
  const reason = (body.reason as string) || undefined;

  if (!productId || !type || !VALID_TYPES.includes(type)) {
    return NextResponse.json(
      { error: `type must be one of: ${VALID_TYPES.join(", ")}` },
      { status: 400 }
    );
  }

  if (typeof quantity !== "number" || !Number.isFinite(quantity) || quantity === 0) {
    return NextResponse.json(
      { error: "quantity must be a non-zero number" },
      { status: 400 }
    );
  }

  if (type !== "adjust" && quantity < 0) {
    return NextResponse.json(
      { error: 'For non-"adjust" movements, quantity must be positive' },
      { status: 400 }
    );
  }

  const result = recordStockMovement({
    productId,
    type,
    quantity,
    reason,
    allowNegative: false,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json(result);
}
