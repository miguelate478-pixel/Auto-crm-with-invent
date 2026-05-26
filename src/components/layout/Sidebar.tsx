"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Kanban,
  Activity,
  Settings,
  Briefcase,
  MessageSquare,
  Package,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/pipeline", label: "Pipeline", icon: Kanban },
  { href: "/contacts", label: "Contactos", icon: Users },
  { href: "/deals", label: "Deals", icon: Briefcase },
  { href: "/products", label: "Productos", icon: Package },
  { href: "/chat", label: "Chat", icon: MessageSquare },
  { href: "/activities", label: "Actividades", icon: Activity },
];

const bottomItems = [
  { href: "/settings", label: "Configuración", icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();

  const isActive = (href: string) =>
    pathname === href || (href !== "/" && pathname.startsWith(href));

  return (
    <aside className="hidden md:flex md:w-60 md:flex-col bg-[var(--sidebar)] text-[var(--sidebar-foreground)] min-h-screen border-r border-[var(--sidebar-border)]">
      {/* Logo */}
      <div className="flex h-16 items-center gap-3 px-5 border-b border-[var(--sidebar-border)]">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg gradient-primary shadow-lg shadow-indigo-500/30">
          <Zap className="h-4 w-4 text-white" />
        </div>
        <div>
          <span className="text-sm font-bold tracking-tight text-white">Clima Power</span>
          <p className="text-[10px] text-[var(--sidebar-foreground)]/40 leading-none mt-0.5">CRM & Inventario</p>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-5 space-y-0.5">
        <p className="text-[10px] font-semibold uppercase tracking-widest text-[var(--sidebar-foreground)]/30 px-3 mb-3">
          Menú principal
        </p>
        {navItems.map((item) => {
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-150 cursor-pointer relative",
                active
                  ? "sidebar-item-active text-white"
                  : "text-[var(--sidebar-foreground)]/60 hover:text-[var(--sidebar-foreground)] hover:bg-[var(--sidebar-accent)]"
              )}
            >
              <item.icon
                className={cn(
                  "h-4 w-4 shrink-0 transition-colors",
                  active ? "text-indigo-400" : "text-[var(--sidebar-foreground)]/40 group-hover:text-[var(--sidebar-foreground)]/70"
                )}
              />
              {item.label}
              {active && (
                <span className="ml-auto h-1.5 w-1.5 rounded-full bg-indigo-400" />
              )}
            </Link>
          );
        })}
      </nav>

      {/* Bottom */}
      <div className="px-3 pb-4 border-t border-[var(--sidebar-border)] pt-3 space-y-0.5">
        {bottomItems.map((item) => {
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-150 cursor-pointer",
                active
                  ? "sidebar-item-active text-white"
                  : "text-[var(--sidebar-foreground)]/60 hover:text-[var(--sidebar-foreground)] hover:bg-[var(--sidebar-accent)]"
              )}
            >
              <item.icon className="h-4 w-4 shrink-0 text-[var(--sidebar-foreground)]/40 group-hover:text-[var(--sidebar-foreground)]/70" />
              {item.label}
            </Link>
          );
        })}
        <div className="px-3 pt-3">
          <div className="flex items-center gap-2">
            <div className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <p className="text-[10px] text-[var(--sidebar-foreground)]/30">v1.0 · Online</p>
          </div>
        </div>
      </div>
    </aside>
  );
}
