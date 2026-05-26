"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Package,
  Plus,
  Search,
  AlertTriangle,
  Pencil,
  ArrowDownUp,
  Settings,
  Loader2,
  Wrench,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ProductForm } from "@/components/products/ProductForm";
import { StockMovementModal } from "@/components/products/StockMovementModal";
import { ProductImportModal } from "@/components/products/ProductImportModal";
import { formatPEN } from "@/lib/money";
import { cn } from "@/lib/utils";

interface Product {
  id: string;
  sku: string;
  name: string;
  brand: string | null;
  categoryId: string | null;
  categoryName: string | null;
  description: string | null;
  price: number;
  cost: number;
  stock: number;
  minStock: number;
  trackStock: boolean;
  isService: boolean;
  attributes: string | null;
  isActive: boolean;
}

interface Category {
  id: string;
  name: string;
}

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("__all");
  const [typeFilter, setTypeFilter] = useState<string>("__all");
  const [showLowStock, setShowLowStock] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);

  const [stockModalOpen, setStockModalOpen] = useState(false);
  const [stockProduct, setStockProduct] = useState<Product | null>(null);

  const [importOpen, setImportOpen] = useState(false);

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    params.set("active", "true");
    if (search) params.set("search", search);
    if (categoryFilter !== "__all") params.set("category", categoryFilter);
    if (typeFilter === "service") params.set("service", "true");
    if (typeFilter === "product") params.set("service", "false");
    if (showLowStock) params.set("lowStock", "true");

    try {
      const [pRes, cRes] = await Promise.all([
        fetch(`/api/products?${params.toString()}`),
        fetch("/api/categories"),
      ]);
      if (pRes.ok) setProducts(await pRes.json());
      if (cRes.ok) setCategories(await cRes.json());
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, typeFilter, showLowStock]);

  useEffect(() => {
    load();
  }, [load]);

  const summary = useMemo(() => {
    const totalProducts = products.filter((p) => !p.isService).length;
    const totalServices = products.filter((p) => p.isService).length;
    const lowStockCount = products.filter(
      (p) => p.trackStock && !p.isService && p.minStock > 0 && p.stock <= p.minStock
    ).length;
    const inventoryValueCents = products.reduce((acc, p) => {
      if (p.trackStock && !p.isService) return acc + p.price * p.stock;
      return acc;
    }, 0);
    return { totalProducts, totalServices, lowStockCount, inventoryValueCents };
  }, [products]);

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setFormOpen(true);
  };

  const openStock = (p: Product) => {
    setStockProduct(p);
    setStockModalOpen(true);
  };

  return (
    <div className="container mx-auto py-6 px-4 max-w-7xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Package className="h-6 w-6" />
            Productos & Servicios
          </h1>
          <p className="text-sm text-muted-foreground">
            Catálogo, stock e inventario.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => window.location.assign("/products/categories")}>
            <Settings className="h-4 w-4 mr-2" />
            Categorías
          </Button>
          <Button variant="outline" onClick={() => setImportOpen(true)}>
            <Upload className="h-4 w-4 mr-2" />
            Importar CSV
          </Button>
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4 mr-2" />
            Nuevo producto
          </Button>
        </div>
      </div>

      {/* KPI strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Productos activos</p>
            <p className="text-2xl font-bold">{summary.totalProducts}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Servicios</p>
            <p className="text-2xl font-bold">{summary.totalServices}</p>
          </CardContent>
        </Card>
        <Card
          className={cn(
            summary.lowStockCount > 0 && "border-amber-500 bg-amber-50/40 dark:bg-amber-950/20"
          )}
        >
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground flex items-center gap-1">
              <AlertTriangle className="h-3 w-3" />
              Stock bajo
            </p>
            <p
              className={cn(
                "text-2xl font-bold",
                summary.lowStockCount > 0 && "text-amber-600"
              )}
            >
              {summary.lowStockCount}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Valor inventario</p>
            <p className="text-2xl font-bold">
              {formatPEN(summary.inventoryValueCents)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 mb-4">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por nombre, SKU, marca..."
            className="pl-8"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select value={categoryFilter} onValueChange={(v) => setCategoryFilter(v ?? "__all")}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="Categoría" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all">Todas las categorías</SelectItem>
            {categories.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={typeFilter} onValueChange={(v) => setTypeFilter(v ?? "__all")}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all">Todos</SelectItem>
            <SelectItem value="product">Solo productos</SelectItem>
            <SelectItem value="service">Solo servicios</SelectItem>
          </SelectContent>
        </Select>
        <Button
          variant={showLowStock ? "default" : "outline"}
          onClick={() => setShowLowStock((v) => !v)}
        >
          <AlertTriangle className="h-4 w-4 mr-2" />
          Stock bajo
        </Button>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-10 flex justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : products.length === 0 ? (
            <div className="p-10 text-center text-muted-foreground">
              <Package className="h-10 w-10 mx-auto mb-2 opacity-30" />
              <p className="font-medium">No hay productos todavía</p>
              <p className="text-sm">
                Click en &quot;Nuevo producto&quot; para crear el primero, o ejecuta{" "}
                <code className="text-xs">npm run seed</code> para cargar el catálogo
                demo HVAC.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-32">SKU</TableHead>
                  <TableHead>Producto</TableHead>
                  <TableHead>Categoría</TableHead>
                  <TableHead className="text-right">Precio</TableHead>
                  <TableHead className="text-center w-32">Stock</TableHead>
                  <TableHead className="w-32 text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {products.map((p) => {
                  const isLow =
                    p.trackStock &&
                    !p.isService &&
                    p.minStock > 0 &&
                    p.stock <= p.minStock;
                  return (
                    <TableRow key={p.id}>
                      <TableCell className="font-mono text-xs">
                        {p.sku}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {p.isService ? (
                            <Wrench className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                          ) : (
                            <Package className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                          )}
                          <div className="min-w-0">
                            <div className="font-medium truncate">{p.name}</div>
                            {p.brand && (
                              <div className="text-xs text-muted-foreground">
                                {p.brand}
                              </div>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        {p.categoryName ? (
                          <Badge variant="secondary">{p.categoryName}</Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {formatPEN(p.price)}
                      </TableCell>
                      <TableCell className="text-center">
                        {p.isService ? (
                          <span className="text-xs text-muted-foreground">
                            servicio
                          </span>
                        ) : !p.trackStock ? (
                          <span className="text-xs text-muted-foreground">
                            sin tracking
                          </span>
                        ) : (
                          <Badge
                            variant={isLow ? "destructive" : "secondary"}
                            className={cn(
                              "min-w-[40px] justify-center",
                              isLow && "bg-amber-500 hover:bg-amber-500"
                            )}
                          >
                            {p.stock}
                            {isLow && (
                              <AlertTriangle className="h-3 w-3 ml-1" />
                            )}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          {p.trackStock && !p.isService && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openStock(p)}
                              title="Movimiento de stock"
                            >
                              <ArrowDownUp className="h-4 w-4" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEdit(p)}
                            title="Editar"
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <ProductForm
        open={formOpen}
        onOpenChange={setFormOpen}
        product={editing}
        categories={categories}
        onSaved={load}
      />
      <StockMovementModal
        open={stockModalOpen}
        onOpenChange={setStockModalOpen}
        product={stockProduct}
        onSaved={load}
      />
      <ProductImportModal
        open={importOpen}
        onOpenChange={setImportOpen}
        onImported={load}
      />
    </div>
  );
}
