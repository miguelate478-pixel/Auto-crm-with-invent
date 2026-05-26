"use client";

import { useEffect, useState } from "react";
import {
  Loader2, Package, Tag, DollarSign, Layers,
  Wrench, FileText, AlertCircle, Zap, CheckCircle2,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

interface Category {
  id: string;
  name: string;
}

interface ProductBasic {
  id: string;
  sku: string;
  name: string;
  brand: string | null;
  categoryId: string | null;
  description: string | null;
  price: number;
  cost: number;
  stock: number;
  minStock: number;
  trackStock: boolean;
  isService: boolean;
  attributes: string | null;
}

interface ProductFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product?: ProductBasic | null;
  categories: Category[];
  onSaved: () => void;
}

interface HVACAttributes {
  btu?: string;
  voltage?: string;
  technology?: string;
}

function SectionHeader({
  icon: Icon,
  title,
  subtitle,
  color = "text-indigo-600",
  bg = "bg-indigo-50",
}: {
  icon: React.ElementType;
  title: string;
  subtitle?: string;
  color?: string;
  bg?: string;
}) {
  return (
    <div className="flex items-center gap-3 mb-4">
      <div className={cn("rounded-lg p-2 shrink-0", bg)}>
        <Icon className={cn("h-4 w-4", color)} />
      </div>
      <div>
        <p className="text-sm font-semibold text-foreground">{title}</p>
        {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
      </div>
    </div>
  );
}

function FieldGroup({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("grid gap-4", className)}>
      {children}
    </div>
  );
}

