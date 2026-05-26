import Database from "better-sqlite3";
import path from "path";
import fs from "fs";

const DB_PATH = path.join(process.cwd(), "data", "crm.db");

const dataDir = path.dirname(DB_PATH);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const sqlite = new Database(DB_PATH);
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = ON");

console.log("Seeding database...");

// Get pipeline stages
const stages = sqlite
  .prepare('SELECT id, name FROM pipeline_stages ORDER BY "order"')
  .all() as Array<{ id: string; name: string }>;

if (stages.length === 0) {
  console.error(
    "No pipeline stages found. Run the app first to create default stages."
  );
  process.exit(1);
}

const stageMap = new Map(stages.map((s) => [s.name, s.id]));
const now = Math.floor(Date.now() / 1000);
const day = 86400;

// Seed contacts
const contacts = [
  {
    id: crypto.randomUUID(),
    name: "Maria Garcia",
    email: "maria@techstartup.mx",
    phone: "+52 55 1234 5678",
    company: "TechStartup MX",
    source: "website",
    temperature: "hot",
    score: 85,
    notes: "Interesada en plan empresarial. Tiene equipo de 15 personas.",
    created_at: now - 5 * day,
    updated_at: now - 1 * day,
  },
  {
    id: crypto.randomUUID(),
    name: "Carlos Rodriguez",
    email: "carlos@inmobiliaria.com",
    phone: "+52 33 9876 5432",
    company: "Inmobiliaria Rodriguez",
    source: "referido",
    temperature: "warm",
    score: 60,
    notes: "Referido por Juan. Busca automatizar seguimiento de clientes.",
    created_at: now - 10 * day,
    updated_at: now - 3 * day,
  },
  {
    id: crypto.randomUUID(),
    name: "Ana Martinez",
    email: "ana@consultoria.mx",
    phone: "+52 81 5555 1234",
    company: "Martinez Consultores",
    source: "redes_sociales",
    temperature: "warm",
    score: 55,
    notes: "Nos contacto por LinkedIn. Consultoria de RRHH.",
    created_at: now - 7 * day,
    updated_at: now - 2 * day,
  },
  {
    id: crypto.randomUUID(),
    name: "Roberto Sanchez",
    email: "roberto@tienda.com",
    phone: "+52 55 7777 8888",
    company: "Tienda en Linea SA",
    source: "formulario",
    temperature: "cold",
    score: 25,
    notes: "Lleno formulario web. E-commerce de ropa.",
    created_at: now - 15 * day,
    updated_at: now - 15 * day,
  },
  {
    id: crypto.randomUUID(),
    name: "Laura Hernandez",
    email: "laura@agencia.mx",
    phone: "+52 33 4444 5555",
    company: "Agencia Creativa",
    source: "evento",
    temperature: "hot",
    score: 90,
    notes:
      "Conocida en evento de networking. Muy interesada, pidio demo inmediata.",
    created_at: now - 3 * day,
    updated_at: now,
  },
];

const insertContact = sqlite.prepare(
  `INSERT OR IGNORE INTO contacts (id, name, email, phone, company, source, temperature, score, notes, created_at, updated_at)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
);

for (const c of contacts) {
  insertContact.run(
    c.id,
    c.name,
    c.email,
    c.phone,
    c.company,
    c.source,
    c.temperature,
    c.score,
    c.notes,
    c.created_at,
    c.updated_at
  );
}

console.log(`Created ${contacts.length} contacts`);

// Seed deals
const dealData = [
  {
    id: crypto.randomUUID(),
    title: "Plan Empresarial - TechStartup MX",
    value: 250000, // $2,500.00
    stage_id: stageMap.get("Propuesta") || stages[2].id,
    contact_id: contacts[0].id,
    expected_close: now + 15 * day,
    probability: 70,
    notes: "Enviamos propuesta. Esperando respuesta del director.",
    created_at: now - 4 * day,
    updated_at: now - 1 * day,
  },
  {
    id: crypto.randomUUID(),
    title: "CRM Personalizado - Inmobiliaria",
    value: 180000, // $1,800.00
    stage_id: stageMap.get("Contactado") || stages[1].id,
    contact_id: contacts[1].id,
    expected_close: now + 30 * day,
    probability: 40,
    notes: "Primera llamada realizada. Agendamos demo para la proxima semana.",
    created_at: now - 8 * day,
    updated_at: now - 3 * day,
  },
  {
    id: crypto.randomUUID(),
    title: "Servicio Premium - Agencia Creativa",
    value: 450000, // $4,500.00
    stage_id: stageMap.get("Negociacion") || stages[3].id,
    contact_id: contacts[4].id,
    expected_close: now + 7 * day,
    probability: 85,
    notes: "Negociando precio. Muy probable que cierre esta semana.",
    created_at: now - 2 * day,
    updated_at: now,
  },
];

const insertDeal = sqlite.prepare(
  `INSERT OR IGNORE INTO deals (id, title, value, stage_id, contact_id, expected_close, probability, notes, created_at, updated_at)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
);

