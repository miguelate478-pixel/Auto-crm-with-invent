"use client";

import { useState, useEffect } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/EmptyState";
import { ActivityForm } from "@/components/activities/ActivityForm";
import {
  Phone, Mail, Users, FileText, Clock,
  AlertCircle, CheckCircle2, Activity, Plus, Calendar,
} from "lucide-react";
import { formatRelativeDate, formatDate, ACTIVITY_TYPE_CONFIG } from "@/lib/constants";
import type { ActivityType } from "@/types";
import { cn } from "@/lib/utils";

const TYPE_CONFIG: Record<string, { icon: typeof Phone; color: string; bg: string; border: string }> = {
  call:      { icon: Phone,    color: "text-blue-600",   bg: "bg-blue-50",   border: "border-blue-200" },
  email:     { icon: Mail,     color: "text-violet-600", bg: "bg-violet-50", border: "border-violet-200" },
  meeting:   { icon: Users,    color: "text-emerald-600",bg: "bg-emerald-50",border: "border-emerald-200" },
  note:      { icon: FileText, color: "text-amber-600",  bg: "bg-amber-50",  border: "border-amber-200" },
  follow_up: { icon: Clock,    color: "text-orange-600", bg: "bg-orange-50", border: "border-orange-200" },
};

interface ActivityItem {
  id: string;
  type: string;
  description: string;
  contactName: string | null;
  contactId: string;
  scheduledAt: number | Date | null;
  completedAt: number | Date | null;
  createdAt: number | Date;
}

interface FollowUps {
  overdue: ActivityItem[];
  today: ActivityItem[];
  upcoming: ActivityItem[];
  unscheduled: ActivityItem[];
}

