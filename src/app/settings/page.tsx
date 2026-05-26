"use client";

import { useState, useEffect } from "react";
import { Separator } from "@/components/ui/separator";
import {
  Briefcase, Kanban, Terminal, Zap, Webhook,
  Bell, Copy, CheckCheck, Building2, Globe, Users2,
} from "lucide-react";
import { toast } from "sonner";
import { NotificationToggle } from "@/components/shared/NotificationToggle";
import type { CrmConfig } from "@/types";
import { cn } from "@/lib/utils";

function SectionCard({
  icon: Icon,
  title,
  subtitle,
  iconColor = "text-indigo-600",
  iconBg = "bg-indigo-50",
  children,
  className,
}: {
  icon: React.ElementType;
  title: string;
  subtitle?: string;
  iconColor?: string;
  iconBg?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("bg-card rounded-xl border shadow-sm overflow-hidden", className)}>
      <div className="flex items-center gap-3 px-5 py-4 border-b bg-muted/20">
        <div className={cn("rounded-lg p-2 shrink-0", iconBg)}>
          <Icon className={cn("h-4 w-4", iconColor)} />
        </div>
        <div>
          <p className="text-sm font-semibold">{title}</p>
          {subtitle && <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>}
        </div>
      </div>
      <div className="p-5">{children}</div>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between py-2.5 border-b last:border-0">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-sm font-semibold capitalize">{value}</span>
    </div>
  );
}

