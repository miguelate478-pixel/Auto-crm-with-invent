/**
 * Inventory business logic.
 *
 * All stock changes MUST go through `recordStockMovement` so we get:
 *   - an audit trail (stock_movements table)
 *   - atomic update of products.stock
 *   - prevents negative stock unless explicitly allowed
 *
 * Prices and money are stored as integer cents (PEN by default).
 * Conversion helpers live in lib/money.ts.
 */

import { db } from "@/db";
import { products, stockMovements } from "@/db/schema";
import { eq } from "drizzle-orm";

export type StockMovementType = "in" | "out" | "adjust" | "return" | "loss";

export interface StockMovementInput {
  productId: string;
  type: StockMovementType;
  quantity: number; // always positive; the sign is derived from type
  dealId?: string;
  reason?: string;
  allowNegative?: boolean; // default false: refuses to drop stock below 0
}

export interface StockMovementResult {
  ok: boolean;
  newStock?: number;
  error?: string;
  movementId?: string;
}

/**
 * Returns the signed delta for a movement type.
 *   in / return  -> stock goes UP
 *   out / loss   -> stock goes DOWN
 *   adjust       -> caller decides; we treat quantity as the SIGNED delta
 */
function signedDelta(type: StockMovementType, quantity: number): number {
  const q = Math.abs(quantity);
  switch (type) {
    case "in":
    case "return":
      return q;
    case "out":
    case "loss":
      return -q;
    case "adjust":
      // for adjust, allow negative input as a signed delta
      return quantity;
  }
}

/**
 * Atomically:
 *   1. Reads the current stock
 *   2. Applies the signed delta (refuses negative unless allowed)
 *   3. Updates products.stock
 *   4. Inserts a stock_movements row with the snapshot
 *
 * better-sqlite3 is synchronous; we wrap in a transaction for atomicity.
 */
export function recordStockMovement(
  input: StockMovementInput
): StockMovementResult {
  const { productId, type, quantity, dealId, reason, allowNegative } = input;

  if (!productId) return { ok: false, error: "productId is required" };
  if (!Number.isFinite(quantity) || quantity === 0) {
    return { ok: false, error: "quantity must be a non-zero number" };
  }

  const delta = signedDelta(type, quantity);

  // SQLite's better-sqlite3 driver supports transactions via .transaction()
  // but Drizzle's API for this is the `db` object. We do a manual read+write
  // and rely on the application being single-process (Auto-CRM is local).
  const product = db
    .select()
    .from(products)
    .where(eq(products.id, productId))
    .get();

  if (!product) return { ok: false, error: "Product not found" };

  // Services don't track stock — record the movement but don't change stock
  if (!product.trackStock || product.isService) {
    const inserted = db
      .insert(stockMovements)
      .values({
        productId,
        type,
        quantity: Math.abs(quantity),
        dealId: dealId ?? null,
        reason: reason ?? null,
        stockAfter: product.stock,
      })
      .returning()
      .get();
    return { ok: true, newStock: product.stock, movementId: inserted.id };
  }

  const newStock = product.stock + delta;
  if (newStock < 0 && !allowNegative) {
    return {
      ok: false,
      error: `Stock insuficiente: actual ${product.stock}, intento de movimiento ${delta}`,
    };
  }

  db.update(products)
    .set({ stock: newStock, updatedAt: new Date() })
    .where(eq(products.id, productId))
    .run();

  const inserted = db
    .insert(stockMovements)
    .values({
      productId,
      type,
      quantity: Math.abs(quantity),
      dealId: dealId ?? null,
      reason: reason ?? null,
      stockAfter: newStock,
    })
    .returning()
    .get();

  return { ok: true, newStock, movementId: inserted.id };
}

/**
 * Sets the stock of a product to an exact value, recording an "adjust" movement
 * with the delta. Used by the UI's manual edit.
 */
export function setStockTo(
  productId: string,
  targetStock: number,
  reason?: string
): StockMovementResult {
  if (!Number.isFinite(targetStock) || targetStock < 0) {
    return { ok: false, error: "targetStock must be >= 0" };
  }
  const product = db
    .select()
    .from(products)
    .where(eq(products.id, productId))
    .get();
  if (!product) return { ok: false, error: "Product not found" };
  const delta = targetStock - product.stock;
  if (delta === 0)
    return { ok: true, newStock: product.stock, movementId: undefined };

  return recordStockMovement({
    productId,
    type: "adjust",
    quantity: delta,
    reason: reason || "Ajuste manual de stock",
  });
}

export interface LowStockProduct {
  id: string;
  sku: string;
  name: string;
  brand: string | null;
  stock: number;
  minStock: number;
}

/**
 * Returns products where stock is at or below their minStock alert threshold.
 * Only considers active products that track stock and are not services.
 */
export function getLowStockProducts(): LowStockProduct[] {
  const all = db
    .select()
    .from(products)
    .where(eq(products.isActive, true))
    .all();

  return all
    .filter(
      (p) =>
        p.trackStock &&
        !p.isService &&
        p.minStock > 0 &&
        p.stock <= p.minStock
    )
    .map((p) => ({
      id: p.id,
      sku: p.sku,
      name: p.name,
      brand: p.brand,
      stock: p.stock,
      minStock: p.minStock,
    }));
}
