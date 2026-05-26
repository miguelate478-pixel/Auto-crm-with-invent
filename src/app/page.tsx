import { db } from "@/db";
import { contacts, deals, activities, pipelineStages } from "@/db/schema";
import { eq, asc, desc } from "drizzle-orm";
import { KPICards } from "@/components/dashboard/KPICards";
import { PipelineChart } from "@/components/dashboard/PipelineChart";
import { RecentActivity } from "@/components/dashboard/RecentActivity";
import { NotificationBanner } from "@/components/dashboard/NotificationBanner";
import { MonthlyTrendChart } from "@/components/dashboard/MonthlyTrendChart";
import type { DashboardStats } from "@/types";

export const dynamic = "force-dynamic";

export default function DashboardPage() {
  const allContacts = db.select().from(contacts).all();
  const allDeals = db.select().from(deals).all();
  const stages = db
    .select()
    .from(pipelineStages)
    .orderBy(asc(pipelineStages.order))
    .all();

  const activeDeals = allDeals.filter((d) => {
    const stage = stages.find((s) => s.id === d.stageId);
    return stage && !stage.isWon && !stage.isLost;
  });

  const wonDeals = allDeals.filter((d) => {
    const stage = stages.find((s) => s.id === d.stageId);
    return stage?.isWon;
  });

  const stats: DashboardStats = {
    totalContacts: allContacts.length,
    activeDeals: activeDeals.length,
    totalPipelineValue: activeDeals.reduce((sum, d) => sum + d.value, 0),
    wonDealsValue: wonDeals.reduce((sum, d) => sum + d.value, 0),
    conversionRate:
      allDeals.length > 0
        ? Math.round((wonDeals.length / allDeals.length) * 100)
        : 0,
    hotLeads: allContacts.filter((c) => c.temperature === "hot").length,
  };

  const pipelineData = stages
    .filter((s) => !s.isLost)
    .map((stage) => ({
      name: stage.name,
      count: allDeals.filter((d) => d.stageId === stage.id).length,
      value: allDeals
        .filter((d) => d.stageId === stage.id)
        .reduce((sum, d) => sum + d.value, 0),
      color: stage.color,
    }));

  const recentActivities = db
    .select({
      id: activities.id,
      type: activities.type,
      description: activities.description,
      contactName: contacts.name,
      createdAt: activities.createdAt,
    })
    .from(activities)
    .leftJoin(contacts, eq(activities.contactId, contacts.id))
    .orderBy(desc(activities.createdAt))
    .limit(5)
    .all();

  const isFirstRun = allContacts.length === 0 && allDeals.length === 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Bienvenido de vuelta 👋</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Aquí está el resumen de tu negocio hoy
          </p>
        </div>
      </div>

      {isFirstRun && (
        <div className="rounded-xl border border-indigo-200 bg-gradient-to-br from-indigo-50 to-violet-50 p-6">
          <div className="flex items-center gap-2 mb-2">
            <div className="h-6 w-6 rounded-lg gradient-primary flex items-center justify-center">
              <span className="text-white text-xs font-bold">!</span>
            </div>
            <h2 className="text-base font-semibold text-indigo-900">Bienvenido a Clima Power CRM</h2>
          </div>
          <p className="text-sm text-indigo-700/70 mb-4">
            Tu CRM está listo. Aquí tienes cómo comenzar:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
            <div className="p-3 rounded-lg bg-white/80 border border-indigo-100 shadow-sm">
              <p className="font-semibold text-indigo-900">1. Personaliza tu CRM</p>
              <p className="text-xs text-indigo-600/70 mt-1">
                Ejecuta <code className="bg-indigo-100 px-1 rounded text-indigo-800">/setup</code> en Claude Code
              </p>
            </div>
            <div className="p-3 rounded-lg bg-white/80 border border-indigo-100 shadow-sm">
              <p className="font-semibold text-indigo-900">2. Agrega contactos</p>
              <p className="text-xs text-indigo-600/70 mt-1">
                Ve a Contactos o usa <code className="bg-indigo-100 px-1 rounded text-indigo-800">/add-lead</code>
              </p>
            </div>
            <div className="p-3 rounded-lg bg-white/80 border border-indigo-100 shadow-sm">
              <p className="font-semibold text-indigo-900">3. Carga datos demo</p>
              <p className="text-xs text-indigo-600/70 mt-1">
                Ejecuta <code className="bg-indigo-100 px-1 rounded text-indigo-800">npm run seed</code> en terminal
              </p>
            </div>
          </div>
        </div>
      )}

      <NotificationBanner />

      <KPICards stats={stats} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <PipelineChart data={pipelineData} />
        </div>
        <div>
          <RecentActivity
            activities={
              recentActivities as Array<{
                id: string;
                type: string;
                description: string;
                contactName: string | null;
                createdAt: number | Date;
              }>
            }
          />
        </div>
      </div>

      <MonthlyTrendChart />
    </div>
  );
}
