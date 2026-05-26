import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { products, productCategories, stockMovements } from "@/db/schema";
import { eq } from "drizzle-orm";
import { parseMoneyToCents } from "@/lib/money";

/**
 * POST /api/products/import
 * Body: { rows: ImportRow[] }
 *
 * Each row:
 *   sku*, name*, price*, cost?, brand?, category?, description?,
 *   stock?, minStock?, isService?, btu?, voltage?, technology?
 *
 * Category is matched by name (case-insensitive). If not found, it's created.
 * SKU duplicates are skipped (upsert: update if exists).
 */

interface ImportRow {
  sku: string;
  name: string;
  price: string | number;
  cost?: string | number;
  brand?: string;
  category?: string;
  description?: string;
  stock?: string | number;
  minStock?: string | number;
  isService?: string | boolean;
  btu?: string;
  voltage?: string;
  technology?: string;
}

interface ImportResult {
  created: number;
  updated: number;
  skipped: number;
  errors: Array<{ row: number; sku: string; error: string }>;
}

export async function POST(request: NextRequest) {
  let body: { rows: ImportRow[] };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const rows = body.rows;
  if (!Array.isArray(rows) || rows.length === 0) {
    return NextResponse.json({ error: "No rows provided" }, { status: 400 });
  }
  if (rows.length > 1000) {
    return NextResponse.json({ error: "Max 1000 rows per import" }, { status: 400 });
  }

  // Cache category name → id to avoid repeated queries
  const categoryCache = new Map<string, string>();

  const getOrCreateCategory = (name: string): string | null => {
    if (!name?.trim()) return null;
    const key = name.trim().toLowerCase();
    if (categoryCache.has(key)) return categoryCache.get(key)!;

    // Try to find existing
    const existing = db
      .select({ id: productCategories.id })
      .from(productCategories)
      .all()
      .find((c) => {
        // We need the name — re-query with name filter
        return false; // handled below
      });

    // Query by name
    const allCats = db.select().from(productCategories).all();
    const found = allCats.find((c) => c.name.toLowerCase() === key);
    if (found) {
      categoryCache.set(key, found.id);
      return found.id;
    }

    // Create new category
    const inserted = db
      .insert(productCategories)
      .values({ name: name.trim(), order: 99 })
      .returning()
      .get();
    categoryCache.set(key, inserted.id);
    return inserted.id;
  };

  const result: ImportResult = { created: 0, updated: 0, skipped: 0, errors: [] };

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const rowNum = i + 1;

    try {
      const sku = String(row.sku ?? "").trim();
      const name = String(row.name ?? "").trim();

      if (!sku) {
        result.errors.push({ row: rowNum, sku: sku || "—", error: "SKU vacío" });
        result.skipped++;
        continue;
      }
      if (!name) {
        result.errors.push({ row: rowNum, sku, error: "Nombre vacío" });
        result.skipped++;
        continue;
      }

      const price = parseMoneyToCents(row.price);
      if (price === null || price < 0) {
        result.errors.push({ row: rowNum, sku, error: "Precio inválido" });
        result.skipped++;
        continue;
      }

      const cost = parseMoneyToCents(row.cost ?? 0) ?? 0;
      const stock = Math.max(0, Math.floor(Number(row.stock ?? 0)));
      const minStock = Math.max(0, Math.floor(Number(row.minStock ?? 0)));
      const isService =
        row.isService === true ||
        String(row.isService ?? "").toLowerCase() === "true" ||
        String(row.isService ?? "").toLowerCase() === "si" ||
        String(row.isService ?? "").toLowerCase() === "sí" ||
        String(row.isService ?? "").toLowerCase() === "yes" ||
        String(row.isService ?? "").toLowerCase() === "1";
      const trackStock = !isService;

      const categoryId = row.category ? getOrCreateCategory(String(row.category)) : null;

      // Build attributes
      const attrs: Record<string, string> = {};
      if (row.btu) attrs.btu = String(row.btu);
      if (row.voltage) attrs.voltage = String(row.voltage);
      if (row.technology) attrs.technology = String(row.technology);
      const attributesJson = Object.keys(attrs).length > 0 ? JSON.stringify(attrs) : null;

      // Check if SKU already exists
      const existing = db
        .select({ id: products.id, stock: products.stock })
        .from(products)
        .where(eq(products.sku, sku))
        .get();

      if (existing) {
        // Update existing product
        db.update(products)
          .set({
            name,
            brand: String(row.brand ?? "").trim() || null,
            categoryId,
            description: String(row.description ?? "").trim() || null,
            price,
            cost,
            minStock,
            isService,
            trackStock,
            attributes: attributesJson,
            updatedAt: new Date(),
          })
          .where(eq(products.id, existing.id))
          .run();

        // If stock changed, record adjustment
        if (trackStock && stock !== existing.stock) {
          const diff = stock - existing.stock;
          db.insert(stockMovements)
            .values({
              productId: existing.id,
              type: diff > 0 ? "in" : "adjust",
              quantity: Math.abs(diff),
              reason: "Importación masiva",
              stockAfter: stock,
            })
            .run();
          db.update(products)
            .set({ stock })
            .where(eq(products.id, existing.id))
            .run();
        }

        result.updated++;
      } else {
        // Insert new product
        const inserted = db
          .insert(products)
          .values({
            sku,
            name,
            brand: String(row.brand ?? "").trim() || null,
            categoryId,
            description: String(row.description ?? "").trim() || null,
            price,
            cost,
            stock,
            minStock,
            trackStock,
            isService,
            attributes: attributesJson,
            isActive: true,
          })
          .returning()
          .get();

        if (trackStock && stock > 0) {
          db.insert(stockMovements)
            .values({
              productId: inserted.id,
              type: "in",
              quantity: stock,
              reason: "Stock inicial (importación)",
              stockAfter: stock,
            })
            .run();
        }

        result.created++;
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error desconocido";
      result.errors.push({ row: rowNum, sku: String(row.sku ?? ""), error: msg });
      result.skipped++;
    }
  }

  return NextResponse.json(result, { status: 200 });
}
