"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2, Loader2, Package, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatPEN } from "@/lib/money";

interface DealProductsProps {
  dealId: string;
}

interface LineItem {
  id: string;
  productId: string;
  productName: string | null;
  productSku: string | null;
  productBrand: string | null;
  quantity: number;
  unitPrice: number;
  discount: number;
  notes: string | null;
  stockDeducted: boolean;
  isService: boolean | null;
  trackStock: boolean | null;
}

interface Totals {
  subtotal: number;
  igv: number;
  total: number;
}

interface ProductOption {
  id: string;
  sku: string;
  name: string;
  brand: string | null;
  price: number;
  stock: number;
  isService: boolean;
  trackStock: boolean;
}

export function DealProducts({ dealId }: DealProductsProps) {
  const [items, setItems] = useState<LineItem[]>([]);
  const [totals, setTotals] = useState<Totals>({
    subtotal: 0,
    igv: 0,
    total: 0,
  });
  const [loading, setLoading] = useState(true);
  const [pickerOpen, setPickerOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/deals/${dealId}/products`);
      if (res.ok) {
        const data = await res.json();
        setItems(data.items);
        setTotals(data.totals);
      }
    } finally {
      setLoading(false);
    }
  }, [dealId]);

  useEffect(() => {
    load();
  }, [load]);

  const removeLine = async (lineId: string) => {
    if (!confirm("¿Quitar este producto del deal?")) return;
    await fetch(`/api/deals/${dealId}/products?lineId=${lineId}`, {
      method: "DELETE",
    });
    await load();
  };

  const updateQuantity = async (lineId: string, quantity: number) => {
    if (quantity < 1) return;
    await fetch(`/api/deals/${dealId}/products`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lineId, quantity }),
    });
    await load();
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base flex items-center gap-2">
          <Package className="h-4 w-4" />
          Productos del deal
        </CardTitle>
        <Button size="sm" onClick={() => setPickerOpen(true)}>
          <Plus className="h-4 w-4 mr-1" />
          Agregar
        </Button>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex justify-center py-6">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        ) : items.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">
            No hay productos en este deal todavía.
          </p>
        ) : (
          <>
            <div className="space-y-2 mb-4">
              {items.map((item) => {
                const lineTotal =
                  item.unitPrice * item.quantity - item.discount;
                return (
                  <div
                    key={item.id}
                    className="flex items-center gap-2 p-2 border rounded-md"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate">
                        {item.productName || "—"}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {item.productSku}
                        {item.productBrand && ` · ${item.productBrand}`}
                        {" · "}
                        {formatPEN(item.unitPrice)} c/u
                      </div>
                    </div>
                    <Input
                      type="number"
                      min="1"
                      value={item.quantity}
                      onChange={(e) =>
                        updateQuantity(item.id, parseInt(e.target.value, 10) || 1)
                      }
                      className="w-16 text-center h-8"
                    />
                    <div className="w-24 text-right font-medium text-sm">
                      {formatPEN(lineTotal)}
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeLine(item.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                );
              })}
            </div>

            <div className="border-t pt-3 space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Subtotal</span>
                <span>{formatPEN(totals.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">IGV (18%)</span>
                <span>{formatPEN(totals.igv)}</span>
              </div>
              <div className="flex justify-between font-semibold text-base pt-1 border-t">
                <span>Total</span>
                <span>{formatPEN(totals.total)}</span>
              </div>
            </div>
          </>
        )}
      </CardContent>

      <ProductPicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        dealId={dealId}
        onAdded={load}
      />
    </Card>
  );
}

function ProductPicker({
  open,
  onOpenChange,
  dealId,
  onAdded,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  dealId: string;
  onAdded: () => void;
}) {
  const [search, setSearch] = useState("");
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [adding, setAdding] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    const params = new URLSearchParams({ active: "true" });
    if (search) params.set("search", search);
    fetch(`/api/products?${params.toString()}`)
      .then((r) => r.json())
      .then((data) => setProducts(data))
      .finally(() => setLoading(false));
  }, [open, search]);

  const add = async (productId: string) => {
    setAdding(productId);
    try {
      const res = await fetch(`/api/deals/${dealId}/products`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, quantity: 1 }),
      });
      if (res.ok) {
        onAdded();
      }
    } finally {
      setAdding(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Agregar productos al deal</DialogTitle>
        </DialogHeader>

        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por nombre, SKU, marca..."
            className="pl-8"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            autoFocus
          />
        </div>

        <div className="flex-1 overflow-y-auto space-y-1">
          {loading ? (
            <div className="flex justify-center py-6">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : products.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">
              No hay productos. Crea uno en /products primero.
            </p>
          ) : (
            products.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between p-2 hover:bg-accent rounded-md"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium truncate">{p.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {p.sku} {p.brand && `· ${p.brand}`} ·{" "}
                    <strong>{formatPEN(p.price)}</strong>
                    {p.trackStock && !p.isService && ` · Stock: ${p.stock}`}
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => add(p.id)}
                  disabled={adding === p.id}
                >
                  {adding === p.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                </Button>
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
