"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Table, TableBody, TableCell, TableHead,
  TableHeader, TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { EmptyState } from "@/components/shared/EmptyState";
import { Search, Users, Download, Flame, Thermometer, Snowflake } from "lucide-react";
import { formatDate, SOURCE_LABELS } from "@/lib/constants";
import type { Contact, Temperature, LeadSource } from "@/types";
import { cn } from "@/lib/utils";

interface ContactsTableProps {
  contacts: Contact[];
}

const AVATAR_COLORS = [
  "from-indigo-400 to-violet-500",
  "from-emerald-400 to-teal-500",
  "from-orange-400 to-red-500",
  "from-pink-400 to-rose-500",
  "from-blue-400 to-cyan-500",
  "from-amber-400 to-orange-500",
];

function getAvatarColor(name: string) {
  const idx = name.charCodeAt(0) % AVATAR_COLORS.length;
  return AVATAR_COLORS[idx];
}

function getInitials(name: string) {
  return name.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase();
}

const TEMP_FILTERS = [
  { value: "", label: "Todos", icon: null },
  { value: "hot", label: "Caliente", icon: Flame, color: "text-red-500" },
  { value: "warm", label: "Tibio", icon: Thermometer, color: "text-amber-500" },
  { value: "cold", label: "Frío", icon: Snowflake, color: "text-blue-500" },
] as const;

export function ContactsTable({ contacts }: ContactsTableProps) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [filterTemp, setFilterTemp] = useState<Temperature | "">("");

  const filtered = contacts.filter((c) => {
    const matchesSearch =
      !search ||
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.email?.toLowerCase().includes(search.toLowerCase()) ||
      c.company?.toLowerCase().includes(search.toLowerCase());
    const matchesTemp = !filterTemp || c.temperature === filterTemp;
    return matchesSearch && matchesTemp;
  });

  if (contacts.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title="No hay contactos aún"
        description="Agrega tu primer contacto para comenzar a gestionar tu pipeline de ventas."
        actionLabel="Agregar contacto"
        onAction={() => router.push("/contacts?new=true")}
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Buscar por nombre, email o empresa..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-9 text-sm"
          />
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {TEMP_FILTERS.map((f) => (
            <button
              key={f.value}
              onClick={() => setFilterTemp(f.value as Temperature | "")}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all border",
                filterTemp === f.value
                  ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                  : "bg-background text-muted-foreground border-border hover:border-indigo-300 hover:text-foreground"
              )}
            >
              {f.icon && <f.icon className={cn("h-3 w-3", filterTemp === f.value ? "text-white" : f.color)} />}
              {f.label}
            </button>
          ))}
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.open("/api/export?type=contacts")}
            className="h-8 text-xs gap-1.5 ml-1"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar
          </Button>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border overflow-hidden bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Contacto</TableHead>
              <TableHead className="hidden sm:table-cell text-xs font-semibold uppercase tracking-wide text-muted-foreground">Empresa</TableHead>
              <TableHead className="hidden md:table-cell text-xs font-semibold uppercase tracking-wide text-muted-foreground">Fuente</TableHead>
              <TableHead className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Estado</TableHead>
              <TableHead className="hidden md:table-cell text-xs font-semibold uppercase tracking-wide text-muted-foreground">Score</TableHead>
              <TableHead className="hidden lg:table-cell text-xs font-semibold uppercase tracking-wide text-muted-foreground">Fecha</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((contact) => (
              <TableRow
                key={contact.id}
                className="cursor-pointer hover:bg-indigo-50/40 transition-colors group"
                onClick={() => router.push(`/contacts/${contact.id}`)}
              >
                {/* Contact with avatar */}
                <TableCell>
                  <div className="flex items-center gap-3">
                    <div className={cn(
                      "h-8 w-8 rounded-full bg-gradient-to-br flex items-center justify-center shrink-0 shadow-sm",
                      getAvatarColor(contact.name)
                    )}>
                      <span className="text-[11px] font-bold text-white">
                        {getInitials(contact.name)}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground group-hover:text-indigo-700 transition-colors truncate">
                        {contact.name}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {contact.email || "Sin email"}
                      </p>
                    </div>
                  </div>
                </TableCell>

                <TableCell className="hidden sm:table-cell">
                  {contact.company ? (
                    <span className="text-sm font-medium">{contact.company}</span>
                  ) : (
                    <span className="text-muted-foreground/40">—</span>
                  )}
                </TableCell>

                <TableCell className="hidden md:table-cell">
                  <Badge variant="secondary" className="text-xs font-medium">
                    {SOURCE_LABELS[contact.source as LeadSource] || contact.source}
                  </Badge>
                </TableCell>

                <TableCell>
                  <StatusBadge temperature={contact.temperature as Temperature} size="sm" />
                </TableCell>

                <TableCell className="hidden md:table-cell">
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 w-20 bg-muted rounded-full overflow-hidden">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all",
                          contact.score >= 70 ? "bg-emerald-500" :
                          contact.score >= 40 ? "bg-amber-500" : "bg-red-400"
                        )}
                        style={{ width: `${contact.score}%` }}
                      />
                    </div>
                    <span className="text-xs font-semibold text-muted-foreground w-6 text-right">
                      {contact.score}
                    </span>
                  </div>
                </TableCell>

                <TableCell className="hidden lg:table-cell">
                  <span className="text-xs text-muted-foreground">
                    {formatDate(contact.createdAt)}
                  </span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Footer count */}
      <div className="flex items-center justify-between px-1">
        <p className="text-xs text-muted-foreground">
          Mostrando <span className="font-semibold text-foreground">{filtered.length}</span> de{" "}
          <span className="font-semibold text-foreground">{contacts.length}</span> contactos
        </p>
      </div>
    </div>
  );
}
