"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Table, TableBody, TableCell, TableHead,
  TableHeader, TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/EmptyState";
import { Plus, Briefcase, Download, TrendingUp, Calendar, User } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/constants";
import { DealForm } from "@/components/deals/DealForm";
import { cn } from "@/lib/utils";

interface DealRow {
  id: string;
  title: string;
  value: number;
  probability: number;
  contactName: string | null;
  stageName: string | null;
  stageColor: string | null;
  expectedClose: number | Date | null;
  createdAt: number | Date;
}

function getProbabilityColor(p: number) {
  if (p >= 70) return { bar: "bg-emerald-500", text: "text-emerald-600", bg: "bg-emerald-50" };
  if (p >= 40) return { bar: "bg-amber-500", text: "text-amber-600", bg: "bg-amber-50" };
  return { bar: "bg-red-400", text: "text-red-500", bg: "bg-red-50" };
}

export default function DealsPage() {
  const router = useRouter();
  const [deals, setDeals] = useState<DealRow[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = () => {
    fetch("/api/deals")
      .then((res) => res.json())
      .then((data) => { setDeals(data); setLoading(false); });
  };

  useEffect(() => { load(); }, []);

  const totalValue = deals.reduce((s, d) => s + d.value, 0);
  const avgProbability = deals.length
    ? Math.round(deals.reduce((s, d) => s + d.probability, 0) / deals.length)
    : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Deals</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Oportunidades de venta activas</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => window.open("/api/export?type=deals")} className="gap-1.5">
            <Download className="h-3.5 w-3.5" />
            Exportar
          </Button>
          <Button size="sm" onClick={() => setShowForm(true)}
            className="gradient-primary border-0 shadow-md shadow-indigo-500/20 hover:opacity-90 gap-1.5">
            <Plus className="h-3.5 w-3.5" />
            Nuevo Deal
          </Button>
        </div>
      </div>

      {/* KPI strip */}
      {!loading && deals.length > 0 && (
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: "Total deals", value: deals.length.toString(), icon: Briefcase, color: "text-indigo-600", bg: "bg-indigo-50" },
            { label: "Valor total", value: formatCurrency(totalValue), icon: TrendingUp, color: "text-emerald-600", bg: "bg-emerald-50" },
            { label: "Prob. promedio", value: `${avgProbability}%`, icon: TrendingUp, color: "text-amber-600", bg: "bg-amber-50" },
          ].map((kpi) => (
            <div key={kpi.label} className="bg-card rounded-xl border p-4 flex items-center gap-3 shadow-sm">
              <div className={cn("rounded-lg p-2", kpi.bg)}>
                <kpi.icon className={cn("h-4 w-4", kpi.color)} />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{kpi.label}</p>
                <p className="text-lg font-bold">{kpi.value}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Content */}
      {loading ? (
        <div className="space-y-2">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-14 bg-muted rounded-xl animate-pulse" style={{ opacity: 1 - i * 0.15 }} />
          ))}
        </div>
      ) : deals.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title="No hay deals aún"
          description="Crea tu primer deal para comenzar a gestionar tu pipeline de ventas."
          actionLabel="Crear deal"
          onAction={() => setShowForm(true)}
        />
      ) : (
        <div className="rounded-xl border overflow-hidden bg-card shadow-sm">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                {["Título", "Contacto", "Valor", "Etapa", "Probabilidad", "Cierre est."].map((h, i) => (
                  <TableHead key={h} className={cn(
                    "text-xs font-semibold uppercase tracking-wide text-muted-foreground",
                    i >= 4 && "hidden md:table-cell",
                    i === 5 && "hidden lg:table-cell",
                  )}>{h}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {deals.map((deal) => {
                const prob = getProbabilityColor(deal.probability);
                return (
                  <TableRow
                    key={deal.id}
                    className="cursor-pointer hover:bg-indigo-50/40 transition-colors group"
                    onClick={() => router.push(`/deals/${deal.id}`)}
                  >
                    <TableCell>
                      <p className="text-sm font-semibold group-hover:text-indigo-700 transition-colors">
                        {deal.title}
                      </p>
                    </TableCell>

                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        <User className="h-3.5 w-3.5 text-muted-foreground/50 shrink-0" />
                        <span className="text-sm text-muted-foreground">{deal.contactName || "—"}</span>
                      </div>
                    </TableCell>

                    <TableCell>
                      <span className="text-sm font-bold text-indigo-600">
                        {formatCurrency(deal.value)}
                      </span>
                    </TableCell>

                    <TableCell>
                      {deal.stageName && (
                        <span
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold"
                          style={{
                            backgroundColor: `${deal.stageColor}18`,
                            color: deal.stageColor || undefined,
                          }}
                        >
                          <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: deal.stageColor || undefined }} />
                          {deal.stageName}
                        </span>
                      )}
                    </TableCell>

                    <TableCell className="hidden md:table-cell">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-16 bg-muted rounded-full overflow-hidden">
                          <div className={cn("h-full rounded-full", prob.bar)} style={{ width: `${deal.probability}%` }} />
                        </div>
                        <span className={cn("text-xs font-bold", prob.text)}>{deal.probability}%</span>
                      </div>
                    </TableCell>

                    <TableCell className="hidden lg:table-cell">
                      {deal.expectedClose ? (
                        <div className="flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-muted-foreground/50" />
                          <span className="text-xs text-muted-foreground">{formatDate(deal.expectedClose)}</span>
                        </div>
                      ) : (
                        <span className="text-muted-foreground/40 text-xs">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      <DealForm open={showForm} onClose={() => { setShowForm(false); load(); }} />
    </div>
  );
}
