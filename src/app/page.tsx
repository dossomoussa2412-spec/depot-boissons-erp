import React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  Boxes,
  CheckCircle2,
  PackageOpen,
  ShoppingCart,
  TrendingUp,
  UserCheck,
  Wallet,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requirePageSession } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import {
  PAYMENT_METHOD_LABELS,
  formatDateTimeFR,
  formatFCFA,
  toDateKey,
} from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await requirePageSession();
  const params = await searchParams;

  const now = new Date();
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  const todayKey = toDateKey(now);

  const [
    settings,
    todaySales,
    todayPayments,
    clientsWithDebt,
    packagingTypes,
    allProducts,
    recentSales,
    todayAttendances,
    activeEmployeesCount,
  ] = await Promise.all([
    prisma.depotSetting.findUnique({ where: { id: "default" } }),
    prisma.sale.findMany({
      where: { status: "COMPLETED", createdAt: { gte: todayStart } },
      include: { items: true },
    }),
    prisma.clientPayment.findMany({
      where: { createdAt: { gte: todayStart } },
    }),
    prisma.client.aggregate({
      where: { isActive: true, financialBalance: { gt: 0 } },
      _sum: { financialBalance: true },
      _count: { id: true },
    }),
    prisma.packagingType.findMany({
      where: { isReturnable: true },
      orderBy: { name: "asc" },
    }),
    prisma.product.findMany({
      where: { isActive: true },
      orderBy: { fullStock: "asc" },
      select: {
        id: true,
        name: true,
        brand: true,
        fullStock: true,
        minStockAlert: true,
        unitType: true,
      },
    }),
    prisma.sale.findMany({
      take: 8,
      orderBy: { createdAt: "desc" },
      include: {
        client: { select: { name: true } },
        cashier: { select: { fullName: true } },
      },
    }),
    prisma.attendance.findMany({
      where: { dateKey: todayKey },
      select: { status: true },
    }),
    prisma.employee.count({ where: { status: "ACTIF" } }),
  ]);

  const lowStockProducts = allProducts.filter(
    (p) => p.fullStock <= p.minStockAlert
  );

  let todayRevenue = 0;
  let cashCollected = 0;
  let mobileCollected = 0;
  let todayGrossMargin = 0;

  for (const s of todaySales) {
    todayRevenue += s.grandTotal;
    if (s.paymentMethod === "ESPECES" || s.paymentMethod === "MIXTE") {
      cashCollected += s.paidAmount;
    } else if (s.paymentMethod !== "CREDIT") {
      mobileCollected += s.paidAmount;
    }
    for (const item of s.items) {
      todayGrossMargin +=
        (item.unitPrice - item.purchasePriceSnapshot) * item.quantity;
    }
  }

  for (const p of todayPayments) {
    if (p.paymentMethod === "ESPECES") {
      cashCollected += p.amount;
    } else {
      mobileCollected += p.amount;
    }
  }

  const totalDebt = clientsWithDebt._sum.financialBalance ?? 0;
  const debtorsCount = clientsWithDebt._count.id ?? 0;
  const totalEmptyOutside = packagingTypes.reduce(
    (acc, pkg) => acc + pkg.emptyOutside,
    0
  );
  const presentToday = todayAttendances.filter(
    (a) => a.status === "PRESENT" || a.status === "RETARD"
  ).length;

  return (
    <AppShell user={user} depotName={settings?.depotName}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Tableau de bord du Dépôt
            </h1>
            <p className="text-sm text-slate-500">
              Vue d&apos;ensemble commerciale, emballages et personnel • Abidjan
            </p>
          </div>
          {user.permissions.canAccessPos && (
            <Link
              href="/pos"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-semibold text-sm shadow-sm transition-colors"
            >
              <ShoppingCart className="w-4 h-4" />
              Ouvrir la Caisse (POS)
            </Link>
          )}
        </div>

        {params.error === "acces_refuse" && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              Accès restreint : vous ne disposez pas des droits nécessaires pour afficher cette section.
            </span>
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>CHIFFRE D&apos;AFFAIRES DU JOUR</span>
              <TrendingUp className="w-4 h-4 text-orange-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">
              {formatFCFA(todayRevenue)}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {todaySales.length} vente(s) validée(s) aujourd&apos;hui
            </div>
            {user.permissions.canViewPurchasesAndMargins && (
              <div className="mt-2 pt-2 border-t border-slate-100 text-xs font-semibold text-emerald-700">
                Marge brute liquide : {formatFCFA(todayGrossMargin)}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>ENCAISSEMENTS (ESPÈCES vs MOBILE)</span>
              <Banknote className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="mt-2 text-lg font-bold text-slate-900">
              Espèces : {formatFCFA(cashCollected)}
            </div>
            <div className="mt-0.5 text-sm font-semibold text-sky-700">
              Mobile Money : {formatFCFA(mobileCollected)}
            </div>
            <div className="mt-1 text-xs text-slate-400">
              Ventes + acomptes clients du jour
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>CRÉANCES CLIENTS TOTALES</span>
              <Wallet className="w-4 h-4 text-red-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-red-600">
              {formatFCFA(totalDebt)}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {debtorsCount} client(s) avec solde dû
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>CASIERS VIDES DEHORS &amp; EFFECTIF</span>
              <PackageOpen className="w-4 h-4 text-amber-600" />
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">
              {totalEmptyOutside} casiers
            </div>
            <div className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-600">
              <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>
                Effectif présent : <strong>{presentToday}</strong> / {activeEmployeesCount} employés actifs
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Ventes récentes */}
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="font-bold text-slate-900">Ventes récentes</h2>
              {user.permissions.canAccessPos && (
                <Link
                  href="/pos"
                  className="text-xs font-semibold text-orange-600 hover:text-orange-700 inline-flex items-center gap-1"
                >
                  Nouvelle vente <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                  <tr>
                    <th className="px-4 py-2.5 text-left">Reçu</th>
                    <th className="px-4 py-2.5 text-left">Client</th>
                    <th className="px-4 py-2.5 text-left">Mode</th>
                    <th className="px-4 py-2.5 text-right">Total</th>
                    <th className="px-4 py-2.5 text-center">Statut</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentSales.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                        Aucune vente enregistrée pour le moment.
                      </td>
                    </tr>
                  ) : (
                    recentSales.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">
                            {s.receiptNumber}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {formatDateTimeFR(s.createdAt)}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          {s.client?.name || s.walkInName || "Client Comptoir"}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {PAYMENT_METHOD_LABELS[s.paymentMethod]}
                          {s.creditAmount > 0 && (
                            <span className="block text-red-600 font-medium">
                              Crédit : {formatFCFA(s.creditAmount)}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-slate-900">
                          {formatFCFA(s.grandTotal)}
                        </td>
                        <td className="px-4 py-3 text-center">
                          {s.status === "COMPLETED" ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700">
                              Validée
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-red-50 text-red-700">
                              Annulée
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Alertes Stock Bas & État des Emballages */}
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <h2 className="font-bold text-slate-900 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                  Alertes Stock Bas ({lowStockProducts.length})
                </h2>
                {user.permissions.canManageStock && (
                  <Link
                    href="/stock"
                    className="text-xs font-semibold text-orange-600 hover:underline"
                  >
                    Approvisionner
                  </Link>
                )}
              </div>
              <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
                {lowStockProducts.length === 0 ? (
                  <div className="p-5 text-sm text-emerald-700 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" />
                    Tous les produits ont un stock suffisant.
                  </div>
                ) : (
                  lowStockProducts.map((p) => (
                    <div
                      key={p.id}
                      className="px-5 py-3 flex items-center justify-between text-sm"
                    >
                      <div>
                        <div className="font-medium text-slate-800">{p.name}</div>
                        <div className="text-xs text-slate-400">
                          Seuil alerte : {p.minStockAlert}
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg bg-red-50 text-red-700 font-bold text-xs">
                        {p.fullStock} restant(s)
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <h2 className="font-bold text-slate-900 flex items-center gap-2">
                  <Boxes className="w-4 h-4 text-slate-700" />
                  Emballages Vides (Stock vs Dehors)
                </h2>
              </div>
              <div className="divide-y divide-slate-100">
                {packagingTypes.map((pkg) => (
                  <div key={pkg.id} className="px-5 py-3 text-sm">
                    <div className="font-medium text-slate-800">{pkg.name}</div>
                    <div className="mt-1 flex items-center justify-between text-xs">
                      <span className="text-emerald-700 font-medium">
                        En stock : {pkg.emptyInStock}
                      </span>
                      <span className="text-amber-700 font-medium">
                        Dehors : {pkg.emptyOutside}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