for (const d of dealData) {
  insertDeal.run(
    d.id,
    d.title,
    d.value,
    d.stage_id,
    d.contact_id,
    d.expected_close,
    d.probability,
    d.notes,
    d.created_at,
    d.updated_at
  );
}

console.log(`Created ${dealData.length} deals`);

// Seed activities
const activityData = [
  {
    id: crypto.randomUUID(),
    type: "email",
    description:
      "Envio de propuesta comercial con pricing y features del plan empresarial.",
    contact_id: contacts[0].id,
    deal_id: dealData[0].id,
    scheduled_at: null,
    completed_at: now - 2 * day,
    created_at: now - 2 * day,
  },
  {
    id: crypto.randomUUID(),
    type: "call",
    description:
      "Llamada de introduccion. Carlos mostro interes en automatizar su proceso.",
    contact_id: contacts[1].id,
    deal_id: dealData[1].id,
    scheduled_at: null,
    completed_at: now - 5 * day,
    created_at: now - 5 * day,
  },
  {
    id: crypto.randomUUID(),
    type: "meeting",
    description:
      "Reunion presencial en evento de networking. Intercambiamos tarjetas.",
    contact_id: contacts[4].id,
    deal_id: dealData[2].id,
    scheduled_at: null,
    completed_at: now - 3 * day,
    created_at: now - 3 * day,
  },
  {
    id: crypto.randomUUID(),
    type: "follow_up",
    description:
      "Dar seguimiento a Maria sobre la propuesta enviada. Preguntar si tiene dudas.",
    contact_id: contacts[0].id,
    deal_id: dealData[0].id,
    scheduled_at: now + 1 * day,
    completed_at: null,
    created_at: now,
  },
  {
    id: crypto.randomUUID(),
    type: "follow_up",
    description: "Agendar demo con Carlos para mostrar el CRM personalizado.",
    contact_id: contacts[1].id,
    deal_id: dealData[1].id,
    scheduled_at: now + 3 * day,
    completed_at: null,
    created_at: now,
  },
  {
    id: crypto.randomUUID(),
    type: "note",
    description:
      "Roberto parece no estar listo para comprar. Agregar a newsletter y dar seguimiento en 30 dias.",
    contact_id: contacts[3].id,
    deal_id: null,
    scheduled_at: null,
    completed_at: now - 10 * day,
    created_at: now - 10 * day,
  },
];

const insertActivity = sqlite.prepare(
  `INSERT OR IGNORE INTO activities (id, type, description, contact_id, deal_id, scheduled_at, completed_at, created_at)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
);

for (const a of activityData) {
  insertActivity.run(
    a.id,
    a.type,
    a.description,
    a.contact_id,
    a.deal_id,
    a.scheduled_at,
    a.completed_at,
    a.created_at
  );
}

console.log(`Created ${activityData.length} activities`);

// ============================================================
// HVAC product catalog seed
// ============================================================
console.log("Seeding HVAC product catalog...");

const insertCategory = sqlite.prepare(
  `INSERT OR IGNORE INTO product_categories (id, name, description, "order", is_active, created_at)
   VALUES (?, ?, ?, ?, 1, ?)`
);

const insertProduct = sqlite.prepare(
  `INSERT OR IGNORE INTO products (id, sku, name, brand, category_id, description, price, cost, stock, min_stock, track_stock, is_service, attributes, is_active, created_at, updated_at)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
);

const insertMovement = sqlite.prepare(
  `INSERT INTO stock_movements (id, product_id, type, quantity, deal_id, reason, stock_after, created_at)
   VALUES (?, ?, 'in', ?, NULL, 'Stock inicial', ?, ?)`
);

// Categories
type CatSeed = { id: string; name: string; description: string; order: number };
const categories: CatSeed[] = [
  {
    id: crypto.randomUUID(),
    name: "Split Inverter",
    description: "Aires acondicionados Split con tecnología Inverter (ahorro energético)",
    order: 1,
  },
  {
    id: crypto.randomUUID(),
    name: "Split Convencional",
    description: "Aires Split tradicionales",
    order: 2,
  },
  {
    id: crypto.randomUUID(),
    name: "Multi-Split",
    description: "Sistemas multi-zona",
    order: 3,
  },
  {
    id: crypto.randomUUID(),
    name: "Cassette / Ducto",
    description: "Equipos de techo para oficinas y locales",
    order: 4,
  },
  {
    id: crypto.randomUUID(),
    name: "Portátil",
    description: "Aires portátiles sin instalación",
    order: 5,
  },
  {
    id: crypto.randomUUID(),
    name: "Servicios",
    description: "Instalación, mantenimiento, reparaciones",
    order: 6,
  },
  {
    id: crypto.randomUUID(),
    name: "Repuestos & Accesorios",
    description: "Filtros, gases, controles, tuberías",
    order: 7,
  },
];

