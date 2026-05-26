"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Phone, Mail, Users, FileText, Clock, ArrowRight } from "lucide-react";
import { formatRelativeDate } from "@/lib/constants";

interface ActivityItem {
  id: string;
  type: string;
  description: string;
  contactName: string | null;
  createdAt: number | Date;
}

const typeConfig: Record<string, { icon: typeof Phone; color: string; bg: string }> = {
  call:      { icon: Phone,     color: "text-blue-600",   bg: "bg-blue-50" },
  email:     { icon: Mail,      color: "text-violet-600", bg: "bg-violet-50" },
  meeting:   { icon: Users,     color: "text-emerald-600",bg: "bg-emerald-50" },
  note:      { icon: FileText,  color: "text-amber-600",  bg: "bg-amber-50" },
  follow_up: { icon: Clock,     color: "text-orange-600", bg: "bg-orange-50" },
};

interface RecentActivityProps {
  activities: ActivityItem[];
}

export function RecentActivity({ activities }: RecentActivityProps) {
  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-center justify-between border-b pb-3">
        <CardTitle className="text-sm font-semibold">Actividad Reciente</CardTitle>
        <button className="flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition-colors">
          Ver todo <ArrowRight className="h-3 w-3" />
        </button>
      </CardHeader>
      <CardContent className="pt-4">
        {activities.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <div className="rounded-full bg-muted p-3 mb-3">
              <Clock className="h-5 w-5 text-muted-foreground" />
            </div>
            <p className="text-sm font-medium text-muted-foreground">Sin actividad reciente</p>
            <p className="text-xs text-muted-foreground/60 mt-1">Las actividades aparecerán aquí</p>
          </div>
        ) : (
          <div className="space-y-3">
            {activities.slice(0, 5).map((activity) => {
              const cfg = typeConfig[activity.type] ?? typeConfig.note;
              const Icon = cfg.icon;
              return (
                <div
                  key={activity.id}
                  className="group flex items-start gap-3 p-2 rounded-lg hover:bg-muted/50 transition-colors cursor-default"
                >
                  <div className={`rounded-lg p-2 shrink-0 ${cfg.bg}`}>
                    <Icon className={`h-3.5 w-3.5 ${cfg.color}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate leading-snug">{activity.description}</p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      {activity.contactName && (
                        <>
                          <span className="text-xs text-muted-foreground font-medium">{activity.contactName}</span>
                          <span className="text-muted-foreground/40 text-xs">·</span>
                        </>
                      )}
                      <span className="text-xs text-muted-foreground/60">
                        {formatRelativeDate(activity.createdAt)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