function FollowUpCard({ item, variant }: { item: ActivityItem; variant: "overdue" | "today" }) {
  const cfg = TYPE_CONFIG[item.type] ?? TYPE_CONFIG.note;
  const Icon = cfg.icon;
  return (
    <div className={cn(
      "flex items-start gap-3 p-3 rounded-xl border",
      variant === "overdue" ? "bg-red-50 border-red-200" : "bg-amber-50 border-amber-200"
    )}>
      <div className={cn("rounded-lg p-1.5 shrink-0", cfg.bg)}>
        <Icon className={cn("h-3.5 w-3.5", cfg.color)} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium leading-snug">{item.description}</p>
        <div className="flex items-center gap-1.5 mt-1">
          <span className="text-xs font-medium text-muted-foreground">{item.contactName}</span>
          {item.scheduledAt && (
            <>
              <span className="text-muted-foreground/40">·</span>
              <span className={cn("text-xs font-semibold", variant === "overdue" ? "text-red-600" : "text-amber-600")}>
                {formatDate(item.scheduledAt)}
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ActivitiesPage() {
  const [allActivities, setActivities] = useState<ActivityItem[]>([]);
  const [followUps, setFollowUps] = useState<FollowUps | null>(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  const loadData = () => {
    Promise.all([
      fetch("/api/activities").then((r) => r.json()),
      fetch("/api/followups").then((r) => r.json()),
    ]).then(([acts, fups]) => {
      setActivities(acts);
      setFollowUps(fups);
      setLoading(false);
    });
  };

  useEffect(() => { loadData(); }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 bg-muted rounded-lg animate-pulse" />
        <div className="space-y-2">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-16 bg-muted rounded-xl animate-pulse" style={{ opacity: 1 - i * 0.15 }} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Actividades</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Historial de interacciones y seguimientos pendientes
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => setShowForm(true)}
          className="gradient-primary border-0 shadow-md shadow-indigo-500/20 hover:opacity-90 gap-1.5"
        >
          <Plus className="h-3.5 w-3.5" />
          Registrar
        </Button>
      </div>

      <ActivityForm open={showForm} onClose={() => { setShowForm(false); loadData(); }} />

      {/* Alerts: overdue + today */}
      {followUps && (followUps.overdue.length > 0 || followUps.today.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {followUps.overdue.length > 0 && (
            <div className="rounded-xl border border-red-200 bg-red-50/50 p-4">
              <div className="flex items-center gap-2 mb-3">
                <div className="rounded-lg bg-red-100 p-1.5">
                  <AlertCircle className="h-4 w-4 text-red-600" />
                </div>
                <div>
                  <p className="text-sm font-bold text-red-700">Vencidos</p>
                  <p className="text-xs text-red-500">{followUps.overdue.length} seguimientos atrasados</p>
                </div>
              </div>
              <div className="space-y-2">
                {followUps.overdue.map((f) => <FollowUpCard key={f.id} item={f} variant="overdue" />)}
              </div>
            </div>
          )}
          {followUps.today.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
              <div className="flex items-center gap-2 mb-3">
                <div className="rounded-lg bg-amber-100 p-1.5">
                  <Calendar className="h-4 w-4 text-amber-600" />
                </div>
                <div>
                  <p className="text-sm font-bold text-amber-700">Para hoy</p>
                  <p className="text-xs text-amber-500">{followUps.today.length} seguimientos programados</p>
                </div>
              </div>
              <div className="space-y-2">
                {followUps.today.map((f) => <FollowUpCard key={f.id} item={f} variant="today" />)}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Timeline */}
      <div className="bg-card rounded-xl border shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b bg-muted/30">
          <div>
            <p className="text-sm font-semibold">Todas las actividades</p>
            <p className="text-xs text-muted-foreground mt-0.5">{allActivities.length} registros</p>
          </div>
        </div>

        {allActivities.length === 0 ? (
          <EmptyState
            icon={Activity}
            title="Sin actividades"
            description="Las actividades aparecen cuando registras llamadas, emails, reuniones o notas."
          />
        ) : (
          <div className="px-5 py-4">
            <div className="relative">
              {/* Vertical timeline line */}
              <div className="absolute left-[18px] top-0 bottom-0 w-px bg-border" />

              <div className="space-y-1">
                {allActivities.map((activity, idx) => {
                  const cfg = TYPE_CONFIG[activity.type] ?? TYPE_CONFIG.note;
                  const Icon = cfg.icon;
                  const label = ACTIVITY_TYPE_CONFIG[activity.type as ActivityType]?.label || activity.type;

                  return (
                    <div key={activity.id} className="relative flex gap-4 pb-5 last:pb-0">
                      {/* Timeline dot */}
                      <div className={cn(
                        "relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-background shadow-sm",
                        cfg.bg
                      )}>
                        <Icon className={cn("h-3.5 w-3.5", cfg.color)} />
                      </div>

                      {/* Content */}
                      <div className={cn(
                        "flex-1 rounded-xl border p-3.5 hover:shadow-sm transition-shadow",
                        "bg-background",
                        idx === 0 && "ring-1 ring-indigo-100"
                      )}>
                        <div className="flex items-start justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2 flex-wrap">
                            <Badge
                              variant="secondary"
                              className={cn("text-xs font-semibold border", cfg.bg, cfg.color, cfg.border)}
                            >
                              {label}
                            </Badge>
                            {activity.contactName && (
                              <span className="text-xs font-medium text-muted-foreground">
                                {activity.contactName}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {activity.completedAt ? (
                              <div className="flex items-center gap-1 text-emerald-600">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span className="text-xs font-medium">Completado</span>
                              </div>
                            ) : activity.scheduledAt ? (
                              <div className="flex items-center gap-1 text-orange-500">
                                <Clock className="h-3.5 w-3.5" />
                                <span className="text-xs font-medium">Pendiente</span>
                              </div>
                            ) : null}
                            <span className="text-xs text-muted-foreground/60">
                              {formatRelativeDate(activity.createdAt)}
                            </span>
                          </div>
                        </div>
                        <p className="text-sm mt-2 text-foreground/80 leading-relaxed">
                          {activity.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
