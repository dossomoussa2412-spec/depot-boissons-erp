"use client";

import React, { useEffect, useState } from "react";
import { Printer, CheckCircle2, Calculator } from "lucide-react";
import { formatDateTimeFR, formatFCFA, toDateKey } from "@/lib/format";

interface CashSummary {
  dateKey: string;
  totalSalesCount: number;
  totalLiquid: number;
  totalDeposit: number;
  totalGrand: number;
  cashSales: number;
  waveSales: number;
  orangeMoneySales: number;
  mtnMomoSales: number;
  moovMoneySales: number;
  creditGranted: number;
  debtRecoveredCash: number;
  debtRecoveredMobile: number;
  expectedCashInDrawer: number;
}

interface ClosureHistory extends CashSummary {
  id: string;
  actualCashCounted: number;
  variance: number;
  notes?: string | null;
  createdAt: string;
  closedBy: { fullName: string };
}

export function CashClosureClient({ depotName }: { depotName: string }) {
  const [dateKey, setDateKey] = useState(toDateKey(new Date()));
  const [summary, setSummary] = useState<CashSummary | null>(null);
  const [history, setHistory] = useState<ClosureHistory[]>([]);
  const [countedCash, setCountedCash] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  async function load(targetDate = dateKey) {
    const res = await fetch(`/api/cash-closure?date=${targetDate}`);
    if (res.ok) {
      const data = await res.json();
      setSummary(data.summary);
      setHistory(data.history || []);
      setCountedCash(String(data.summary?.expectedCashInDrawer ?? 0));
    }
  }

  useEffect(() => {
    load(dateKey);
  }, [dateKey]);

  async function handleClose(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/cash-closure", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dateKey,
          actualCashCounted: Number(countedCash || 0),
          notes: notes || null,
        }),
      });
      if (!res.ok) {
        const d = await res.json();
        alert(d.error || "Erreur clôture.");
        return;
      }
      setNotes("");
      await load(dateKey);
      alert("Clôture Z de caisse enregistrée !");
    } finally {
      setSaving(false);
    }
  }

  const variance = summary
    ? Number(countedCash || 0) - summary.expectedCashInDrawer
    : 0;

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Clôture de Caisse (Z de Caisse)
          </h1>
          <p className="text-sm text-slate-500">
            Récapitulatif journalier par mode de paiement, crédits accordés et recouvrements
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={dateKey}
            onChange={(e) => setDateKey(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
          />
          <button
            onClick={() => window.print()}
            className="px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold inline-flex items-center gap-1.5"
          >
            <Printer className="w-4 h-4" /> Imprimer Z
          </button>
        </div>
      </div>

      {summary && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="border-b border-slate-200 pb-3 flex items-center justify-between">
              <div>
                <div className="font-bold text-lg text-slate-900">{depotName}</div>
                <div className="text-xs text-slate-500">
                  Z de Caisse du {summary.dateKey} • {summary.totalSalesCount} vente(s)
                </div>
              </div>
              <Calculator className="w-6 h-6 text-orange-600" />
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="p-3 rounded-xl bg-slate-50">
                <div className="text-xs text-slate-500">CA Liquide</div>
                <div className="font-bold text-slate-900">
                  {formatFCFA(summary.totalLiquid)}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50">
                <div className="text-xs text-slate-500">Consignes nettes</div>
                <div className="font-bold text-slate-900">
                  {formatFCFA(summary.totalDeposit)}
                </div>
              </div>
            </div>

            <div className="space-y-2 text-sm border-t border-slate-100 pt-3">
              <div className="flex justify-between">
                <span>Ventes Espèces (FCFA) :</span>
                <span className="font-semibold">{formatFCFA(summary.cashSales)}</span>
              </div>
              <div className="flex justify-between">
                <span>Ventes Wave :</span>
                <span className="font-semibold">{formatFCFA(summary.waveSales)}</span>
              </div>
              <div className="flex justify-between">
                <span>Ventes Orange Money :</span>
                <span className="font-semibold">
                  {formatFCFA(summary.orangeMoneySales)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Ventes MTN MoMo :</span>
                <span className="font-semibold">{formatFCFA(summary.mtnMomoSales)}</span>
              </div>
              <div className="flex justify-between">
                <span>Ventes Moov Money :</span>
                <span className="font-semibold">
                  {formatFCFA(summary.moovMoneySales)}
                </span>
              </div>
              <div className="flex justify-between text-red-600">
                <span>Crédits / Bons accordés :</span>
                <span className="font-bold">{formatFCFA(summary.creditGranted)}</span>
              </div>
              <div className="border-t border-slate-100 pt-2 flex justify-between text-emerald-700">
                <span>Recouvrements créances (Espèces) :</span>
                <span className="font-bold">
                  {formatFCFA(summary.debtRecoveredCash)}
                </span>
              </div>
              <div className="flex justify-between text-sky-700">
                <span>Recouvrements créances (Mobile Money) :</span>
                <span className="font-bold">
                  {formatFCFA(summary.debtRecoveredMobile)}
                </span>
              </div>
              <div className="border-t border-slate-200 pt-3 flex justify-between text-base font-extrabold text-slate-900">
                <span>Espèces attendues en tiroir :</span>
                <span className="text-orange-600">
                  {formatFCFA(summary.expectedCashInDrawer)}
                </span>
              </div>
            </div>
          </div>

          <form
            onSubmit={handleClose}
            className="no-print lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4 text-sm self-start"
          >
            <h2 className="font-bold text-base text-slate-900">
              Validation du Comptage Caisse
            </h2>
            <div>
              <label className="block font-medium mb-1">
                Espèces réelles comptées (FCFA) *
              </label>
              <input
                type="number"
                min={0}
                required
                value={countedCash}
                onChange={(e) => setCountedCash(e.target.value)}
                className="w-full px-3 py-2.5 border border-slate-300 rounded-xl font-bold text-base"
              />
            </div>
            <div
              className={`p-3 rounded-xl font-semibold flex justify-between ${
                variance === 0
                  ? "bg-emerald-50 text-emerald-800"
                  : variance > 0
                  ? "bg-sky-50 text-sky-800"
                  : "bg-red-50 text-red-700"
              }`}
            >
              <span>Écart de caisse :</span>
              <span>{formatFCFA(variance)}</span>
            </div>
            <div>
              <label className="block font-medium mb-1">Observations</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="ex: RAS, billets vérifiés..."
                className="w-full px-3 py-2 border border-slate-300 rounded-xl"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="w-full py-3 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              {saving ? "Enregistrement..." : "Clôturer et Archiver le Z"}
            </button>
          </form>
        </div>
      )}

      <div className="no-print bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 font-bold text-slate-900">
          Historique des clôtures Z
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-2.5 text-left">Journée / Clôture</th>
                <th className="px-4 py-2.5 text-right">CA Total</th>
                <th className="px-4 py-2.5 text-right">Espèces attendues</th>
                <th className="px-4 py-2.5 text-right">Comptées</th>
                <th className="px-4 py-2.5 text-right">Écart</th>
                <th className="px-4 py-2.5 text-left">Par</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {history.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                    Aucune clôture archivée.
                  </td>
                </tr>
              ) : (
                history.map((h) => (
                  <tr key={h.id}>
                    <td className="px-4 py-2.5">
                      <div className="font-bold">{h.dateKey}</div>
                      <div className="text-slate-400">
                        {formatDateTimeFR(h.createdAt)}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold">
                      {formatFCFA(h.totalGrand)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {formatFCFA(h.expectedCashInDrawer)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-bold">
                      {formatFCFA(h.actualCashCounted)}
                    </td>
                    <td
                      className={`px-4 py-2.5 text-right font-bold ${
                        h.variance < 0 ? "text-red-600" : "text-emerald-700"
                      }`}
                    >
                      {formatFCFA(h.variance)}
                    </td>
                    <td className="px-4 py-2.5">{h.closedBy.fullName}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
