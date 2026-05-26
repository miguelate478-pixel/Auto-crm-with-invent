"use client";

import { StatusBadge } from "@/components/shared/StatusBadge";
import { formatCurrency } from "@/lib/constants";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { User, TrendingUp, GripVertical } from "lucide-react";
import type { Temperature } from "@/types";
import { cn } from "@/lib/utils";

interface DealCardProps {
  id: string;
  title: string;
  value: number;
  contactName: string | null;
  contactTemperature: string | null;
  probability: number;
}

function getInitials(name: string | null) {
  if (!name) return "?";
  return name.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase();
}

function getProbabilityColor(p: number) {
  if (p >= 70) return { bar: "bg-emerald-500", text: "text-emerald-600" };
  if (p >= 40) return { bar: "bg-amber-500", text: "text-amber-600" };
  return { bar: "bg-red-400", text: "text-red-500" };
}

export function DealCard({
  id,
  title,
  value,
  contactName,
  contactTemperature,
  probability,
}: DealCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const probColors = getProbabilityColor(probability);

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "group relative bg-card rounded-xl border border-border p-3.5 cursor-grab active:cursor-grabbing",
        "shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-150",
        isDragging && "opacity-40 shadow-xl scale-[1.02] rotate-1"
      )}
      {...attributes}
      {...listeners}
    >
      {/* Drag handle hint */}
      <GripVertical className="absolute right-2 top-3 h-3.5 w-3.5 text-muted-foreground/20 group-hover:text-muted-foreground/50 transition-colors" />

      {/* Title */}
      <p className="text-sm font-semibold leading-snug pr-5 text-foreground mb-3">
        {title}
      </p>

      {/* Value */}
      <div className="flex items-center justify-between mb-3">
        <span className="text-base font-bold text-indigo-600">
          {formatCurrency(value)}
        </span>
        {contactTemperature && (
          <StatusBadge temperature={contactTemperature as Temperature} size="sm" />
        )}
      </div>

      {/* Probability bar */}
      <div className="mb-3">
        <div className="flex items-center justify-between mb-1">
          <span className="text-[10px] text-muted-foreground font-medium uppercase tracking-wide">Probabilidad</span>
          <span className={cn("text-[10px] font-bold", probColors.text)}>{probability}%</span>
        </div>
        <div className="h-1 w-full bg-muted rounded-full overflow-hidden">
          <div
            className={cn("h-full rounded-full transition-all", probColors.bar)}
            style={{ width: `${probability}%` }}
          />
        </div>
      </div>

      {/* Contact */}
      <div className="flex items-center gap-2">
        <div className="h-5 w-5 rounded-full bg-indigo-100 flex items-center justify-center shrink-0">
          <span className="text-[9px] font-bold text-indigo-700">
            {getInitials(contactName)}
          </span>
        </div>
        <span className="text-xs text-muted-foreground truncate">
          {contactName || "Sin contacto"}
        </span>
      </div>
    </div>
  );
}