for (const c of categories) {
  insertCategory.run(c.id, c.name, c.description, c.order, now);
}

const catMap = new Map(categories.map((c) => [c.name, c.id]));

// Products — reference prices are illustrative for Peru (S/, cents)
// Sale prices are stored as integer cents.
type ProdSeed = {
  sku: string;
  name: string;
  brand: string;
  category: string;
  description: string;
  priceSoles: number;
  costSoles: number;
  stock: number;
  minStock: number;
  isService?: boolean;
  attributes?: Record<string, string>;
};

const productData: ProdSeed[] = [
  // Split Inverter
  {
    sku: "SPLIT-LG-9K-INV",
    name: "Split LG Dualcool Inverter 9,000 BTU",
    brand: "LG",
    category: "Split Inverter",
    description: "Para ambientes de hasta 14 m². Tecnología DUAL Inverter, garantía 5 años en compresor.",
    priceSoles: 1899,
    costSoles: 1400,
    stock: 5,
    minStock: 2,
    attributes: { btu: "9000", voltage: "220V", technology: "Inverter", area: "hasta 14m²" },
  },
  {
    sku: "SPLIT-LG-12K-INV",
    name: "Split LG Dualcool Inverter 12,000 BTU",
    brand: "LG",
    category: "Split Inverter",
    description: "Para ambientes de hasta 20 m². Wi-Fi, control por app.",
    priceSoles: 2399,
    costSoles: 1750,
    stock: 8,
    minStock: 3,
    attributes: { btu: "12000", voltage: "220V", technology: "Inverter", area: "hasta 20m²" },
  },
  {
    sku: "SPLIT-LG-18K-INV",
    name: "Split LG Dualcool Inverter 18,000 BTU",
    brand: "LG",
    category: "Split Inverter",
    description: "Para ambientes de hasta 30 m². Plasmaster Ionizer Plus.",
    priceSoles: 3299,
    costSoles: 2400,
    stock: 4,
    minStock: 2,
    attributes: { btu: "18000", voltage: "220V", technology: "Inverter", area: "hasta 30m²" },
  },
  {
    sku: "SPLIT-LG-24K-INV",
    name: "Split LG Dualcool Inverter 24,000 BTU",
    brand: "LG",
    category: "Split Inverter",
    description: "Para ambientes de hasta 40 m².",
    priceSoles: 4499,
    costSoles: 3300,
    stock: 2,
    minStock: 1,
    attributes: { btu: "24000", voltage: "220V", technology: "Inverter", area: "hasta 40m²" },
  },
  {
    sku: "SPLIT-SAM-12K-INV",
    name: "Split Samsung Inverter WindFree 12,000 BTU",
    brand: "Samsung",
    category: "Split Inverter",
    description: "Modo WindFree (sin corrientes directas de aire). Ideal dormitorios.",
    priceSoles: 2599,
    costSoles: 1900,
    stock: 6,
    minStock: 2,
    attributes: { btu: "12000", voltage: "220V", technology: "Inverter" },
  },
  {
    sku: "SPLIT-DAI-12K-INV",
    name: "Split Daikin Inverter Eco 12,000 BTU",
    brand: "Daikin",
    category: "Split Inverter",
    description: "Refrigerante R32. Compresor con garantía 10 años.",
    priceSoles: 2799,
    costSoles: 2050,
    stock: 3,
    minStock: 2,
    attributes: { btu: "12000", voltage: "220V", technology: "Inverter", refrigerant: "R32" },
  },
  {
    sku: "SPLIT-MID-12K-INV",
    name: "Split Midea Xtreme Inverter 12,000 BTU",
    brand: "Midea",
    category: "Split Inverter",
    description: "Económico con tecnología Inverter. Buena relación calidad-precio.",
    priceSoles: 1799,
    costSoles: 1300,
    stock: 10,
    minStock: 3,
    attributes: { btu: "12000", voltage: "220V", technology: "Inverter" },
  },

  // Split Convencional
  {
    sku: "SPLIT-LG-12K-CONV",
    name: "Split LG Convencional 12,000 BTU",
    brand: "LG",
    category: "Split Convencional",
    description: "Solo frío, tecnología convencional. Económico.",
    priceSoles: 1599,
    costSoles: 1150,
    stock: 4,
    minStock: 2,
    attributes: { btu: "12000", voltage: "220V", technology: "Convencional" },
  },
  {
    sku: "SPLIT-YK-12K-CONV",
    name: "Split York 12,000 BTU",
    brand: "York",
    category: "Split Convencional",
    description: "Marca americana, durable. Frío.",
    priceSoles: 1499,
    costSoles: 1050,
    stock: 3,
    minStock: 2,
    attributes: { btu: "12000", voltage: "220V" },
  },

  // Multi-split
  {
    sku: "MULTI-LG-2X1",
    name: "Multi-split LG 2x1 (12k + 12k BTU)",
    brand: "LG",
    category: "Multi-Split",
    description: "Una condensadora con dos evaporadoras de 12,000 BTU cada una.",
    priceSoles: 5999,
    costSoles: 4400,
    stock: 1,
    minStock: 1,
    attributes: { btu: "24000_total", configuration: "2x1" },
  },

  // Cassette / Ducto
  {
    sku: "CAS-DAI-36K",
    name: "Cassette Daikin 36,000 BTU 4 vías",
    brand: "Daikin",
    category: "Cassette / Ducto",
    description: "Para oficinas y locales comerciales hasta 60 m².",
    priceSoles: 8499,
    costSoles: 6200,
    stock: 2,
    minStock: 1,
    attributes: { btu: "36000", voltage: "380V", type: "Cassette 4 vías" },
  },

  // Portátil
  {
    sku: "PORT-MID-12K",
    name: "Aire portátil Midea 12,000 BTU",
    brand: "Midea",
    category: "Portátil",
    description: "Sin instalación, ruedas, manguera de salida.",
    priceSoles: 1399,
    costSoles: 1000,
    stock: 4,
    minStock: 2,
    attributes: { btu: "12000", voltage: "220V", type: "Portátil" },
  },

  // Servicios
  {
    sku: "SERV-INST-RES",
    name: "Instalación split residencial",
    brand: "Clima Power",
    category: "Servicios",
    description: "Incluye accesorios básicos: hasta 3m de tubería, soporte, base y conexión eléctrica.",
    priceSoles: 350,
    costSoles: 150,
    stock: 0,
    minStock: 0,
    isService: true,
  },
  {
    sku: "SERV-INST-COM",
    name: "Instalación split comercial / >12K BTU",
    brand: "Clima Power",
    category: "Servicios",
    description: "Equipos de oficina o capacidad mayor a 12,000 BTU.",
    priceSoles: 550,
    costSoles: 250,
    stock: 0,
    minStock: 0,
    isService: true,
  },
  {
    sku: "SERV-MANT-BASIC",
    name: "Mantenimiento preventivo",
    brand: "Clima Power",
    category: "Servicios",
    description: "Limpieza de filtros, evaporador y condensador. Recomendado cada 6 meses.",
    priceSoles: 180,
    costSoles: 60,
    stock: 0,
    minStock: 0,
    isService: true,
  },
  {
    sku: "SERV-RECARGA",
    name: "Recarga de gas refrigerante",
    brand: "Clima Power",
    category: "Servicios",
    description: "Incluye búsqueda de fugas y recarga estándar.",
    priceSoles: 280,
    costSoles: 120,
    stock: 0,
    minStock: 0,
    isService: true,
  },

  // Accesorios
  {
    sku: "ACC-TUB-COBRE",
    name: "Tubería de cobre (metro adicional)",
    brand: "Genérico",
    category: "Repuestos & Accesorios",
    description: "Cobre 1/4 + 3/8 con aislamiento. Precio por metro lineal.",
    priceSoles: 45,
    costSoles: 22,
    stock: 50,
    minStock: 10,
  },
  {
    sku: "ACC-SOPORTE",
    name: "Soporte de pared para condensadora",
    brand: "Genérico",
    category: "Repuestos & Accesorios",
    description: "Soporte de fierro reforzado.",
    priceSoles: 65,
    costSoles: 30,
    stock: 15,
    minStock: 5,
  },
];

let productsInserted = 0;
for (const p of productData) {
  const id = crypto.randomUUID();
  const categoryId = catMap.get(p.category) || null;
  const priceCents = Math.round(p.priceSoles * 100);
  const costCents = Math.round(p.costSoles * 100);
  const isService = p.isService ? 1 : 0;
  const trackStock = p.isService ? 0 : 1;
  const attrs = p.attributes ? JSON.stringify(p.attributes) : null;

  const result = insertProduct.run(
    id,
    p.sku,
    p.name,
    p.brand,
    categoryId,
    p.description,
    priceCents,
    costCents,
    p.stock,
    p.minStock,
    trackStock,
    isService,
    attrs,
    now,
    now
  );

  // Only insert stock movement if the product row was actually inserted (not ignored)
  if (result.changes > 0 && !p.isService && p.stock > 0) {
    insertMovement.run(
      crypto.randomUUID(),
      id,
      p.stock,
      p.stock,
      now
    );
  }
  productsInserted++;
}

console.log(`Created ${categories.length} categories and ${productsInserted} products`);

console.log("Seed complete!");

sqlite.close();
