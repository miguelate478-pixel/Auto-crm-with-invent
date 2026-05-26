"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { ContactForm } from "./ContactForm";
import { ActivityForm } from "@/components/activities/ActivityForm";
import {
  ArrowLeft, Mail, Phone, Building2, Calendar,
  FileText, Clock, Users, Pencil, Trash2, Plus,
  MessageCircle, Copy, Check, TrendingUp, CheckCircle2,
} from "lucide-react";
import {
  formatCurrency, formatDate, formatRelativeDate,
  cleanPhoneForWhatsApp, ACTIVITY_TYPE_CONFIG, SOURCE_LABELS,
} from "@/lib/constants";
import { toast } from "sonner";
import type { Temperature, ActivityType, LeadSource } from "@/types";
import { cn } from "@/lib/utils";

const TYPE_CONFIG: Record<string, { icon: typeof Phone; color: string; bg: string }> = {
  call:      { icon: Phone,    color: "text-blue-600",   bg: "bg-blue-50" },
  email:     { icon: Mail,     color: "text-violet-600", bg: "bg-violet-50" },
  meeting:   { icon: Users,    color: "text-emerald-600",bg: "bg-emerald-50" },
  note:      { icon: FileText, color: "text-amber-600",  bg: "bg-amber-50" },
  follow_up: { icon: Clock,    color: "text-orange-600", bg: "bg-orange-50" },
};

const AVATAR_COLORS = [
  "from-indigo-400 to-violet-500", "from-emerald-400 to-teal-500",
  "from-orange-400 to-red-500",    "from-pink-400 to-rose-500",
  "from-blue-400 to-cyan-500",     "from-amber-400 to-orange-500",
];

function getAvatarColor(name: string) {
  return AVATAR_COLORS[name.charCodeAt(0) % AVATAR_COLORS.length];
}

interface ContactDetailClientProps {
  contact: {
    id: string; name: string; email: string | null; phone: string | null;
    company: string | null; source: string; temperature: string;
    score: number; notes: string | null; createdAt: number | Date;
  };
  deals: Array<{
    id: string; title: string; value: number; probability: number;
    stageName: string | null; stageColor: string | null; createdAt: number | Date;
  }>;
  activities: Array<{
    id: string; type: string; description: string;
    scheduledAt: number | Date | null; completedAt: number | Date | null;
    createdAt: number | Date;
  }>;
}

