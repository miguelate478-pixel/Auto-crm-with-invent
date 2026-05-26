"use client";

import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { DealCard } from "./DealCard";
import { formatCurrency } from "@/lib/constants";
import { cn } from "@/lib/utils";

interface Deal {
  id: string;
  title: string;
  value: number;
  contactName: string | null;
  contactTemperature: string | null;
  probability: number;
}

interface KanbanColumnProps {
  id: string;
  name: string;
  color: string;
  deals: Deal[];
}

export function KanbanColumn({ id, name, color, deals }: KanbanColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id });

  const totalValue = deals.reduce((sum, d) => sum + d.value, 0);

  return (
    <div
      className={cn(
        "flex flex-col min-w-[272px] w-[272px] rounded-2xl transition-all duration-150",
        isOver ? "bg-indigo-50/80 ring-2 ring-indigo-300 ring-offset-1" : "bg-muted/40"
      )}
    >
      {/* Column header */}
      <div className="px-3 pt-3 pb-2">
        <div className="flex items-center gap-2 mb-2">
          <div
            className="w-2.5 h-2.5 rounded-full shrink-0 shadow-sm"
            style={{ backgroundColor: color, boxShadow: `0 0 6px ${color}60` }}
          />
          <h3 className="text-xs font-bold uppercase tracking-wider text-foreground/70 flex-1 truncate">
            {name}
          </h3>
          <span
            className="text-xs font-bold px-2 py-0.5 rounded-full text-white"
            style={{ backgroundColor: color }}
          >
            {deals.length}
          </span>
        </div>

        {/* Total value */}
        <div className="flex items-center justify-between px-2 py-1.5 rounded-lg bg-background/60 border border-border/50">
          <span className="text-[10px] text-muted-foreground font-medium uppercase tracking-wide">Total</span>
          <span className="text-xs font-bold text-foreground">{formatCurrency(totalValue)}</span>
        </div>
      </div>

      {/* Cards */}
      <SortableContext items={deals.map((d) => d.id)} strategy={verticalListSortingStrategy}>
        <div
          ref={setNodeRef}
          className={cn(
            "flex-1 px-2 pb-2 space-y-2 min-h-[120px] overflow-y-auto",
            "scrollbar-thin scrollbar-thumb-border scrollbar-track-transparent"
          )}
        >
          {deals.length === 0 && (
            <div className={cn(
              "h-20 rounded-xl border-2 border-dashed flex items-center justify-center transition-colors",
              isOver ? "border-indigo-400 bg-indigo-50" : "border-border/50"
            )}>
              <p className="text-xs text-muted-foreground/50">Arrastra aquí</p>
            </div>
          )}
          {deals.map((deal) => (
            <DealCard key={deal.id} {...deal} />
          ))}
        </div>
      </SortableContext>
    </div>
  );
}
