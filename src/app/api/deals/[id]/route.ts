import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { deals, pipelineStages, dealProducts } from "@/db/schema";
import { eq } from "drizzle-orm";
import { recordStockMovement } from "@/lib/inventory";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const deal = db.select().from(deals).where(eq(deals.id, id)).get();

  if (!deal) {
    return NextResponse.json(
      { error: "Deal no encontrado" },
      { status: 404 }
    );
  }

  return NextResponse.json(deal);
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON invalido" }, { status: 400 });
  }

  const existing = db.select().from(deals).where(eq(deals.id, id)).get();

  if (!existing) {
    return NextResponse.json(
      { error: "Deal no encontrado" },
      { status: 404 }
    );
  }

  // Only allow updating specific fields
  const updateData: Record<string, unknown> = { updatedAt: new Date() };
  if (body.title !== undefined) updateData.title = body.title;
  if (body.value !== undefined) updateData.value = body.value;
  if (body.stageId !== undefined) updateData.stageId = body.stageId;
  if (body.contactId !== undefined) updateData.contactId = body.contactId;
  if (body.expectedClose !== undefined) {
    updateData.expectedClose = body.expectedClose ? new Date(body.expectedClose) : null;
  }
  if (body.probability !== undefined) {
    updateData.probability = Math.max(0, Math.min(100, Number(body.probability)));
  }
  if (body.notes !== undefined) updateData.notes = body.notes;

  const result = db
    .update(deals)
    .set(updateData)
    .where(eq(deals.id, id))
    .returning()
    .get();

  // ============================================================
  // If the deal moved to a "won" stage, deduct stock for each
  // attached product (only those not yet deducted). This is best-effort:
  // if a product has insufficient stock we still allow the deal to be
  // marked won, but we record the issue silently. Negative stock is
  // prevented; movements skip products with isService or trackStock=false.
  // ============================================================
  if (
    body.stageId !== undefined &&
    body.stageId !== existing.stageId
  ) {
    const newStage = db
      .select()
      .from(pipelineStages)
      .where(eq(pipelineStages.id, body.stageId))
      .get();

    if (newStage?.isWon) {
      const lines = db
        .select()
        .from(dealProducts)
        .where(eq(dealProducts.dealId, id))
        .all();

      for (const line of lines) {
        if (line.stockDeducted) continue;
        const moveResult = recordStockMovement({
          productId: line.productId,
          type: "out",
          quantity: line.quantity,
          dealId: id,
          reason: `Venta - deal ${result.title}`,
          allowNegative: false,
        });
        if (moveResult.ok) {
          db.update(dealProducts)
            .set({ stockDeducted: true })
            .where(eq(dealProducts.id, line.id))
            .run();
        } else {
          // Log but don't block the deal transition
          console.warn(
            `[deal won] could not deduct stock for product ${line.productId}: ${moveResult.error}`
          );
        }
      }
    }
  }

  return NextResponse.json(result);
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const existing = db.select().from(deals).where(eq(deals.id, id)).get();

  if (!existing) {
    return NextResponse.json(
      { error: "Deal no encontrado" },
      { status: 404 }
    );
  }

  db.delete(deals).where(eq(deals.id, id)).run();
  return NextResponse.json({ success: true });
}
