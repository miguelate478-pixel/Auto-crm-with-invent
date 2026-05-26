import { db } from "@/db";
import { deals, contacts, activities, pipelineStages } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft, Calendar, DollarSign, Percent,
  Phone, Mail, Building2, TrendingUp, Clock, CheckCircle2, FileText,
  FileDown,
} from "lucide-react";
import { formatCurrency, formatDate, formatRelativeDate, ACTIVITY_TYPE_CONFIG } from "@/lib/constants";
import { DealProducts } from "@/components/deals/DealProducts";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const TYPE_CONFIG: Record<string, { color: string; bg: string }> = {
  call:      { color: "text-blue-600",   bg: "bg-blue-50" },
  email:     { color: "text-violet-600", bg: "bg-violet-50" },
  meeting:   { color: "text-emerald-600",bg: "bg-emerald-50" },
  note:      { color: "text-amber-600",  bg: "bg-amber-50" },
  follow_up: { color: "text-orange-600", bg: "bg-orange-50" },
};

function getProbabilityColor(p: number) {
  if (p >= 70) return { bar: "bg-emerald-500", text: "text-emerald-600", bg: "bg-emerald-50" };
  if (p >= 40) return { bar: "bg-amber-500",   text: "text-amber-600",   bg: "bg-amber-50" };
  return         { bar: "bg-red-400",           text: "text-red-500",     bg: "bg-red-50" };
}

