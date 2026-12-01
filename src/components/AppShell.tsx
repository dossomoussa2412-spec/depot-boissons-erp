"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  ShoppingCart,
  Users,
  Package,
  Warehouse,
  Calculator,
  UserCheck,
  Banknote,
  ShieldCheck,
  LogOut,
  Menu,
  X,
  Beer,
} from "lucide-react";
import type { SessionUser } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/permissions";

interface AppShellProps {
  user: SessionUser;
  depotName?: string;
  children: React.ReactNode;
}

export function AppShell({
  user,
  depotName = "Dépôt Ivoire Boissons",
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const p = user.permissions;

  const navItems = [
    {
      href: "/",
      label: "Tableau de bord",
      icon: LayoutDashboard,
      visible: true,
    },
    {
      href: "/pos",
      label: "Caisse / POS",
      icon: ShoppingCart,
      visible: p.canAccessPos,
    },
    {
      href: "/clients",
      label: "Clients & Créances",
      icon: Users,
      visible: p.canManageClients,
    },
    {
      href: "/catalogue",
      label: "Catalogue & Tarifs",
      icon: Package,
      visible: p.canManageStock,
    },
    {
      href: "/stock",
      label: "Stock & Emballages",
      icon: Warehouse,
      visible: p.canManageStock,
    },
    {
      href: "/caisse-z",
      label: "Clôture Z de Caisse",
      icon: Calculator,
      visible: p.canCloseCash,
    },
    {
      href: "/rh",
      label: "RH & Présences",
      icon: UserCheck,
      visible: p.canAccessHR,
    },
    {
      href: "/rh/paie",
      label: "Paie & Bulletins",
      icon: Banknote,
      visible: p.canManagePayroll,
    },
    {
      href: "/admin",
      label: "Utilisateurs & Accès",
      icon: ShieldCheck,
      visible: p.canManageUsersAndSettings,
    },
  ].filter((item) => item.visible);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    if (href === "/rh") {
      return pathname === "/rh" || pathname.startsWith("/rh/employes");
    }
    return pathname === href || pathname.startsWith(href + "/");
  };

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Sidebar Desktop */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-slate-900 text-slate-100 border-r border-slate-800">
        <div className="flex items-center gap-3 px-5 h-16 border-b border-slate-800">
          <div className="w-9 h-9 rounded-lg bg-orange-500 flex items-center justify-center text-white shadow-sm">
            <Beer className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-sm truncate text-white">{depotName}</div>
            <div className="text-[11px] text-slate-400 truncate">ERP / POS • Abidjan</div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? "bg-orange-600 text-white shadow-sm"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 bg-slate-950/50">
          <div className="mb-3">
            <div className="text-sm font-semibold text-white truncate">
              {user.fullName}
            </div>
            <div className="text-xs text-orange-400 font-medium">
              {ROLE_LABELS[user.role]}
            </div>
          </div>
          <button
            onClick={handleLogout}
            disabled={loggingOut}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium bg-slate-800 hover:bg-red-600/90 text-slate-200 hover:text-white transition-colors"
          >
            <LogOut className="w-4 h-4" />
            {loggingOut ? "Déconnexion..." : "Se déconnecter"}
          </button>
        </div>
      </aside>

      {/* Mobile Header & Drawer */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="no-print lg:hidden sticky top-0 z-30 flex items-center justify-between h-14 px-4 bg-slate-900 text-white border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-orange-500 flex items-center justify-center">
              <Beer className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-sm truncate">{depotName}</span>
          </div>
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="p-2 rounded-lg hover:bg-slate-800"
            aria-label="Menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </header>

        {mobileOpen && (
          <div className="no-print lg:hidden fixed inset-0 z-40 flex">
            <div
              className="fixed inset-0 bg-black/50"
              onClick={() => setMobileOpen(false)}
            />
            <div className="relative w-72 max-w-full bg-slate-900 text-slate-100 flex flex-col h-full p-4 z-50">
              <div className="flex items-center justify-between pb-4 border-b border-slate-800">
                <div>
                  <div className="font-bold text-white">{depotName}</div>
                  <div className="text-xs text-orange-400">
                    {user.fullName} ({ROLE_LABELS[user.role]})
                  </div>
                </div>
                <button onClick={() => setMobileOpen(false)} className="p-1">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="flex-1 py-4 space-y-1 overflow-y-auto">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                        active
                          ? "bg-orange-600 text-white"
                          : "text-slate-300 hover:bg-slate-800"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
              <button
                onClick={handleLogout}
                className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-sm bg-slate-800 hover:bg-red-600 text-white"
              >
                <LogOut className="w-4 h-4" />
                Se déconnecter
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 p-4 md:p-6 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
