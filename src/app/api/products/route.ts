import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { products, productCategories, stockMovements } from "@/db/schema";
import { and, asc, eq, like, or, type SQL } from "drizzle-orm";
import { parseMoneyToCents } from "@/lib/money";

/**
 * GET /api/products?search=&category=&lowStock=&service=&active=
 * Joins category for convenience and supports filters.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search")?.trim();
  const categoryId = searchParams.get("category")?.trim();
  const lowStock = searchParams.get("lowStock") === "true";
  const onlyServices = searchParams.get("service") === "true";
  const onlyProducts = searchParams.get("service") === "false";
  const activeParam = searchParams.get("active");

  const conditions: SQL[] = [];

  if (activeParam === "true") conditions.push(eq(products.isActive, true));
  if (activeParam === "false") conditions.push(eq(products.isActive, false));

  if (categoryId) conditions.push(eq(products.categoryId, categoryId));
  if (onlyServices) conditions.push(eq(products.isService, true));
  if (onlyProducts) conditions.push(eq(products.isService, false));

  if (search) {
    const searchCond = or(
      like(products.name, `%${search}%`),
      like(products.sku, `%${search}%`),
      like(products.brand, `%${search}%`),
      like(products.description, `%${search}%`)
    );
    if (searchCond) conditions.push(searchCond);
  }

  let query = db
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
    .$dynamic();

  if (conditions.length > 0) {
    query = query.where(and(...conditions));
  }

  let rows = query.orderBy(asc(products.name)).all();

  if (lowStock) {
    rows = rows.filter(
      (p) =>
        p.trackStock &&
        !p.isService &&
        p.minStock > 0 &&
        p.stock <= p.minStock
    );
  }

  return NextResponse.json(rows);
}

/**
 * POST /api/products
 * Body:
 *   sku, name, brand?, categoryId?, description?, price, cost?,
 *   stock?, minStock?, trackStock?, isService?, attributes? (object)
 */
export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const sku = (body.sku as string)?.trim();
  const name = (body.name as string)?.trim();
  if (!sku || !name) {
    return NextResponse.json(
      { error: "sku and name are required" },
      { status: 400 }
    );
  }

  const price = parseMoneyToCents(body.price as string | number);
  if (price === null) {
    return NextResponse.json({ error: "price is required" }, { status: 400 });
  }
  const cost = parseMoneyToCents(body.cost as string | number) ?? 0;
  const stock =
    typeof body.stock === "number" ? Math.max(0, Math.floor(body.stock)) : 0;
  const minStock =
    typeof body.minStock === "number"
      ? Math.max(0, Math.floor(body.minStock))
      : 0;
  const isService = Boolean(body.isService);
  const trackStock = isService ? false : body.trackStock !== false;

  let attributesJson: string | null = null;
  if (body.attributes !== undefined && body.attributes !== null) {
    if (typeof body.attributes === "string") {
      attributesJson = body.attributes;
    } else if (typeof body.attributes === "object") {
      attributesJson = JSON.stringify(body.attributes);
    }
  }

  try {
    const inserted = db
      .insert(products)
      .values({
        sku,
        name,
        brand: (body.brand as string)?.trim() || null,
        categoryId: (body.categoryId as string) || null,
        description: (body.description as string) || null,
        price,
        cost,
        stock,
        minStock,
        trackStock,
        isService,
        attributes: attributesJson,
        imageUrl: (body.imageUrl as string) || null,
        isActive: body.isActive !== false,
      })
      .returning()
      .get();

    // Record initial stock as an "in" movement so we have audit history
    if (trackStock && stock > 0) {
      db.insert(stockMovements)
        .values({
          productId: inserted.id,
          type: "in",
          quantity: stock,
          reason: "Stock inicial",
          stockAfter: stock,
        })
        .run();
    }

    return NextResponse.json(inserted, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    // Likely SKU already exists
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