export default async function DealDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const deal = db.select().from(deals).where(eq(deals.id, id)).get();
  if (!deal) notFound();

  const contact = db.select().from(contacts).where(eq(contacts.id, deal.contactId)).get();
  const stage = db.select().from(pipelineStages).where(eq(pipelineStages.id, deal.stageId)).get();
  const dealActivities = db
    .select().from(activities)
    .where(eq(activities.dealId, id))
    .orderBy(desc(activities.createdAt))
    .all();

  const prob = getProbabilityColor(deal.probability);
  const weightedValue = Math.round(deal.value * (deal.probability / 100));

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Back + title */}
      <div className="flex items-start gap-3">
        <Link href="/deals">
          <Button variant="ghost" size="icon-sm" className="mt-0.5 shrink-0">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-xl font-bold truncate">{deal.title}</h1>
            {stage && (
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold"
                style={{ backgroundColor: `${stage.color}18`, color: stage.color }}
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: stage.color }} />
                {stage.name}
              </span>
            )}
          </div>
          {contact && (
            <Link href={`/contacts/${contact.id}`}
              className="text-sm text-muted-foreground hover:text-indigo-600 transition-colors mt-0.5 inline-flex items-center gap-1">
              <Building2 className="h-3 w-3" />
              {contact.name}{contact.company ? ` · ${contact.company}` : ""}
            </Link>
          )}
        </div>
        {/* PDF button */}
        <a href={`/api/deals/${id}/quote-pdf`} target="_blank" rel="noopener noreferrer">
          <Button
            size="sm"
            className="gradient-primary border-0 shadow-md shadow-indigo-500/20 hover:opacity-90 gap-1.5 shrink-0"
          >
            <FileDown className="h-3.5 w-3.5" />
            Cotización PDF
          </Button>
        </a>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: "Valor del deal", value: formatCurrency(deal.value), icon: DollarSign, color: "text-indigo-600", bg: "bg-indigo-50", accent: "from-indigo-500 to-violet-600" },
          { label: "Probabilidad", value: `${deal.probability}%`, icon: Percent, color: prob.text, bg: prob.bg, accent: deal.probability >= 70 ? "from-emerald-500 to-teal-600" : deal.probability >= 40 ? "from-amber-500 to-orange-500" : "from-red-400 to-red-600" },
          { label: "Valor ponderado", value: formatCurrency(weightedValue), icon: TrendingUp, color: "text-emerald-600", bg: "bg-emerald-50", accent: "from-emerald-500 to-teal-600" },
          { label: "Cierre estimado", value: formatDate(deal.expectedClose) ?? "—", icon: Calendar, color: "text-amber-600", bg: "bg-amber-50", accent: "from-amber-500 to-orange-500" },
        ].map((kpi) => (
          <div key={kpi.label} className="relative bg-card rounded-xl border p-4 shadow-sm overflow-hidden">
            <div className={`absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r ${kpi.accent}`} />
            <div className={cn("rounded-lg p-2 w-fit mb-3", kpi.bg)}>
              <kpi.icon className={cn("h-4 w-4", kpi.color)} />
            </div>
            <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">{kpi.label}</p>
            <p className="text-lg font-bold mt-0.5">{kpi.value}</p>
          </div>
        ))}
      </div>

      {/* Probability bar */}
      <div className="bg-card rounded-xl border p-4 shadow-sm">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-semibold">Probabilidad de cierre</span>
          <span className={cn("text-sm font-bold", prob.text)}>{deal.probability}%</span>
        </div>
        <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
          <div className={cn("h-full rounded-full transition-all", prob.bar)} style={{ width: `${deal.probability}%` }} />
        </div>
      </div>

      {/* Products */}
      <DealProducts dealId={id} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Contact info */}
        {contact && (
          <div className="bg-card rounded-xl border shadow-sm overflow-hidden">
            <div className="flex items-center gap-3 px-5 py-4 border-b bg-muted/20">
              <div className="rounded-lg bg-indigo-50 p-2">
                <Building2 className="h-4 w-4 text-indigo-600" />
              </div>
              <p className="text-sm font-semibold">Contacto</p>
            </div>
            <div className="p-5 space-y-3">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-gradient-to-br from-indigo-400 to-violet-500 flex items-center justify-center shrink-0">
                  <span className="text-xs font-bold text-white">
                    {contact.name.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase()}
                  </span>
                </div>
                <div>
                  <p className="font-semibold text-sm">{contact.name}</p>
                  {contact.company && <p className="text-xs text-muted-foreground">{contact.company}</p>}
                </div>
              </div>
              {contact.email && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Mail className="h-3.5 w-3.5 shrink-0" />
                  {contact.email}
                </div>
              )}
              {contact.phone && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Phone className="h-3.5 w-3.5 shrink-0" />
                  {contact.phone}
                </div>
              )}
              <Link href={`/contacts/${contact.id}`}>
                <Button variant="outline" size="sm" className="w-full mt-2 gap-1.5">
                  Ver ficha completa
                </Button>
              </Link>
            </div>
          </div>
        )}

        {/* Notes */}
        {deal.notes && (
          <div className="bg-card rounded-xl border shadow-sm overflow-hidden">
            <div className="flex items-center gap-3 px-5 py-4 border-b bg-muted/20">
              <div className="rounded-lg bg-amber-50 p-2">
                <FileText className="h-4 w-4 text-amber-600" />
              </div>
              <p className="text-sm font-semibold">Notas</p>
            </div>
            <div className="p-5">
              <p className="text-sm text-muted-foreground leading-relaxed">{deal.notes}</p>
            </div>
          </div>
        )}

        {/* Activities */}
        <div className={cn("bg-card rounded-xl border shadow-sm overflow-hidden", !deal.notes && "lg:col-span-2")}>
          <div className="flex items-center gap-3 px-5 py-4 border-b bg-muted/20">
            <div className="rounded-lg bg-violet-50 p-2">
              <Clock className="h-4 w-4 text-violet-600" />
            </div>
            <div>
              <p className="text-sm font-semibold">Actividades</p>
              <p className="text-xs text-muted-foreground">{dealActivities.length} registros</p>
            </div>
          </div>
          <div className="p-5">
            {dealActivities.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                No hay actividades registradas para este deal
              </p>
            ) : (
              <div className="space-y-3">
                {dealActivities.map((activity) => {
                  const config = ACTIVITY_TYPE_CONFIG[activity.type as keyof typeof ACTIVITY_TYPE_CONFIG];
                  const cfg = TYPE_CONFIG[activity.type] ?? TYPE_CONFIG.note;
                  return (
                    <div key={activity.id} className="flex gap-3 items-start p-3 rounded-lg hover:bg-muted/40 transition-colors">
                      <div className={cn("rounded-lg p-1.5 shrink-0 mt-0.5", cfg.bg)}>
                        <FileText className={cn("h-3.5 w-3.5", cfg.color)} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge variant="secondary" className={cn("text-xs font-semibold", cfg.color, cfg.bg)}>
                            {config?.label || activity.type}
                          </Badge>
                          <span className="text-xs text-muted-foreground">
                            {formatRelativeDate(activity.createdAt as number | Date)}
                          </span>
                          {activity.completedAt && (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                          )}
                        </div>
                        <p className="text-sm mt-1 text-foreground/80">{activity.description}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