export default function SettingsPage() {
  const [config, setConfig] = useState<CrmConfig | null>(null);
  const [stages, setStages] = useState<Array<{ id: string; name: string; color: string; order: number; isWon?: boolean; isLost?: boolean }>>([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch("/crm-config.json").then((r) => r.json()).then(setConfig).catch(() => {});
    fetch("/api/pipeline").then((r) => r.json()).then(setStages);
  }, []);

  const webhookUrl = typeof window !== "undefined"
    ? `${window.location.origin}/api/webhook`
    : "http://localhost:3000/api/webhook";

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success("URL copiada al portapapeles");
    setTimeout(() => setCopied(false), 2000);
  };

  const commands = [
    { name: "/setup", description: "Configurar CRM para tu negocio", color: "text-indigo-600", bg: "bg-indigo-50" },
    { name: "/add-lead", description: "Agregar un lead de forma conversacional", color: "text-emerald-600", bg: "bg-emerald-50" },
    { name: "/analyze-pipeline", description: "Analizar pipeline y obtener recomendaciones", color: "text-violet-600", bg: "bg-violet-50" },
    { name: "/daily-briefing", description: "Resumen diario de ventas", color: "text-amber-600", bg: "bg-amber-50" },
    { name: "/import-contacts", description: "Importar contactos desde CSV", color: "text-blue-600", bg: "bg-blue-50" },
    { name: "/customize", description: "Re-personalizar tu CRM", color: "text-orange-600", bg: "bg-orange-50" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight">Configuración</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Ajustes del sistema y herramientas</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

        {/* Business config */}
        <SectionCard icon={Building2} title="Negocio" subtitle="Configuración de tu empresa" iconColor="text-indigo-600" iconBg="bg-indigo-50">
          {config ? (
            <div>
              <InfoRow label="Tipo de negocio" value={config.business.type} />
              <InfoRow label="Industria" value={config.business.industry} />
              <InfoRow label="Tamaño del equipo" value={config.business.teamSize} />
              <Separator className="my-3" />
              <InfoRow label="Idioma" value={config.preferences.language === "es" ? "Español" : "Inglés"} />
              <InfoRow label="Tema" value={config.preferences.theme} />
            </div>
          ) : (
            <div className="flex flex-col items-center py-4 text-center gap-3">
              <div className="rounded-xl bg-muted p-3">
                <Building2 className="h-6 w-6 text-muted-foreground" />
              </div>
              <div>
                <p className="text-sm font-medium">Sin configurar</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Ejecuta <code className="bg-muted px-1.5 py-0.5 rounded text-indigo-700 font-mono">/setup</code> en Claude Code
                </p>
              </div>
            </div>
          )}
        </SectionCard>

        {/* Pipeline stages */}
        <SectionCard icon={Kanban} title="Etapas del Pipeline" subtitle="Flujo de ventas configurado" iconColor="text-violet-600" iconBg="bg-violet-50">
          <div className="space-y-2">
            {stages.map((stage) => (
              <div key={stage.id} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-muted/50 transition-colors">
                <div
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: stage.color, boxShadow: `0 0 6px ${stage.color}60` }}
                />
                <span className="text-sm flex-1 font-medium">{stage.name}</span>
                <span
                  className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white"
                  style={{ backgroundColor: stage.color }}
                >
                  #{stage.order}
                </span>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground mt-3 pt-3 border-t">
            Usa <code className="bg-muted px-1 rounded font-mono text-indigo-700">/customize</code> para modificar las etapas.
          </p>
        </SectionCard>

        {/* Notifications */}
        <SectionCard icon={Bell} title="Notificaciones" subtitle="Alertas de seguimientos" iconColor="text-amber-600" iconBg="bg-amber-50">
          <NotificationToggle />
          <p className="text-xs text-muted-foreground mt-3 pt-3 border-t">
            Las notificaciones te avisan cuando tienes seguimientos vencidos. Se verifican cada 5 minutos.
          </p>
        </SectionCard>

        {/* Webhook */}
        <SectionCard icon={Webhook} title="Webhook" subtitle="Recibe leads automáticamente" iconColor="text-emerald-600" iconBg="bg-emerald-50">
          <p className="text-sm text-muted-foreground mb-4">
            Conecta formularios, landing pages o cualquier herramienta que soporte webhooks.
          </p>
          <div className="flex items-center gap-2 mb-4">
            <code className="flex-1 text-xs bg-muted px-3 py-2.5 rounded-lg font-mono truncate border">
              POST {webhookUrl}
            </code>
            <button
              onClick={() => handleCopy(webhookUrl)}
              className={cn(
                "flex items-center gap-1.5 px-3 py-2.5 rounded-lg text-xs font-semibold transition-all border",
                copied
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-background text-muted-foreground border-border hover:border-indigo-300 hover:text-indigo-600"
              )}
            >
              {copied ? <CheckCheck className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copiado" : "Copiar"}
            </button>
          </div>
          <div className="rounded-lg bg-zinc-950 p-3 text-xs font-mono text-zinc-300 overflow-x-auto">
            <p className="text-zinc-500 mb-1"># Ejemplo con curl:</p>
            <p><span className="text-emerald-400">curl</span> -X POST {webhookUrl} \</p>
            <p className="pl-4"><span className="text-amber-400">-H</span> <span className="text-sky-300">&quot;Content-Type: application/json&quot;</span> \</p>
            <p className="pl-4"><span className="text-amber-400">-d</span> <span className="text-sky-300">&apos;{`{"name":"Juan","email":"j@test.com"}`}&apos;</span></p>
          </div>
        </SectionCard>

        {/* Claude Code commands */}
        <SectionCard
          icon={Terminal}
          title="Comandos de Claude Code"
          subtitle="Automatización con IA"
          iconColor="text-slate-600"
          iconBg="bg-slate-100"
          className="lg:col-span-2"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {commands.map((cmd) => (
              <div
                key={cmd.name}
                className="flex items-start gap-3 p-3.5 rounded-xl border hover:border-indigo-200 hover:bg-indigo-50/30 transition-all group"
              >
                <div className={cn("rounded-lg p-1.5 shrink-0 mt-0.5", cmd.bg)}>
                  <Zap className={cn("h-3.5 w-3.5", cmd.color)} />
                </div>
                <div className="min-w-0">
                  <code className="text-sm font-bold text-foreground group-hover:text-indigo-700 transition-colors">
                    {cmd.name}
                  </code>
                  <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                    {cmd.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
