"use client";

import { useCallback, useRef, useState } from "react";
import {
  Upload, FileSpreadsheet, CheckCircle2, AlertCircle,
  X, Download, Loader2, ChevronRight, Info,
  RefreshCw, Package,
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/* ─── Types ─────────────────────────────────────────────── */
interface ParsedRow {
  sku: string;
  name: string;
  price: string;
  cost?: string;
  brand?: string;
  category?: string;
  description?: string;
  stock?: string;
  minStock?: string;
  isService?: string;
  btu?: string;
  voltage?: string;
  technology?: string;
  _valid: boolean;
  _errors: string[];
}

interface ImportResult {
  created: number;
  updated: number;
  skipped: number;
  errors: Array<{ row: number; sku: string; error: string }>;
}

type Step = "upload" | "preview" | "importing" | "done";

/* ─── CSV column aliases (flexible headers) ─────────────── */
const ALIASES: Record<string, string> = {
  // sku
  sku: "sku", codigo: "sku", code: "sku", "código": "sku",
  // name
  name: "name", nombre: "name", producto: "name", product: "name",
  // price
  price: "price", precio: "price", "precio venta": "price", "precio_venta": "price", "precio de venta": "price",
  // cost
  cost: "cost", costo: "cost", "precio costo": "cost", "precio_costo": "cost",
  // brand
  brand: "brand", marca: "brand",
  // category
  category: "category", categoria: "category", "categoría": "category",
  // description
  description: "description", descripcion: "description", "descripción": "description",
  // stock
  stock: "stock", cantidad: "stock", qty: "stock",
  // minStock
  minstock: "minStock", "stock minimo": "minStock", "stock_minimo": "minStock",
  "stock mínimo": "minStock", "alerta stock": "minStock",
  // isService
  isservice: "isService", servicio: "isService", "es servicio": "isService",
  // hvac
  btu: "btu", voltaje: "voltage", voltage: "voltage", tecnologia: "technology",
  "tecnología": "technology", technology: "technology",
};

/* ─── CSV parser ─────────────────────────────────────────── */
function parseCSV(text: string): ParsedRow[] {
  const lines = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
  if (lines.length < 2) return [];

  // Detect delimiter
  const firstLine = lines[0];
  const delimiter = firstLine.includes(";") ? ";" : ",";

  const rawHeaders = firstLine.split(delimiter).map((h) =>
    h.trim().replace(/^["']|["']$/g, "").toLowerCase()
  );

  // Map headers to canonical field names
  const fieldMap: Record<number, string> = {};
  rawHeaders.forEach((h, i) => {
    const canonical = ALIASES[h];
    if (canonical) fieldMap[i] = canonical;
  });

  const rows: ParsedRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    // Handle quoted fields
    const cells: string[] = [];
    let current = "";
    let inQuotes = false;
    for (let c = 0; c < line.length; c++) {
      const ch = line[c];
      if (ch === '"' || ch === "'") {
        inQuotes = !inQuotes;
      } else if (ch === delimiter && !inQuotes) {
        cells.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
    cells.push(current.trim());

    const obj: Record<string, string> = {};
    cells.forEach((val, idx) => {
      if (fieldMap[idx]) obj[fieldMap[idx]] = val;
    });

    const errors: string[] = [];
    if (!obj.sku) errors.push("SKU requerido");
    if (!obj.name) errors.push("Nombre requerido");
    if (!obj.price) errors.push("Precio requerido");
    else if (isNaN(parseFloat(obj.price.replace(",", ".")))) errors.push("Precio inválido");

    rows.push({
      sku: obj.sku || "",
      name: obj.name || "",
      price: obj.price?.replace(",", ".") || "",
      cost: obj.cost?.replace(",", "."),
      brand: obj.brand,
      category: obj.category,
      description: obj.description,
      stock: obj.stock,
      minStock: obj.minStock,
      isService: obj.isService,
      btu: obj.btu,
      voltage: obj.voltage,
      technology: obj.technology,
      _valid: errors.length === 0,
      _errors: errors,
    });
  }

  return rows;
}

/* ─── Template CSV ───────────────────────────────────────── */
const TEMPLATE_CSV = `sku,name,brand,category,price,cost,stock,minStock,isService,btu,voltage,technology,description
SPLIT-LG-12K-INV,Split LG Inverter 12000 BTU,LG,Split Inverter,2399,1750,8,3,false,12000,220V,Inverter,Para ambientes hasta 20m2
SERV-INST-RES,Instalacion split residencial,Clima Power,Servicios,350,150,0,0,true,,,,"Incluye tuberia y soporte"
ACC-TUB-COBRE,Tuberia de cobre metro,Generico,Accesorios,45,22,50,10,false,,,,"Cobre 1/4 + 3/8 con aislamiento"
`;

function downloadTemplate() {
  const blob = new Blob([TEMPLATE_CSV], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "plantilla_productos.csv";
  a.click();
  URL.revokeObjectURL(url);
}

/* ─── Component ──────────────────────────────────────────── */
interface ProductImportModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImported: () => void;
}

export function ProductImportModal({ open, onOpenChange, onImported }: ProductImportModalProps) {
  const [step, setStep] = useState<Step>("upload");
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [fileName, setFileName] = useState("");
  const [dragging, setDragging] = useState(false);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const reset = () => {
    setStep("upload");
    setRows([]);
    setFileName("");
    setResult(null);
    setImportError(null);
  };

  const handleClose = (v: boolean) => {
    if (!v) reset();
    onOpenChange(v);
  };

  const processFile = (file: File) => {
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      const parsed = parseCSV(text);
      setRows(parsed);
      setStep("preview");
    };
    reader.readAsText(file, "UTF-8");
  };

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
  };

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && (file.name.endsWith(".csv") || file.name.endsWith(".txt"))) {
      processFile(file);
    }
  }, []);

  const runImport = async () => {
    const validRows = rows.filter((r) => r._valid);
    if (validRows.length === 0) return;

    setImporting(true);
    setStep("importing");
    setImportError(null);

    try {
      const res = await fetch("/api/products/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows: validRows }),
      });
      const data = await res.json();
      if (!res.ok) {
        setImportError(data.error || "Error al importar");
        setStep("preview");
        return;
      }
      setResult(data as ImportResult);
      setStep("done");
      onImported();
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "Error de red");
      setStep("preview");
    } finally {
      setImporting(false);
    }
  };

  const validCount = rows.filter((r) => r._valid).length;
  const invalidCount = rows.filter((r) => !r._valid).length;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-3xl p-0 gap-0 overflow-hidden rounded-2xl border-0 shadow-2xl">
        {/* Header */}
        <div className="relative bg-gradient-to-br from-violet-600 via-violet-700 to-indigo-700 px-6 pt-5 pb-4">
          <div
            className="absolute inset-0 opacity-10"
            style={{ backgroundImage: "radial-gradient(circle at 80% 20%, white 1px, transparent 1px)", backgroundSize: "24px 24px" }}
          />
          <DialogHeader className="relative space-y-0">
            {/* Row 1: icon + title */}
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/20">
                <FileSpreadsheet className="h-4 w-4 text-white" />
              </div>
              <div className="min-w-0">
                <DialogTitle className="text-white text-base font-bold leading-tight">
                  Importar productos
                </DialogTitle>
                <p className="text-violet-200 text-xs mt-0.5 leading-tight">
                  Sube un CSV y carga tu catálogo completo de una vez
                </p>
              </div>
            </div>

            {/* Row 2: steps */}
            <div className="flex items-center gap-2 pt-3">
              {(["upload", "preview", "done"] as const).map((s, idx) => {
                const isActive = step === s || (step === "importing" && s === "preview");
                const isPast =
                  (s === "upload" && step !== "upload") ||
                  (s === "preview" && (step === "done"));
                return (
                  <div key={s} className="flex items-center gap-2">
                    <div className={cn(
                      "flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-all",
                      isActive
                        ? "bg-white text-violet-700"
                        : isPast
                          ? "bg-white/30 text-white"
                          : "bg-white/10 text-white/50"
                    )}>
                      <span className={cn(
                        "flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold",
                        isActive ? "bg-violet-600 text-white" : isPast ? "bg-white/50 text-violet-700" : "bg-white/20 text-white/60"
                      )}>
                        {isPast ? "✓" : idx + 1}
                      </span>
                      {s === "upload" ? "Archivo" : s === "preview" ? "Revisión" : "Listo"}
                    </div>
                    {idx < 2 && <ChevronRight className="h-3 w-3 text-white/30 shrink-0" />}
                  </div>
                );
              })}
            </div>
          </DialogHeader>
        </div>

        {/* Body */}
        <div className="bg-background min-h-[360px] flex flex-col">

          {/* ── Step 1: Upload ── */}
          {step === "upload" && (
            <div className="flex-1 flex flex-col items-center justify-start p-6 gap-5 overflow-y-auto">
              {/* Drop zone */}
              <div
                onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                onDragLeave={() => setDragging(false)}
                onDrop={onDrop}
                onClick={() => fileRef.current?.click()}
                className={cn(
                  "w-full border-2 border-dashed rounded-2xl p-8 flex flex-col items-center gap-3 cursor-pointer transition-all",
                  dragging
                    ? "border-violet-500 bg-violet-50 scale-[1.01]"
                    : "border-border hover:border-violet-400 hover:bg-violet-50/50"
                )}
              >
                <div className={cn(
                  "rounded-2xl p-3 transition-colors",
                  dragging ? "bg-violet-100" : "bg-muted"
                )}>
                  <Upload className={cn("h-7 w-7", dragging ? "text-violet-600" : "text-muted-foreground")} />
                </div>
                <div className="text-center">
                  <p className="font-semibold text-foreground text-sm">
                    {dragging ? "Suelta el archivo aquí" : "Arrastra tu CSV aquí"}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    o haz click para seleccionar
                  </p>
                  <p className="text-xs text-muted-foreground/50 mt-1.5">
                    Formato .csv · Máximo 1,000 productos
                  </p>
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".csv,.txt"
                  className="hidden"
                  onChange={onFileChange}
                />
              </div>

              {/* Template + columns */}
              <div className="w-full flex flex-col gap-3">
                <button
                  onClick={downloadTemplate}
                  className="flex items-center justify-center gap-2 text-sm text-violet-600 hover:text-violet-700 font-medium transition-colors"
                >
                  <Download className="h-4 w-4" />
                  Descargar plantilla CSV de ejemplo
                </button>

                <div className="rounded-xl border bg-muted/40 p-4 w-full">
                  <div className="flex items-center gap-2 mb-3">
                    <Info className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                      Columnas soportadas
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-xs">
                    {[
                      ["sku *", "Código único"],
                      ["name *", "Nombre del producto"],
                      ["price *", "Precio de venta (S/)"],
                      ["cost", "Costo (S/)"],
                      ["brand", "Marca"],
                      ["category", "Categoría"],
                      ["stock", "Stock inicial"],
                      ["minStock", "Alerta stock bajo"],
                      ["isService", "true/false"],
                      ["btu", "BTU (HVAC)"],
                      ["voltage", "Voltaje"],
                      ["technology", "Tecnología"],
                    ].map(([col, desc]) => (
                      <div key={col} className="flex items-baseline gap-1.5 min-w-0">
                        <code className="text-violet-700 font-mono font-semibold shrink-0">{col}</code>
                        <span className="text-muted-foreground truncate">{desc}</span>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground/50 mt-3 border-t pt-2">
                    * Requeridas. Acepta encabezados en español o inglés.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* ── Step 2: Preview ── */}
          {step === "preview" && (
            <div className="flex-1 flex flex-col">
              {/* Summary bar */}
              <div className="flex items-center gap-3 px-6 py-3 border-b bg-muted/30 flex-wrap">
                <div className="flex items-center gap-2 text-sm">
                  <FileSpreadsheet className="h-4 w-4 text-muted-foreground" />
                  <span className="font-medium text-muted-foreground">{fileName}</span>
                </div>
                <div className="flex items-center gap-2 ml-auto flex-wrap">
                  <Badge className="bg-emerald-100 text-emerald-700 border-0 gap-1">
                    <CheckCircle2 className="h-3 w-3" />
                    {validCount} válidos
                  </Badge>
                  {invalidCount > 0 && (
                    <Badge className="bg-red-100 text-red-700 border-0 gap-1">
                      <AlertCircle className="h-3 w-3" />
                      {invalidCount} con errores
                    </Badge>
                  )}
                  <button
                    onClick={reset}
                    className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors"
                  >
                    <RefreshCw className="h-3 w-3" /> Cambiar archivo
                  </button>
                </div>
              </div>

              {importError && (
                <div className="mx-6 mt-4 flex items-center gap-2 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  {importError}
                </div>
              )}

              {/* Table preview */}
              <div className="flex-1 overflow-auto px-6 py-4">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-2 pr-3 font-semibold text-muted-foreground w-8">#</th>
                      <th className="text-left py-2 pr-3 font-semibold text-muted-foreground">SKU</th>
                      <th className="text-left py-2 pr-3 font-semibold text-muted-foreground">Nombre</th>
                      <th className="text-left py-2 pr-3 font-semibold text-muted-foreground">Categoría</th>
                      <th className="text-right py-2 pr-3 font-semibold text-muted-foreground">Precio</th>
                      <th className="text-center py-2 font-semibold text-muted-foreground">Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.slice(0, 50).map((row, i) => (
                      <tr
                        key={i}
                        className={cn(
                          "border-b last:border-0 transition-colors",
                          row._valid ? "hover:bg-muted/30" : "bg-red-50/50"
                        )}
                      >
                        <td className="py-2 pr-3 text-muted-foreground">{i + 1}</td>
                        <td className="py-2 pr-3 font-mono font-semibold">{row.sku || "—"}</td>
                        <td className="py-2 pr-3 max-w-[200px] truncate">{row.name || "—"}</td>
                        <td className="py-2 pr-3 text-muted-foreground">{row.category || "—"}</td>
                        <td className="py-2 pr-3 text-right font-medium">
                          {row.price ? `S/ ${row.price}` : "—"}
                        </td>
                        <td className="py-2 text-center">
                          {row._valid ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-500 mx-auto" />
                          ) : (
                            <div className="flex items-center justify-center gap-1 text-red-600">
                              <AlertCircle className="h-4 w-4 shrink-0" />
                              <span className="text-[10px]">{row._errors[0]}</span>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {rows.length > 50 && (
                  <p className="text-xs text-muted-foreground text-center mt-3">
                    Mostrando 50 de {rows.length} filas
                  </p>
                )}
              </div>
            </div>
          )}

          {/* ── Step 3: Importing ── */}
          {step === "importing" && (
            <div className="flex-1 flex flex-col items-center justify-center gap-4 p-8">
              <div className="relative">
                <div className="h-16 w-16 rounded-2xl bg-violet-100 flex items-center justify-center">
                  <Package className="h-8 w-8 text-violet-600" />
                </div>
                <Loader2 className="h-6 w-6 text-violet-600 animate-spin absolute -top-1 -right-1" />
              </div>
              <div className="text-center">
                <p className="font-semibold">Importando productos...</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Procesando {validCount} productos
                </p>
              </div>
            </div>
          )}

          {/* ── Step 4: Done ── */}
          {step === "done" && result && (
            <div className="flex-1 flex flex-col items-center justify-center gap-6 p-8">
              <div className="h-16 w-16 rounded-2xl bg-emerald-100 flex items-center justify-center">
                <CheckCircle2 className="h-8 w-8 text-emerald-600" />
              </div>

              <div className="text-center">
                <p className="text-lg font-bold">¡Importación completada!</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Tu catálogo ha sido actualizado
                </p>
              </div>

              <div className="grid grid-cols-3 gap-4 w-full max-w-sm">
                <div className="rounded-xl bg-emerald-50 border border-emerald-100 p-4 text-center">
                  <p className="text-2xl font-bold text-emerald-700">{result.created}</p>
                  <p className="text-xs text-emerald-600 mt-1 font-medium">Creados</p>
                </div>
                <div className="rounded-xl bg-blue-50 border border-blue-100 p-4 text-center">
                  <p className="text-2xl font-bold text-blue-700">{result.updated}</p>
                  <p className="text-xs text-blue-600 mt-1 font-medium">Actualizados</p>
                </div>
                <div className="rounded-xl bg-amber-50 border border-amber-100 p-4 text-center">
                  <p className="text-2xl font-bold text-amber-700">{result.skipped}</p>
                  <p className="text-xs text-amber-600 mt-1 font-medium">Omitidos</p>
                </div>
              </div>

              {result.errors.length > 0 && (
                <div className="w-full max-w-sm rounded-xl border border-red-200 bg-red-50 p-4">
                  <p className="text-xs font-semibold text-red-700 mb-2 flex items-center gap-1.5">
                    <AlertCircle className="h-3.5 w-3.5" />
                    {result.errors.length} filas con errores
                  </p>
                  <div className="space-y-1 max-h-24 overflow-y-auto">
                    {result.errors.map((e, i) => (
                      <p key={i} className="text-xs text-red-600">
                        Fila {e.row} · <span className="font-mono">{e.sku}</span> — {e.error}
                      </p>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t bg-muted/30 px-6 py-4">
          <div className="text-xs text-muted-foreground">
            {step === "preview" && validCount > 0 && (
              <span>Se importarán <strong>{validCount}</strong> productos{invalidCount > 0 ? `, se omitirán ${invalidCount} con errores` : ""}</span>
            )}
            {step === "upload" && "Formatos soportados: CSV con separador coma o punto y coma"}
            {step === "done" && "Puedes cerrar esta ventana"}
          </div>
          <div className="flex gap-2">
            {step !== "importing" && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleClose(false)}
              >
                {step === "done" ? "Cerrar" : "Cancelar"}
              </Button>
            )}
            {step === "preview" && (
              <Button
                size="sm"
                disabled={validCount === 0 || importing}
                onClick={runImport}
                className="gradient-primary border-0 shadow-md shadow-violet-500/20 hover:opacity-90 min-w-[140px]"
              >
                <Upload className="h-4 w-4" />
                Importar {validCount} productos
              </Button>
            )}
            {step === "done" && (
              <Button
                size="sm"
                onClick={reset}
                variant="outline"
              >
                <RefreshCw className="h-4 w-4" />
                Nueva importación
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