export function ContactDetailClient({ contact, deals, activities }: ContactDetailClientProps) {
  const router = useRouter();
  const [showEditForm, setShowEditForm] = useState(false);
  const [showActivityForm, setShowActivityForm] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const handleCopy = async (value: string, field: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedField(field);
    toast.success("Copiado");
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleDelete = async () => {
    if (!confirm("¿Eliminar este contacto? Esta acción no se puede deshacer.")) return;
    const res = await fetch(`/api/contacts/${contact.id}`, { method: "DELETE" });
    if (res.ok) { toast.success("Contacto eliminado"); router.push("/contacts"); }
    else toast.error("Error al eliminar");
  };

  const handleCompleteActivity = async (activityId: string) => {
    const res = await fetch(`/api/activities/${activityId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completedAt: new Date().toISOString() }),
    });
    if (res.ok) { toast.success("Actividad completada"); router.refresh(); }
    else toast.error("Error al completar");
  };

  const totalDealValue = deals.reduce((s, d) => s + d.value, 0);

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex items-start gap-3">
        <Button variant="ghost" size="icon-sm" onClick={() => router.push("/contacts")} className="mt-1 shrink-0">
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 flex-wrap">
            <div className={cn("h-10 w-10 rounded-full bg-gradient-to-br flex items-center justify-center shrink-0 shadow-sm", getAvatarColor(contact.name))}>
              <span className="text-sm font-bold text-white">
                {contact.name.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase()}
              </span>
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl font-bold">{contact.name}</h1>
                <StatusBadge temperature={contact.temperature as Temperature} />
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                {SOURCE_LABELS[contact.source as LeadSource] || contact.source}
                {contact.company && ` · ${contact.company}`}
              </p>
            </div>
          </div>
        </div>
        <div className="flex gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={() => setShowEditForm(true)} className="gap-1.5">
            <Pencil className="h-3.5 w-3.5" /> Editar
          </Button>
          <Button variant="outline" size="sm" onClick={handleDelete} className="gap-1.5 text-destructive hover:text-destructive">
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* Score + KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-card rounded-xl border p-4 shadow-sm">
          <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium mb-2">Score</p>
          <div className="flex items-end gap-2">
            <span className={cn("text-2xl font-bold",
              contact.score >= 70 ? "text-emerald-600" : contact.score >= 40 ? "text-amber-600" : "text-red-500"
            )}>{contact.score}</span>
            <span className="text-sm text-muted-foreground mb-0.5">/100</span>
          </div>
          <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden mt-2">
            <div className={cn("h-full rounded-full",
              contact.score >= 70 ? "bg-emerald-500" : contact.score >= 40 ? "bg-amber-500" : "bg-red-400"
            )} style={{ width: `${contact.score}%` }} />
          </div>
        </div>
        <div className="bg-card rounded-xl border p-4 shadow-sm">
          <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium mb-1">Deals</p>
          <p className="text-2xl font-bold">{deals.length}</p>
        </div>
        <div className="bg-card rounded-xl border p-4 shadow-sm">
          <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium mb-1">Valor total</p>
          <p className="text-lg font-bold text-indigo-600">{formatCurrency(totalDealValue)}</p>
        </div>
        <div className="bg-card rounded-xl border p-4 shadow-sm">
          <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium mb-1">Actividades</p>
          <p className="text-2xl font-bold">{activities.length}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Contact info */}
        <div className="bg-card rounded-xl border shadow-sm overflow-hidden">
          <div className="flex items-center gap-3 px-5 py-4 border-b bg-muted/20">
            <div className="rounded-lg bg-indigo-50 p-2">
              <Building2 className="h-4 w-4 text-indigo-600" />
            </div>
            <p className="text-sm font-semibold">Información</p>
          </div>
          <div className="p-5 space-y-3">
            {contact.email && (
              <div className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <a href={`mailto:${contact.email}`} className="text-sm text-indigo-600 hover:underline flex-1 truncate">
                  {contact.email}
                </a>
                <button onClick={() => handleCopy(contact.email!, "email")} className="p-1 rounded hover:bg-muted">
                  {copiedField === "email" ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5 text-muted-foreground" />}
                </button>
              </div>
            )}
            {contact.phone && (
              <div className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <span className="text-sm flex-1">{contact.phone}</span>
                <div className="flex items-center gap-1">
                  <a href={`https://wa.me/${cleanPhoneForWhatsApp(contact.phone)}`} target="_blank" rel="noopener noreferrer"
                    className="p-1 rounded hover:bg-green-50" title="WhatsApp">
                    <MessageCircle className="h-3.5 w-3.5 text-green-600" />
                  </a>
                  <button onClick={() => handleCopy(contact.phone!, "phone")} className="p-1 rounded hover:bg-muted">
                    {copiedField === "phone" ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5 text-muted-foreground" />}
                  </button>
                </div>
              </div>
            )}
            {contact.company && (
              <div className="flex items-center gap-2">
                <Building2 className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <span className="text-sm">{contact.company}</span>
              </div>
            )}
            <div className="flex items-center gap-2">
              <Calendar className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              <span className="text-sm text-muted-foreground">Creado {formatDate(contact.createdAt)}</span>
            </div>
            {contact.notes && (
              <div className="pt-3 border-t">
                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide mb-1.5">Notas</p>
                <p className="text-sm text-muted-foreground leading-relaxed">{contact.notes}</p>
              </div>
            )}
          </div>
        </div>

        {/* Deals */}
        <div className="bg-card rounded-xl border shadow-sm overflow-hidden">
          <div className="flex items-center gap-3 px-5 py-4 border-b bg-muted/20">
            <div className="rounded-lg bg-violet-50 p-2">
              <TrendingUp className="h-4 w-4 text-violet-600" />
            </div>
            <p className="text-sm font-semibold">Deals ({deals.length})</p>
          </div>
          <div className="p-4">
            {deals.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">Sin deals asociados</p>
            ) : (
              <div className="space-y-2">
                {deals.map((deal) => (
                  <div key={deal.id}
                    className="p-3 rounded-xl border hover:border-indigo-200 hover:bg-indigo-50/30 cursor-pointer transition-all group"
                    onClick={() => router.push(`/deals/${deal.id}`)}>
                    <p className="text-sm font-semibold group-hover:text-indigo-700 transition-colors truncate">{deal.title}</p>
                    <div className="flex items-center justify-between mt-1.5">
                      <span className="text-sm font-bold text-indigo-600">{formatCurrency(deal.value)}</span>
                      {deal.stageName && (
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
                          style={{ backgroundColor: `${deal.stageColor}18`, color: deal.stageColor || undefined }}>
                          {deal.stageName}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Activities */}
        <div className="bg-card rounded-xl border shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b bg-muted/20">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-amber-50 p-2">
                <Clock className="h-4 w-4 text-amber-600" />
              </div>
              <p className="text-sm font-semibold">Actividades ({activities.length})</p>
            </div>
            <Button variant="ghost" size="icon-sm" onClick={() => setShowActivityForm(true)}>
              <Plus className="h-4 w-4" />
            </Button>
          </div>
          <div className="p-4">
            {activities.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                Sin actividades. Registra una llamada, email o nota.
              </p>
            ) : (
              <div className="space-y-2">
                {activities.map((activity) => {
                  const cfg = TYPE_CONFIG[activity.type] ?? TYPE_CONFIG.note;
                  const Icon = cfg.icon;
                  const config = ACTIVITY_TYPE_CONFIG[activity.type as ActivityType];
                  const isPending = !activity.completedAt && activity.scheduledAt;
                  return (
                    <div key={activity.id} className="flex gap-3 p-2.5 rounded-lg hover:bg-muted/40 transition-colors">
                      <div className={cn("rounded-lg p-1.5 shrink-0 h-fit mt-0.5", cfg.bg)}>
                        <Icon className={cn("h-3 w-3", cfg.color)} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className={cn("text-[10px] font-bold uppercase tracking-wide", cfg.color)}>
                            {config?.label || activity.type}
                          </span>
                          {activity.completedAt && <CheckCircle2 className="h-3 w-3 text-emerald-500" />}
                          {isPending && (
                            <button onClick={() => handleCompleteActivity(activity.id)}
                              className="text-[10px] font-semibold text-orange-600 hover:text-orange-700 underline">
                              Completar
                            </button>
                          )}
                        </div>
                        <p className="text-xs mt-0.5 text-foreground/80 line-clamp-2">{activity.description}</p>
                        <p className="text-[10px] text-muted-foreground mt-0.5">{formatRelativeDate(activity.createdAt)}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <ContactForm
        open={showEditForm}
        onClose={() => { setShowEditForm(false); router.refresh(); }}
        initialData={{
          id: contact.id, name: contact.name,
          email: contact.email || "", phone: contact.phone || "",
          company: contact.company || "", source: contact.source,
          temperature: contact.temperature as "cold" | "warm" | "hot",
          notes: contact.notes || "",
        }}
      />
      <ActivityForm
        open={showActivityForm}
        onClose={() => { setShowActivityForm(false); router.refresh(); }}
        preselectedContactId={contact.id}
      />
    </div>
  );
}
