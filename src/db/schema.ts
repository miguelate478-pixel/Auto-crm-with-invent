import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const contacts = sqliteTable("contacts", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name").notNull(),
  email: text("email"),
  phone: text("phone"),
  company: text("company"),
  source: text("source").notNull().default("otro"),
  temperature: text("temperature").notNull().default("cold"),
  score: integer("score").notNull().default(0),
  notes: text("notes"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const pipelineStages = sqliteTable("pipeline_stages", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name").notNull(),
  order: integer("order").notNull(),
  color: text("color").notNull().default("#64748b"),
  isWon: integer("is_won", { mode: "boolean" }).notNull().default(false),
  isLost: integer("is_lost", { mode: "boolean" }).notNull().default(false),
});

export const deals = sqliteTable("deals", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  title: text("title").notNull(),
  value: integer("value").notNull().default(0),
  stageId: text("stage_id")
    .notNull()
    .references(() => pipelineStages.id),
  contactId: text("contact_id")
    .notNull()
    .references(() => contacts.id),
  expectedClose: integer("expected_close", { mode: "timestamp" }),
  probability: integer("probability").notNull().default(0),
  notes: text("notes"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const activities = sqliteTable("activities", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  type: text("type").notNull(),
  description: text("description").notNull(),
  contactId: text("contact_id")
    .notNull()
    .references(() => contacts.id),
  dealId: text("deal_id").references(() => deals.id),
  scheduledAt: integer("scheduled_at", { mode: "timestamp" }),
  completedAt: integer("completed_at", { mode: "timestamp" }),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const crmSettings = sqliteTable("crm_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

// ============================================================
// WhatsApp module — Phase 1: inbox integrated into the CRM
// ============================================================

// Your business WhatsApp numbers (you can have multiple, e.g. personal + Clima Power)
export const whatsappNumbers = sqliteTable("whatsapp_numbers", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  label: text("label").notNull(), // "Clima Power Ventas", "Personal", etc.
  phoneNumberId: text("phone_number_id").notNull().unique(), // Meta's phone_number_id
  displayPhone: text("display_phone").notNull(), // "+51 999 999 999" for the UI
  accessToken: text("access_token"), // optional per-line override
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  isDefault: integer("is_default", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// One conversation per (customer phone + your business number)
export const conversations = sqliteTable("conversations", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  contactId: text("contact_id").references(() => contacts.id), // auto-linked when match
  whatsappNumberId: text("whatsapp_number_id")
    .notNull()
    .references(() => whatsappNumbers.id),
  customerPhone: text("customer_phone").notNull(), // E.164: 51999999999
  customerName: text("customer_name"), // from the WhatsApp profile
  lastMessageAt: integer("last_message_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  lastMessagePreview: text("last_message_preview"),
  unreadCount: integer("unread_count").notNull().default(0),
  isArchived: integer("is_archived", { mode: "boolean" })
    .notNull()
    .default(false),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Individual messages
export const messages = sqliteTable("messages", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  conversationId: text("conversation_id")
    .notNull()
    .references(() => conversations.id),
  whatsappMessageId: text("whatsapp_message_id"), // wamid from Meta, for idempotency
  direction: text("direction").notNull(), // "inbound" | "outbound"
  type: text("type").notNull().default("text"), // text | image | document | audio | template
  content: text("content"), // text body or caption
  mediaUrl: text("media_url"), // media URL when applicable
  mediaMimeType: text("media_mime_type"),
  status: text("status").notNull().default("sent"), // sent | delivered | read | failed
  errorMessage: text("error_message"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// ============================================================
// Inventory module — Phase 3
// ============================================================

// Product categories. For HVAC, examples: "Split Inverter", "Split convencional",
// "Multi-split", "Cassette", "Ducto", "Ventana", "Portatil".
// Generic enough to work for any business that adopts the CRM.
export const productCategories = sqliteTable("product_categories", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name").notNull().unique(),
  description: text("description"),
  order: integer("order").notNull().default(0),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Products (or services). Prices in cents (PEN by default) to avoid floats.
// `attributes` is a JSON blob for category-specific fields (BTU, voltage, etc.).
export const products = sqliteTable("products", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  sku: text("sku").notNull().unique(),
  name: text("name").notNull(),
  brand: text("brand"),
  categoryId: text("category_id").references(() => productCategories.id),
  description: text("description"),
  // pricing — all amounts in cents to avoid float issues. Currency in settings.
  price: integer("price").notNull().default(0), // sale price
  cost: integer("cost").notNull().default(0), // cost price (for margin)
  // inventory
  stock: integer("stock").notNull().default(0),
  minStock: integer("min_stock").notNull().default(0), // alert threshold
  trackStock: integer("track_stock", { mode: "boolean" })
    .notNull()
    .default(true), // false for services
  isService: integer("is_service", { mode: "boolean" })
    .notNull()
    .default(false),
  // domain attributes (HVAC: btu, voltage, technology, etc.)
  attributes: text("attributes"), // JSON string
  imageUrl: text("image_url"),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Stock movements — append-only audit log of every change.
// Types: "in" (compra/restock), "out" (venta), "adjust" (ajuste manual),
//        "return" (devolucion), "loss" (merma)
export const stockMovements = sqliteTable("stock_movements", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  productId: text("product_id")
    .notNull()
    .references(() => products.id),
  type: text("type").notNull(), // in | out | adjust | return | loss
  quantity: integer("quantity").notNull(), // positive integer; sign comes from `type`
  // optional context
  dealId: text("deal_id").references(() => deals.id),
  reason: text("reason"), // free text: "Compra a proveedor X", "Venta deal Y"
  // stock snapshot after the movement (helps reconstruct history)
  stockAfter: integer("stock_after").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Many-to-many between deals and products (what equipment a deal sells).
export const dealProducts = sqliteTable("deal_products", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  dealId: text("deal_id")
    .notNull()
    .references(() => deals.id),
  productId: text("product_id")
    .notNull()
    .references(() => products.id),
  quantity: integer("quantity").notNull().default(1),
  // snapshot of price at the time it was added (deal may differ from current list)
  unitPrice: integer("unit_price").notNull(),
  discount: integer("discount").notNull().default(0), // cents, applied to subtotal
  notes: text("notes"),
  // flag set to true when stock has been deducted (deal won) to avoid double-deduction
  stockDeducted: integer("stock_deducted", { mode: "boolean" })
    .notNull()
    .default(false),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});
