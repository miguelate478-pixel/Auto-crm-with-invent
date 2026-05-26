"use client";

import { Users, Briefcase, TrendingUp, Flame, ArrowUpRight } from "lucide-react";
import { formatCurrency } from "@/lib/constants";
import type { DashboardStats } from "@/types";

interface KPICardsProps {
  stats: DashboardStats;
}

const cards = (stats: DashboardStats) => [
  {
    title: "Total Contactos",
    value: stats.totalContacts.toString(),
    change: "+12% este mes",
    icon: Users,
    gradient: "from-indigo-500 to-violet-600",
    iconBg: "bg-indigo-500/10",
    iconColor: "text-indigo-600",
    shadow: "shadow-indigo-500/10",
  },
  {
    title: "Deals Activos",
    value: stats.activeDeals.toString(),
    change: `${stats.conversionRate}% conversión`,
    icon: Briefcase,
    gradient: "from-violet-500 to-purple-600",
    iconBg: "bg-violet-500/10",
    iconColor: "text-violet-600",
    shadow: "shadow-violet-500/10",
  },
  {
    title: "Valor en Pipeline",
    value: formatCurrency(stats.totalPipelineValue),
    change: `${formatCurrency(stats.wonDealsValue)} ganado`,
    icon: TrendingUp,
    gradient: "from-emerald-500 to-teal-600",
    iconBg: "bg-emerald-500/10",
    iconColor: "text-emerald-600",
    shadow: "shadow-emerald-500/10",
  },
  {
    title: "Leads Calientes",
    value: stats.hotLeads.toString(),
    change: "Requieren atención",
    icon: Flame,
    gradient: "from-orange-500 to-red-500",
    iconBg: "bg-orange-500/10",
    iconColor: "text-orange-600",
    shadow: "shadow-orange-500/10",
  },
];

export function KPICards({ stats }: KPICardsProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards(stats).map((card) => (
        <div
          key={card.title}
          className={`group relative bg-card rounded-xl p-5 border border-border shadow-sm ${card.shadow} hover:shadow-lg transition-all duration-200 hover:-translate-y-0.5 overflow-hidden cursor-default`}
        >
          {/* Subtle gradient accent top bar */}
          <div className={`absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r ${card.gradient}`} />

          <div className="flex items-start justify-between mb-4">
            <div className={`rounded-xl p-2.5 ${card.iconBg}`}>
              <card.icon className={`h-5 w-5 ${card.iconColor}`} />
            </div>
            <ArrowUpRight className="h-4 w-4 text-muted-foreground/30 group-hover:text-muted-foreground transition-colors" />
          </div>

          <div>
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
              {card.title}
            </p>
            <p className="text-2xl font-bold tracking-tight text-foreground">
              {card.value}
            </p>
            <p className="text-xs text-muted-foreground mt-1.5">
              {card.change}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}
