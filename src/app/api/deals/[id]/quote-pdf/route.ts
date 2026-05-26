import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { deals, contacts, dealProducts, products, pipelineStages } from "@/db/schema";
import { eq } from "drizzle-orm";
// eslint-disable-next-line @typescript-eslint/no-require-imports
const PDFDocument = require("pdfkit");

// ─── Company config (edit here or load from crm_settings) ────────────────────
const COMPANY = {
  name: "Clima Power S.A.C.",
  ruc: "20XXXXXXXXX",
  address: "Av. Principal 123, Lima, Perú",
  phone: "+51 999 999 999",
  email: "ventas@climapower.pe",
  website: "www.climapower.pe",
  primaryColor: "#4f46e5",   // indigo-600
  accentColor:  "#7c3aed",   // violet-600
};

const IGV_RATE = 0.18;

// ─── Helpers ─────────────────────────────────────────────────────────────────
function formatSoles(cents: number): string {
  return `S/ ${(cents / 100).toLocaleString("es-PE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(d: Date | number | null): string {
  if (!d) return "—";
  const date = d instanceof Date ? d : new Date(d < 1e12 ? d * 1000 : d);
  return date.toLocaleDateString("es-PE", { day: "2-digit", month: "long", year: "numeric" });
}

function hexToRgb(hex: string): [number, number, number] {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return [r, g, b];
}

// ─── Route ───────────────────────────────────────────────────────────────────
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  // ── Fetch data ──────────────────────────────────────────────────────────────
  const deal = db.select().from(deals).where(eq(deals.id, id)).get();
  if (!deal) return NextResponse.json({ error: "Deal not found" }, { status: 404 });

  const contact = db.select().from(contacts).where(eq(contacts.id, deal.contactId)).get();
  const stage = db.select().from(pipelineStages).where(eq(pipelineStages.id, deal.stageId)).get();

  const lines = db
    .select({
      id: dealProducts.id,
      productName: products.name,
      productSku: products.sku,
      productBrand: products.brand,
      description: products.description,
      quantity: dealProducts.quantity,
      unitPrice: dealProducts.unitPrice,
      discount: dealProducts.discount,
      notes: dealProducts.notes,
      isService: products.isService,
    })
    .from(dealProducts)
    .leftJoin(products, eq(dealProducts.productId, products.id))
    .where(eq(dealProducts.dealId, id))
    .all();

  // ── Totals ──────────────────────────────────────────────────────────────────
  const subtotal = lines.reduce((acc, r) => acc + r.unitPrice * r.quantity - r.discount, 0);
  const igv = Math.round(subtotal * IGV_RATE);
  const total = subtotal + igv;

  // ── Quote number ────────────────────────────────────────────────────────────
  const quoteNum = `COT-${new Date().getFullYear()}-${id.slice(0, 6).toUpperCase()}`;
  const today = new Date();
  const validUntil = new Date(today.getTime() + 15 * 24 * 60 * 60 * 1000);

  // ── Build PDF ───────────────────────────────────────────────────────────────
  const doc = new PDFDocument({
    size: "A4",
    margins: { top: 50, bottom: 50, left: 50, right: 50 },
    info: {
      Title: `Cotización ${quoteNum}`,
      Author: COMPANY.name,
      Subject: deal.title,
    },
  });

  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));

  const [pr, pg, pb] = hexToRgb(COMPANY.primaryColor);
  const [ar, ag, ab] = hexToRgb(COMPANY.accentColor);

  const PAGE_W = 595.28;
  const MARGIN = 50;
  const CONTENT_W = PAGE_W - MARGIN * 2;

  // ════════════════════════════════════════════════════════════════════════════
  // HEADER BAND
  // ════════════════════════════════════════════════════════════════════════════
  doc.rect(0, 0, PAGE_W, 110).fill([pr, pg, pb]);

  // Gradient overlay (simulate with a lighter rect)
  doc.rect(PAGE_W / 2, 0, PAGE_W / 2, 110).fill([ar, ag, ab]);

  // Company name
  doc
    .fillColor("white")
    .font("Helvetica-Bold")
    .fontSize(22)
    .text(COMPANY.name, MARGIN, 28, { width: 280 });

  doc
    .font("Helvetica")
    .fontSize(8)
    .fillColor("rgba(255,255,255,0.8)")
    .text(`RUC: ${COMPANY.ruc}`, MARGIN, 56)
    .text(COMPANY.address, MARGIN, 68)
    .text(`${COMPANY.phone}  ·  ${COMPANY.email}`, MARGIN, 80);

  // COTIZACIÓN label (right side)
  doc
    .fillColor("white")
    .font("Helvetica-Bold")
    .fontSize(28)
    .text("COTIZACIÓN", 350, 22, { width: 195, align: "right" });

  doc
    .font("Helvetica")
    .fontSize(9)
    .fillColor("rgba(255,255,255,0.9)")
    .text(quoteNum, 350, 58, { width: 195, align: "right" });

  doc
    .fontSize(8)
    .fillColor("rgba(255,255,255,0.75)")
    .text(`Fecha: ${formatDate(today)}`, 350, 72, { width: 195, align: "right" })
    .text(`Válida hasta: ${formatDate(validUntil)}`, 350, 84, { width: 195, align: "right" });

  // ════════════════════════════════════════════════════════════════════════════
  // CLIENT + DEAL INFO BLOCK
  // ════════════════════════════════════════════════════════════════════════════
  let y = 130;

  // Two-column info block
  const colW = (CONTENT_W - 12) / 2;

  // Left: Client
  doc.rect(MARGIN, y, colW, 90).fill("#f8f7ff").stroke("#e0e7ff");
  doc
    .fillColor([pr, pg, pb])
    .font("Helvetica-Bold")
    .fontSize(8)
    .text("CLIENTE", MARGIN + 10, y + 10);
  doc
    .fillColor("#1e1b4b")
    .font("Helvetica-Bold")
    .fontSize(11)
    .text(contact?.name || "—", MARGIN + 10, y + 24, { width: colW - 20 });
  doc
    .fillColor("#4b5563")
    .font("Helvetica")
    .fontSize(8.5);
  let cy = y + 40;
  if (contact?.company) { doc.text(contact.company, MARGIN + 10, cy, { width: colW - 20 }); cy += 12; }
  if (contact?.email)   { doc.text(contact.email,   MARGIN + 10, cy, { width: colW - 20 }); cy += 12; }
  if (contact?.phone)   { doc.text(contact.phone,   MARGIN + 10, cy, { width: colW - 20 }); }

  // Right: Deal
  const rx = MARGIN + colW + 12;
  doc.rect(rx, y, colW, 90).fill("#f8f7ff").stroke("#e0e7ff");
  doc
    .fillColor([pr, pg, pb])
    .font("Helvetica-Bold")
    .fontSize(8)
    .text("PROYECTO / DEAL", rx + 10, y + 10);
  doc
    .fillColor("#1e1b4b")
    .font("Helvetica-Bold")
    .fontSize(11)
    .text(deal.title, rx + 10, y + 24, { width: colW - 20 });
  doc
    .fillColor("#4b5563")
    .font("Helvetica")
    .fontSize(8.5);
  let dy = y + 40;
  if (stage) {
    doc.text(`Etapa: ${stage.name}`, rx + 10, dy, { width: colW - 20 }); dy += 12;
  }
  if (deal.expectedClose) {
    doc.text(`Cierre estimado: ${formatDate(deal.expectedClose)}`, rx + 10, dy, { width: colW - 20 }); dy += 12;
  }
  doc.text(`Probabilidad: ${deal.probability}%`, rx + 10, dy, { width: colW - 20 });

  y += 106;

  // ════════════════════════════════════════════════════════════════════════════
  // PRODUCTS TABLE
  // ════════════════════════════════════════════════════════════════════════════
  y += 10;

  // Section title
  doc
    .fillColor([pr, pg, pb])
    .font("Helvetica-Bold")
    .fontSize(10)
    .text("DETALLE DE PRODUCTOS Y SERVICIOS", MARGIN, y);
  y += 16;

  // Table header
  const COL = {
    num:   { x: MARGIN,       w: 24  },
    sku:   { x: MARGIN + 24,  w: 70  },
    name:  { x: MARGIN + 94,  w: 190 },
    qty:   { x: MARGIN + 284, w: 35  },
    price: { x: MARGIN + 319, w: 70  },
    disc:  { x: MARGIN + 389, w: 55  },
    total: { x: MARGIN + 444, w: 51  },
  };

  // Header row
  doc.rect(MARGIN, y, CONTENT_W, 18).fill([pr, pg, pb]);
  doc.fillColor("white").font("Helvetica-Bold").fontSize(7.5);
  doc.text("#",          COL.num.x + 4,   y + 5, { width: COL.num.w });
  doc.text("SKU",        COL.sku.x + 2,   y + 5, { width: COL.sku.w });
  doc.text("DESCRIPCIÓN",COL.name.x + 2,  y + 5, { width: COL.name.w });
  doc.text("CANT.",      COL.qty.x,        y + 5, { width: COL.qty.w,   align: "center" });
  doc.text("P. UNIT.",   COL.price.x,      y + 5, { width: COL.price.w, align: "right" });
  doc.text("DESCUENTO",  COL.disc.x,       y + 5, { width: COL.disc.w,  align: "right" });
  doc.text("TOTAL",      COL.total.x,      y + 5, { width: COL.total.w, align: "right" });
  y += 18;

  // Rows
  lines.forEach((line, idx) => {
    const lineTotal = line.unitPrice * line.quantity - line.discount;
    const rowH = line.notes ? 30 : 22;

    // Alternating background
    if (idx % 2 === 0) {
      doc.rect(MARGIN, y, CONTENT_W, rowH).fill("#f5f3ff");
    } else {
      doc.rect(MARGIN, y, CONTENT_W, rowH).fill("white");
    }

    // Row border
    doc.rect(MARGIN, y, CONTENT_W, rowH).stroke("#e5e7eb");

    doc.fillColor("#111827").font("Helvetica").fontSize(8);
    doc.text(String(idx + 1),                    COL.num.x + 4,  y + 7, { width: COL.num.w });
    doc.text(line.productSku || "—",             COL.sku.x + 2,  y + 7, { width: COL.sku.w });

    // Name + optional notes
    doc.font("Helvetica-Bold").text(
      line.productName || "—",
      COL.name.x + 2, y + 7,
      { width: COL.name.w, lineBreak: false }
    );
    if (line.notes) {
      doc.font("Helvetica").fillColor("#6b7280").fontSize(7)
        .text(line.notes, COL.name.x + 2, y + 18, { width: COL.name.w });
    }

    doc.fillColor("#111827").font("Helvetica").fontSize(8);
    doc.text(String(line.quantity),              COL.qty.x,   y + 7, { width: COL.qty.w,   align: "center" });
    doc.text(formatSoles(line.unitPrice),        COL.price.x, y + 7, { width: COL.price.w, align: "right" });
    doc.text(line.discount > 0 ? `-${formatSoles(line.discount)}` : "—",
                                                 COL.disc.x,  y + 7, { width: COL.disc.w,  align: "right" });
    doc.font("Helvetica-Bold")
       .text(formatSoles(lineTotal),             COL.total.x, y + 7, { width: COL.total.w, align: "right" });

    y += rowH;
  });

  // Empty state
  if (lines.length === 0) {
    doc.rect(MARGIN, y, CONTENT_W, 30).fill("#f9fafb").stroke("#e5e7eb");
    doc.fillColor("#9ca3af").font("Helvetica").fontSize(9)
      .text("No hay productos en este deal.", MARGIN, y + 10, { width: CONTENT_W, align: "center" });
    y += 30;
  }

  // ════════════════════════════════════════════════════════════════════════════
  // TOTALS BLOCK
  // ════════════════════════════════════════════════════════════════════════════
  y += 12;
  const totalsX = MARGIN + CONTENT_W - 200;
  const totalsW = 200;

  // Subtotal row
  doc.rect(totalsX, y, totalsW, 20).fill("#f5f3ff").stroke("#e0e7ff");
  doc.fillColor("#374151").font("Helvetica").fontSize(9)
    .text("Subtotal (sin IGV)", totalsX + 8, y + 6, { width: 110 });
  doc.font("Helvetica-Bold")
    .text(formatSoles(subtotal), totalsX + 118, y + 6, { width: 74, align: "right" });
  y += 20;

  // IGV row
  doc.rect(totalsX, y, totalsW, 20).fill("#f5f3ff").stroke("#e0e7ff");
  doc.fillColor("#374151").font("Helvetica").fontSize(9)
    .text(`IGV (${(IGV_RATE * 100).toFixed(0)}%)`, totalsX + 8, y + 6, { width: 110 });
  doc.font("Helvetica-Bold")
    .text(formatSoles(igv), totalsX + 118, y + 6, { width: 74, align: "right" });
  y += 20;

  // Total row — highlighted
  doc.rect(totalsX, y, totalsW, 26).fill([pr, pg, pb]);
  doc.fillColor("white").font("Helvetica-Bold").fontSize(11)
    .text("TOTAL", totalsX + 8, y + 7, { width: 110 });
  doc.fontSize(12)
    .text(formatSoles(total), totalsX + 118, y + 7, { width: 74, align: "right" });
  y += 26;

  // ════════════════════════════════════════════════════════════════════════════
  // NOTES (if deal has notes)
  // ════════════════════════════════════════════════════════════════════════════
  if (deal.notes) {
    y += 20;
    doc.fillColor([pr, pg, pb]).font("Helvetica-Bold").fontSize(9)
      .text("NOTAS DEL PROYECTO", MARGIN, y);
    y += 12;
    doc.rect(MARGIN, y, CONTENT_W, 1).fill("#e0e7ff");
    y += 8;
    doc.fillColor("#374151").font("Helvetica").fontSize(8.5)
      .text(deal.notes, MARGIN, y, { width: CONTENT_W });
    y += doc.heightOfString(deal.notes, { width: CONTENT_W }) + 8;
  }

  // ════════════════════════════════════════════════════════════════════════════
  // CONDITIONS
  // ════════════════════════════════════════════════════════════════════════════
  y += 20;

  // Check if we need a new page
  if (y > 680) {
    doc.addPage();
    y = 50;
  }

  doc.fillColor([pr, pg, pb]).font("Helvetica-Bold").fontSize(9)
    .text("CONDICIONES COMERCIALES", MARGIN, y);
  y += 12;
  doc.rect(MARGIN, y, CONTENT_W, 1).fill([pr, pg, pb]);
  y += 8;

  const conditions = [
    "• Precios expresados en Soles (S/) incluyen IGV del 18%.",
    "• Cotización válida por 15 días calendario desde la fecha de emisión.",
    "• Tiempo de entrega e instalación: a coordinar según disponibilidad.",
    "• Garantía de equipos según fabricante (mínimo 12 meses en compresor).",
    "• El servicio de instalación incluye: tubería hasta 3m, soporte, base y conexión eléctrica.",
    "• Forma de pago: 50% adelanto, 50% contra entrega.",
    "• Precios sujetos a variación sin previo aviso por fluctuación del tipo de cambio.",
  ];

  doc.fillColor("#374151").font("Helvetica").fontSize(8.5);
  conditions.forEach((c) => {
    doc.text(c, MARGIN, y, { width: CONTENT_W });
    y += 13;
  });

  // ════════════════════════════════════════════════════════════════════════════
  // SIGNATURE BLOCK
  // ════════════════════════════════════════════════════════════════════════════
  y += 20;
  if (y > 700) { doc.addPage(); y = 50; }

  const sigW = (CONTENT_W - 20) / 2;

  // Left: company
  doc.rect(MARGIN, y + 40, sigW, 1).fill("#374151");
  doc.fillColor("#374151").font("Helvetica").fontSize(8)
    .text(COMPANY.name, MARGIN, y + 44, { width: sigW, align: "center" })
    .text("Firma y sello", MARGIN, y + 56, { width: sigW, align: "center" });

  // Right: client
  const sx = MARGIN + sigW + 20;
  doc.rect(sx, y + 40, sigW, 1).fill("#374151");
  doc.fillColor("#374151").font("Helvetica").fontSize(8)
    .text(contact?.name || "Cliente", sx, y + 44, { width: sigW, align: "center" })
    .text("Firma de conformidad", sx, y + 56, { width: sigW, align: "center" });

  // ════════════════════════════════════════════════════════════════════════════
  // FOOTER
  // ════════════════════════════════════════════════════════════════════════════
  const footerY = 800;
  doc.rect(0, footerY, PAGE_W, 42).fill([pr, pg, pb]);
  doc.fillColor("rgba(255,255,255,0.7)").font("Helvetica").fontSize(7.5)
    .text(
      `${COMPANY.name}  ·  RUC: ${COMPANY.ruc}  ·  ${COMPANY.address}  ·  ${COMPANY.phone}  ·  ${COMPANY.email}`,
      MARGIN, footerY + 8,
      { width: CONTENT_W, align: "center" }
    )
    .text(
      `Generado por Clima Power CRM  ·  ${quoteNum}`,
      MARGIN, footerY + 22,
      { width: CONTENT_W, align: "center" }
    );

  // ── Finalize ────────────────────────────────────────────────────────────────
  doc.end();

  await new Promise<void>((resolve) => doc.on("end", resolve));

  const pdfBuffer = Buffer.concat(chunks);

  return new NextResponse(pdfBuffer, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${quoteNum}.pdf"`,
      "Content-Length": String(pdfBuffer.length),
    },
  });
}