function Field({
  label,
  required,
  hint,
  children,
  className,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label className="text-xs font-semibold text-foreground/80 uppercase tracking-wide">
        {label}
        {required && <span className="text-indigo-500 ml-0.5">*</span>}
      </Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function ProductForm({
  open,
  onOpenChange,
  product,
  categories,
  onSaved,
}: ProductFormProps) {
  const isEdit = !!product;
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [sku, setSku] = useState("");
  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [categoryId, setCategoryId] = useState<string>("__none");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [cost, setCost] = useState("");
  const [stock, setStock] = useState("0");
  const [minStock, setMinStock] = useState("0");
  const [isService, setIsService] = useState(false);
  const [btu, setBtu] = useState("");
  const [voltage, setVoltage] = useState("");
  const [technology, setTechnology] = useState("");

  const margin =
    price && cost
      ? Math.round(((parseFloat(price) - parseFloat(cost)) / parseFloat(price)) * 100)
      : null;

  useEffect(() => {
    if (!open) return;
    if (product) {
      setSku(product.sku);
      setName(product.name);
      setBrand(product.brand || "");
      setCategoryId(product.categoryId || "__none");
      setDescription(product.description || "");
      setPrice((product.price / 100).toString());
      setCost((product.cost / 100).toString());
      setStock(product.stock.toString());
      setMinStock(product.minStock.toString());
      setIsService(product.isService);
      try {
        const attrs = product.attributes
          ? (JSON.parse(product.attributes) as HVACAttributes)
          : {};
        setBtu(attrs.btu || "");
        setVoltage(attrs.voltage || "");
        setTechnology(attrs.technology || "");
      } catch {
        setBtu(""); setVoltage(""); setTechnology("");
      }
    } else {
      setSku(""); setName(""); setBrand(""); setCategoryId("__none");
      setDescription(""); setPrice(""); setCost("");
      setStock("0"); setMinStock("0"); setIsService(false);
      setBtu(""); setVoltage(""); setTechnology("");
    }
    setError(null);
  }, [open, product]);

  const submit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const attributes: HVACAttributes = {};
      if (btu) attributes.btu = btu;
      if (voltage) attributes.voltage = voltage;
      if (technology) attributes.technology = technology;

      const payload = {
        sku: sku.trim(),
        name: name.trim(),
        brand: brand.trim() || null,
        categoryId: categoryId === "__none" ? null : categoryId,
        description: description.trim() || null,
        price,
        cost: cost || "0",
        stock: parseInt(stock, 10) || 0,
        minStock: parseInt(minStock, 10) || 0,
        isService,
        trackStock: !isService,
        attributes: Object.keys(attributes).length > 0 ? attributes : null,
      };

      const url = isEdit ? `/api/products/${product.id}` : "/api/products";
      const method = isEdit ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Error al guardar");
        return;
      }

      onSaved();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error de red");
    } finally {
      setSubmitting(false);
    }
  };

  const canSubmit = sku.trim() && name.trim() && price && !submitting;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl p-0 gap-0 overflow-hidden rounded-2xl border-0 shadow-2xl">
        {/* Header */}
        <div className="relative bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-700 px-6 py-5">
          <div className="absolute inset-0 opacity-10"
            style={{ backgroundImage: "radial-gradient(circle at 80% 20%, white 1px, transparent 1px)", backgroundSize: "24px 24px" }}
          />
          <DialogHeader className="relative">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm">
                <Package className="h-5 w-5 text-white" />
              </div>
              <div>
                <DialogTitle className="text-white text-lg font-bold">
                  {isEdit ? "Editar producto" : "Nuevo producto"}
                </DialogTitle>
                <p className="text-indigo-200 text-xs mt-0.5">
                  {isEdit ? `SKU: ${product?.sku}` : "Completa los datos del producto o servicio"}
                </p>
              </div>
            </div>
          </DialogHeader>

          {/* Service toggle — inside header */}
          <button
            type="button"
            onClick={() => setIsService(!isService)}
            className={cn(
              "absolute right-6 top-1/2 -translate-y-1/2 flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition-all",
              isService
                ? "bg-white text-indigo-700 shadow-md"
                : "bg-white/15 text-white hover:bg-white/25"
            )}
          >
            {isService ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-indigo-600" />
            ) : (
              <Wrench className="h-3.5 w-3.5" />
            )}
            {isService ? "Servicio" : "Marcar como servicio"}
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto max-h-[calc(90vh-180px)] px-6 py-5 space-y-6 bg-background">

          {/* Section 1: Identificación */}
          <div>
            <SectionHeader
              icon={Tag}
              title="Identificación"
              subtitle="Código único, nombre y marca del producto"
              color="text-indigo-600"
              bg="bg-indigo-50"
            />
            <FieldGroup className="grid-cols-2">
              <Field label="SKU / Código" required>
                <Input
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  placeholder="ej. SPLIT-LG-12K-INV"
                  className="font-mono text-sm"
                />
              </Field>
              <Field label="Marca">
                <Input
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="LG, Samsung, Daikin..."
                />
              </Field>
              <Field label="Nombre del producto" required className="col-span-2">
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="ej. Split LG Dualcool Inverter 12,000 BTU"
                  className="text-sm"
                />
              </Field>
              <Field label="Categoría" className="col-span-2">
                <Select value={categoryId} onValueChange={(v) => setCategoryId(v ?? "__none")}>
                  <SelectTrigger>
                    <SelectValue placeholder="Sin categoría" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none">Sin categoría</SelectItem>
                    {categories.map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </FieldGroup>
          </div>

          {/* Divider */}
          <div className="border-t border-dashed" />

          {/* Section 2: Precios */}
          <div>
            <SectionHeader
              icon={DollarSign}
              title="Precios"
              subtitle="Precio de venta y costo del producto"
              color="text-emerald-600"
              bg="bg-emerald-50"
            />
            <FieldGroup className="grid-cols-2">
              <Field label="Precio de venta (S/)" required>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted-foreground">S/</span>
                  <Input
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="0.00"
                    inputMode="decimal"
                    className="pl-9"
                  />
                </div>
              </Field>
              <Field label="Costo (S/)">
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted-foreground">S/</span>
                  <Input
                    value={cost}
                    onChange={(e) => setCost(e.target.value)}
                    placeholder="0.00"
                    inputMode="decimal"
                    className="pl-9"
                  />
                </div>
              </Field>
            </FieldGroup>

            {/* Margin indicator */}
            {margin !== null && (
              <div className={cn(
                "mt-3 flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium",
                margin >= 30 ? "bg-emerald-50 text-emerald-700" :
                margin >= 15 ? "bg-amber-50 text-amber-700" :
                "bg-red-50 text-red-700"
              )}>
                <div className={cn(
                  "h-2 w-2 rounded-full",
                  margin >= 30 ? "bg-emerald-500" : margin >= 15 ? "bg-amber-500" : "bg-red-500"
                )} />
                Margen estimado: <span className="font-bold">{margin}%</span>
                {margin >= 30 ? " — Excelente" : margin >= 15 ? " — Aceptable" : " — Bajo"}
              </div>
            )}
          </div>

          {/* Section 3: Stock — only for products */}
          {!isService && (
            <>
              <div className="border-t border-dashed" />
              <div>
                <SectionHeader
                  icon={Layers}
                  title="Inventario"
                  subtitle="Control de stock y alertas"
                  color="text-violet-600"
                  bg="bg-violet-50"
                />
                <FieldGroup className="grid-cols-2">
                  <Field
                    label="Stock actual"
                    hint={isEdit ? "Crea un movimiento de ajuste" : "Cantidad inicial en almacén"}
                  >
                    <Input
                      type="number"
                      min="0"
                      value={stock}
                      onChange={(e) => setStock(e.target.value)}
                    />
                  </Field>
                  <Field label="Alerta de stock bajo" hint="Notifica cuando baje de este nivel">
                    <Input
                      type="number"
                      min="0"
                      value={minStock}
                      onChange={(e) => setMinStock(e.target.value)}
                      placeholder="ej. 2"
                    />
                  </Field>
                </FieldGroup>
              </div>
            </>
          )}

          {/* Section 4: HVAC Attributes */}
          <div className="border-t border-dashed" />
          <div>
            <SectionHeader
              icon={Zap}
              title="Atributos técnicos"
              subtitle="Específicos para equipos HVAC (opcional)"
              color="text-amber-600"
              bg="bg-amber-50"
            />
            <FieldGroup className="grid-cols-3">
              <Field label="BTU">
                <Input
                  value={btu}
                  onChange={(e) => setBtu(e.target.value)}
                  placeholder="12000"
                />
              </Field>
              <Field label="Voltaje">
                <Input
                  value={voltage}
                  onChange={(e) => setVoltage(e.target.value)}
                  placeholder="220V"
                />
              </Field>
              <Field label="Tecnología">
                <Input
                  value={technology}
                  onChange={(e) => setTechnology(e.target.value)}
                  placeholder="Inverter"
                />
              </Field>
            </FieldGroup>
          </div>

          {/* Section 5: Description */}
          <div className="border-t border-dashed" />
          <div>
            <SectionHeader
              icon={FileText}
              title="Descripción"
              subtitle="Detalles, garantía y características adicionales"
              color="text-slate-600"
              bg="bg-slate-100"
            />
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe el producto: garantía, características técnicas, condiciones de instalación..."
              rows={3}
              className="resize-none text-sm"
            />
          </div>

          {/* Error */}
          {error && (
            <div className="flex items-center gap-2 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t bg-muted/30 px-6 py-4">
          <p className="text-xs text-muted-foreground">
            {isService ? "🔧 Modo servicio — sin control de stock" : "📦 Modo producto — con control de stock"}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
              size="sm"
            >
              Cancelar
            </Button>
            <Button
              onClick={submit}
              disabled={!canSubmit}
              size="sm"
              className="gradient-primary border-0 shadow-md shadow-indigo-500/20 hover:opacity-90 min-w-[130px]"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  {isEdit ? "Guardar cambios" : "Crear producto"}
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
