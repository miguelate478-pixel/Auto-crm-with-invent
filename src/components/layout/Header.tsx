"use client";

import { useState } from "react";
import { Search, Bell, Menu, Plus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { MobileNav } from "./MobileNav";
import { usePathname } from "next/navigation";

const pageTitles: Record<string, { title: string; description: string }> = {
  "/": { title: "Dashboard", description: "Resumen de tu negocio" },
  "/pipeline": { title: "Pipeline", description: "Gestión de oportunidades" },
  "/contacts": { title: "Contactos", description: "Clientes y prospectos" },
  "/deals": { title: "Deals", description: "Oportunidades de venta" },
  "/products": { title: "Productos", description: "Inventario HVAC" },
  "/chat": { title: "Chat", description: "Mensajes de WhatsApp" },
  "/activities": { title: "Actividades", description: "Seguimiento de tareas" },
  "/settings": { title: "Configuración", description: "Ajustes del sistema" },
};

export function Header() {
  const [searchQuery, setSearchQuery] = useState("");
  const pathname = usePathname();

  const pageInfo = Object.entries(pageTitles).find(([key]) =>
    key === "/" ? pathname === "/" : pathname.startsWith(key)
  )?.[1] ?? { title: "Auto-CRM", description: "" };

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b bg-card/80 backdrop-blur-sm px-4 md:px-6 shadow-sm">
      {/* Mobile menu */}
      <Sheet>
        <SheetTrigger
          render={
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden cursor-pointer text-muted-foreground hover:text-foreground"
            />
          }
        >
          <Menu className="h-5 w-5" />
        </SheetTrigger>
        <SheetContent side="left" className="w-60 p-0">
          <MobileNav />
        </SheetContent>
      </Sheet>

      {/* Page title — hidden on mobile */}
      <div className="hidden md:block">
        <h2 className="text-sm font-semibold leading-none">{pageInfo.title}</h2>
        <p className="text-xs text-muted-foreground mt-0.5">{pageInfo.description}</p>
      </div>

      <div className="flex-1 flex items-center justify-end gap-3">
        {/* Search */}
        <div className="relative w-full max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Buscar..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-8 h-8 text-sm bg-muted/60 border-transparent focus:border-border focus:bg-background transition-all"
          />
        </div>

        {/* Notifications */}
        <Button
          variant="ghost"
          size="icon"
          className="relative cursor-pointer h-8 w-8 text-muted-foreground hover:text-foreground"
        >
          <Bell className="h-4 w-4" />
          <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-indigo-500" />
        </Button>

        {/* Quick add */}
        <Button
          size="sm"
          className="hidden sm:flex gap-1.5 h-8 gradient-primary border-0 shadow-md shadow-indigo-500/20 hover:opacity-90 transition-opacity cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          Nuevo
        </Button>
      </div>
    </header>
  );
}
