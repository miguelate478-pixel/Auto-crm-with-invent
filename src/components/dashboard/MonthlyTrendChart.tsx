"use client";

import { useEffect, useState } from "react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend,
} from "recharts";
import { TrendingUp, Loader2, ArrowUpRight, ArrowDownRight } from "lucide-react";
import { formatCurrency } from "@/lib/constants";
import { cn } from "@/lib/utils";

interface TrendPoint {
  key: string;
  label: string;
  newContacts: number;
  newDeals: number;
  wonValue: number;
}

type ViewMode = "activity" | "revenue";

const CustomTooltip = ({
  active, payload, label, mode,
}: {
  active?: boolean;
  payload?: Array<{ name: string; value: number; color: string }>;
  label?: string;
  mode: ViewMode;
}) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border bg-card shadow-lg p-3 text-xs min-w-[140px]">
      <p className="font-bold text-foreground mb-2">{label}</p>
      {payload.map((p) => (
        <div key={p.name} className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: p.color }} />
            <span className="text-muted-foreground">{p.name}</span>
          </div>
          <span className="font-semibold">
            {mode === "revenue" && p.name === "Ingresos"
              ? formatCurrency(p.value)
              : p.value}
          </span>
        </div>
      ))}
    </div>
  );
};

export function MonthlyTrendChart() {
  const [data, setData] = useState<TrendPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<ViewMode>("activity");

  useEffect(() => {
    fetch("/api/dashboard/trend")
      .then((r) => r.json())
      .then((d) => { setData(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  // Calculate trend vs previous period
  const calcTrend = (key: keyof TrendPoint) => {
    if (data.length < 2) return null;
    const current = data[data.length - 1][key] as number;
    const previous = data[data.length - 2][key] as number;
    if (previous === 0) return null;
    return Math.round(((current - previous) / previous) * 100);
  };

  const contactTrend = calcTrend("newContacts");
  const dealTrend = calcTrend("newDeals");
  const revenueTrend = calcTrend("wonValue");

  const totalContacts = data.reduce((s, d) => s + d.newContacts, 0);
  const totalDeals = data.reduce((s, d) => s + d.newDeals, 0);
  const totalRevenue = data.reduce((s, d) => s + d.wonValue, 0);

  return (
    <div className="bg-card rounded-xl border shadow-sm overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b bg-muted/20">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-indigo-50 p-2">
            <TrendingUp className="h-4 w-4 text-indigo-600" />
          </div>
          <div>
            <p className="text-sm font-semibold">Tendencia mensual</p>
            <p className="text-xs text-muted-foreground mt-0.5">Últimos 6 meses</p>
          </div>
        </div>

        {/* Toggle */}
        <div className="flex items-center gap-1 bg-muted rounded-lg p-1">
          {(["activity", "revenue"] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={cn(
                "px-3 py-1 rounded-md text-xs font-medium transition-all",
                mode === m
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {m === "activity" ? "Actividad" : "Ingresos"}
            </button>
          ))}
        </div>
      </div>

      {/* Summary pills */}
      <div className="grid grid-cols-3 gap-px bg-border border-b">
        {[
          { label: "Contactos", value: totalContacts, trend: contactTrend, format: (v: number) => v.toString() },
          { label: "Deals", value: totalDeals, trend: dealTrend, format: (v: number) => v.toString() },
          { label: "Ingresos", value: totalRevenue, trend: revenueTrend, format: (v: number) => formatCurrency(v) },
        ].map((item) => (
          <div key={item.label} className="bg-card px-4 py-3">
            <p className="text-xs text-muted-foreground">{item.label}</p>
            <div className="flex items-end gap-2 mt-0.5">
              <p className="text-lg font-bold">{item.format(item.value)}</p>
              {item.trend !== null && (
                <div className={cn(
                  "flex items-center gap-0.5 text-xs font-semibold mb-0.5",
                  item.trend >= 0 ? "text-emerald-600" : "text-red-500"
                )}>
                  {item.trend >= 0
                    ? <ArrowUpRight className="h-3 w-3" />
                    : <ArrowDownRight className="h-3 w-3" />}
                  {Math.abs(item.trend)}%
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Chart */}
      <div className="p-5">
        {loading ? (
          <div className="h-52 flex items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : data.length === 0 ? (
          <div className="h-52 flex items-center justify-center text-sm text-muted-foreground">
            Sin datos suficientes
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={200}>
            {mode === "activity" ? (
              <AreaChart data={data} margin={{ top: 5, right: 5, bottom: 0, left: -20 }}>
                <defs>
                  <linearGradient id="colorContacts" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorDeals" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip content={<CustomTooltip mode={mode} />} />
                <Legend
                  iconType="circle"
                  iconSize={8}
                  wrapperStyle={{ fontSize: "11px", paddingTop: "12px" }}
                />
                <Area
                  type="monotone"
                  dataKey="newContacts"
                  name="Contactos"
                  stroke="#6366f1"
                  strokeWidth={2}
                  fill="url(#colorContacts)"
                  dot={{ fill: "#6366f1", r: 3, strokeWidth: 0 }}
                  activeDot={{ r: 5, strokeWidth: 0 }}
                />
                <Area
                  type="monotone"
                  dataKey="newDeals"
                  name="Deals"
                  stroke="#10b981"
                  strokeWidth={2}
                  fill="url(#colorDeals)"
                  dot={{ fill: "#10b981", r: 3, strokeWidth: 0 }}
                  activeDot={{ r: 5, strokeWidth: 0 }}
                />
              </AreaChart>
            ) : (
              <AreaChart data={data} margin={{ top: 5, right: 5, bottom: 0, left: -10 }}>
                <defs>
                  <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `S/${(v / 100).toLocaleString("es-PE", { maximumFractionDigits: 0 })}`}
                />
                <Tooltip content={<CustomTooltip mode={mode} />} />
                <Area
                  type="monotone"
                  dataKey="wonValue"
                  name="Ingresos"
                  stroke="#f59e0b"
                  strokeWidth={2.5}
                  fill="url(#colorRevenue)"
                  dot={{ fill: "#f59e0b", r: 3, strokeWidth: 0 }}
                  activeDot={{ r: 5, strokeWidth: 0 }}
                />
              </AreaChart>
            )}
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
