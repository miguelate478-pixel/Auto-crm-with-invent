"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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

interface StockMovementModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product: { id: string; name: string; sku: string; stock: number } | null;
  onSaved: () => void;
}

const TYPE_LABELS = {
  in: { label: "Entrada (compra, restock)", help: "Suma al stock", sign: 1 },
  out: { label: "Salida (venta, uso interno)", help: "Resta del stock", sign: -1 },
  return: { label: "Devolución de cliente", help: "Suma al stock", sign: 1 },
  loss: { label: "Pérdida / Merma", help: "Resta del stock", sign: -1 },
  adjust: { label: "Ajuste manual", help: "Cantidad puede ser negativa", sign: 0 },
} as const;

type MovementType = keyof typeof TYPE_LABELS;

export function StockMovementModal({
  open,
  onOpenChange,
  product,
  onSaved,
}: StockMovementModalProps) {
  const [type, setType] = useState<MovementType>("in");
  const [quantity, setQuantity] = useState("1");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!product) return;
    setSubmitting(true);
    setError(null);
    try {
      const qty = parseInt(quantity, 10);
      if (!Number.isFinite(qty) || qty === 0) {
        setError("Cantidad debe ser un número distinto de cero");
        return;
      }
      const res = await fetch("/api/stock-movements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          type,
          quantity: type === "adjust" ? qty : Math.abs(qty),
          reason: reason.trim() || undefined,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Error al registrar movimiento");
        return;
      }
      onSaved();
      onOpenChange(false);
      setType("in");
      setQuantity("1");
      setReason("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error de red");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Movimiento de stock</DialogTitle>
          <DialogDescription>
            {product
              ? `${product.name} (${product.sku}) — Stock actual: ${product.stock}`
              : ""}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-2">
          <div>
            <Label htmlFor="type">Tipo de movimiento</Label>
            <Select value={type} onValueChange={(v) => setType(v as MovementType)}>
              <SelectTrigger id="type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(TYPE_LABELS).map(([k, v]) => (
                  <SelectItem key={k} value={k}>
                    {v.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground mt-1">
              {TYPE_LABELS[type].help}
            </p>
          </div>

          <div>
            <Label htmlFor="quantity">
              {type === "adjust" ? "Delta (+/-)" : "Cantidad"}
            </Label>
            <Input
              id="quantity"
              type="number"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder={type === "adjust" ? "5 o -3" : "1"}
            />
          </div>

          <div>
            <Label htmlFor="reason">Motivo (opcional)</Label>
            <Textarea
              id="reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="ej. Compra a proveedor X / Devolución cliente Y"
              rows={2}
            />
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={submitting}
          >
            Cancelar
          </Button>
          <Button onClick={submit} disabled={submitting || !quantity}>
            {submitting && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
            Registrar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
