import { NextResponse } from "next/server";
import { db } from "@/db";
import { contacts, deals, pipelineStages } from "@/db/schema";
import { asc } from "drizzle-orm";

/**
 * GET /api/dashboard/trend
 * Returns monthly aggregated data for the last 6 months:
 * - contacts created
 * - deals created
 * - deals won value
 */
export async function GET() {
  const now = new Date();
  const months: Array<{
    key: string;       // "2025-01"
    label: string;     // "Ene"
    start: number;     // unix seconds
    end: number;
  }> = [];

  // Build last 6 months
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const start = Math.floor(d.getTime() / 1000);
    const end = Math.floor(
      new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime() / 1000
    );
    const label = d.toLocaleDateString("es-PE", { month: "short" });
    months.push({
      key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
      label: label.charAt(0).toUpperCase() + label.slice(1).replace(".", ""),
      start,
      end,
    });
  }

  // Fetch all data (SQLite is local, cheap to fetch all)
  const allContacts = db.select({ createdAt: contacts.createdAt }).from(contacts).all();
  const allDeals = db
    .select({
      createdAt: deals.createdAt,
      value: deals.value,
      stageId: deals.stageId,
    })
    .from(deals)
    .all();

  const stages = db.select().from(pipelineStages).all();
  const wonStageIds = new Set(stages.filter((s) => s.isWon).map((s) => s.id));

  // Helper: convert DB timestamp to unix seconds
  const toSec = (v: Date | number | null): number => {
    if (!v) return 0;
    if (v instanceof Date) return Math.floor(v.getTime() / 1000);
    return v < 1e10 ? v : Math.floor(v / 1000);
  };

  // Aggregate per month
  const result = months.map(({ key, label, start, end }) => {
    const newContacts = allContacts.filter((c) => {
      const t = toSec(c.createdAt);
      return t >= start && t < end;
    }).length;

    const newDeals = allDeals.filter((d) => {
      const t = toSec(d.createdAt);
      return t >= start && t < end;
    }).length;

    const wonValue = allDeals
      .filter((d) => {
        const t = toSec(d.createdAt);
        return t >= start && t < end && wonStageIds.has(d.stageId);
      })
      .reduce((sum, d) => sum + d.value, 0);

    return { key, label, newContacts, newDeals, wonValue };
  });

  return NextResponse.json(result);
}
