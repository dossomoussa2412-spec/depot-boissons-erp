"use client";

import React, { useEffect, useState } from "react";
import {
  Banknote,
  Printer,
  Plus,
  CheckCircle2,
  X,
  FileSpreadsheet,
} from "lucide-react";
import type { PaymentMethod, PayslipStatus } from "@prisma/client";
import {
  MONTHS_FR,
  PAYMENT_METHOD_LABELS,
  formatDateFR,
  formatFCFA,
} from "@/lib/format";

interface PayslipRow {
  id: string;
  reference: string;
  month: number;
  year: number;
  workedDays: number;
  lateCount: number;
  unjustifiedAbsences: number;
  baseSalary: number;
  transportAllowance: number;
  housingAllowance: number;
  mealAllowance: number;
  overtimeAmount: number;
  performanceBonus: number;
  grossSalary: number;
  absenceDeduction: number;
  advanceDeduction: number;
  cnpsEmployeeDeduction: number;
  taxDeduction: number;
  otherDeduction: number;
  netPayable: number;
  status: PayslipStatus;
  paymentMethod?: PaymentMethod | null;
  paidAt?: string | null;
  notes?: string | null;
  employee: {
    id: string;
    matricule: string;
    firstName: string;
    lastName: string;
    position: string;
    cnpsNumber?: string | null;
    hireDate: string;
  };
}

interface EmployeeOption {
  id: string;
  matricule: string;
  firstName: string;
  lastName: string;
  position: string;
  contracts: Array<{ contractType: string; baseSalary: number }>;
}

interface AdvanceRow {
  id: string;
  amount: number;
  advanceDate: string;
  targetMonth: number;
  targetYear: number;
  paymentMethod: PaymentMethod;
  reason?: string | null;
  isDeducted: boolean;
  employee: { matricule: string; firstName: string; lastName: string };
}

export function PayrollClient({
  depotInfo,
}: {
  depotInfo: {
    depotName: string;
    address: string;
    phone: string;
    rccm?: string | null;
    ccNumber?: string | null;
  };
}) {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [tab, setTab] = useState<"payslips" | "advances">("payslips");

  const [payslips, setPayslips] = useState<PayslipRow[]>([]);
  const [employees, setEmployees] = useState<EmployeeOption[]>([]);
  const [advances, setAdvances] = useState<AdvanceRow[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal générer bulletin
  const [showGen, setShowGen] = useState(false);
  const [genForm, setGenForm] = useState({
    employeeId: "",
    overtimeAmount: "0",
    performanceBonus: "0",
    taxDeduction: "0",
    otherDeduction: "0",
    applyCnps: true,
    notes: "",
  });

  // Modal avance
  const [showAdv, setShowAdv] = useState(false);
  const [advForm, setAdvForm] = useState({
    employeeId: "",
    amount: "20000",
    paymentMethod: "ESPECES" as PaymentMethod,
    reason: "Avance sur salaire",
  });

  // Modal payer bulletin
  const [payingPayslip, setPayingPayslip] = useState<PayslipRow | null>(null);
  const [payMethod, setPayMethod] = useState<PaymentMethod>("ESPECES");

  // Modal impression A4
  const [printPayslip, setPrintPayslip] = useState<PayslipRow | null>(null);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch(`/api/hr/payslips?month=${month}&year=${year}`);
      if (res.ok) {
        const d = await res.json();
        setPayslips(d.payslips || []);
        setEmployees(d.employees || []);
        setAdvances(d.advances || []);
        if (d.employees?.length) {
          setGenForm((f) => ({
            ...f,
            employeeId: f.employeeId || d.employees[0].id,
          }));
          setAdvForm((f) => ({
            ...f,
            employeeId: f.employeeId || d.employees[0].id,
          }));
        }
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [month, year]);

  async function handleGeneratePayslip(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/hr/payslips", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        employeeId: genForm.employeeId,
        month,
        year,
        overtimeAmount: Number(genForm.overtimeAmount || 0),
        performanceBonus: Number(genForm.performanceBonus || 0),
        taxDeduction: Number(genForm.taxDeduction || 0),
        otherDeduction: Number(genForm.otherDeduction || 0),
        applyCnps: genForm.applyCnps,
        notes: genForm.notes || null,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      alert(d.error || "Erreur génération bulletin.");
      return;
    }
    setShowGen(false);
    await load();
  }

  async function handleCreateAdvance(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/hr/advances", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        employeeId: advForm.employeeId,
        amount: Number(advForm.amount),
        targetMonth: month,
        targetYear: year,
        paymentMethod: advForm.paymentMethod,
        reason: advForm.reason,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      alert(d.error || "Erreur avance.");
      return;
    }
    setShowAdv(false);
    await load();
  }

  async function handlePayPayslip(e: React.FormEvent) {
    e.preventDefault();
    if (!payingPayslip) return;
    const res = await fetch(`/api/hr/payslips/${payingPayslip.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paymentMethod: payMethod }),
    });
    if (!res.ok) {
      alert("Erreur paiement.");
      return;
    }
    setPayingPayslip(null);
    await load();
  }

  const totalNet = payslips.reduce((s, p) => s + p.netPayable, 0);

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Paie, Avances &amp; Bulletins de Salaire
          </h1>
          <p className="text-sm text-slate-500">
            Calcul automatique depuis les contrats, pointages et avances sur salaire
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
          >
            {MONTHS_FR.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
          <input
            type="number"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="w-24 px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
          />
          <button
            onClick={() => setShowAdv(true)}
            className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Avance sur salaire
          </button>
          <button
            onClick={() => setShowGen(true)}
            className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-sm font-semibold inline-flex items-center gap-1.5"
          >
            <FileSpreadsheet className="w-4 h-4" /> Générer un Bulletin
          </button>
        </div>
      </div>

      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <div className="flex gap-2 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-sm">
          <button
            onClick={() => setTab("payslips")}
            className={`px-3.5 py-2 rounded-xl text-sm font-medium ${
              tab === "payslips"
                ? "bg-orange-600 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Bulletins ({payslips.length})
          </button>
          <button
            onClick={() => setTab("advances")}
            className={`px-3.5 py-2 rounded-xl text-sm font-medium ${
              tab === "advances"
                ? "bg-orange-600 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Avances du mois ({advances.length})
          </button>
        </div>

        <div className="bg-white px-4 py-2.5 rounded-xl border border-slate-200 text-sm">
          Masse salariale nette ({MONTHS_FR[month - 1]} {year}) :{" "}
          <strong className="text-orange-600">{formatFCFA(totalNet)}</strong>
        </div>
      </div>

      {tab === "payslips" ? (
        <div className="no-print bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 text-left">Employé</th>
                  <th className="px-4 py-3 text-right">Brut + Primes</th>
                  <th className="px-4 py-3 text-right">Retenues (Abs/Av/CNPS)</th>
                  <th className="px-4 py-3 text-right">Net à Payer</th>
                  <th className="px-4 py-3 text-center">Statut</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                      Chargement...
                    </td>
                  </tr>
                ) : payslips.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                      Aucun bulletin généré pour {MONTHS_FR[month - 1]} {year}.
                    </td>
                  </tr>
                ) : (
                  payslips.map((p) => {
                    const totalRetenues =
                      p.absenceDeduction +
                      p.advanceDeduction +
                      p.cnpsEmployeeDeduction +
                      p.taxDeduction +
                      p.otherDeduction;
                    return (
                      <tr key={p.id}>
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-900">
                            {p.employee.lastName} {p.employee.firstName}
                          </div>
                          <div className="text-xs text-slate-400">
                            {p.reference} • {p.workedDays}j travaillés
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {formatFCFA(p.grossSalary)}
                        </td>
                        <td className="px-4 py-3 text-right text-red-600 text-xs">
                          -{formatFCFA(totalRetenues)}
                        </td>
                        <td className="px-4 py-3 text-right font-extrabold text-slate-900">
                          {formatFCFA(p.netPayable)}
                        </td>
                        <td className="px-4 py-3 text-center">
                          {p.status === "PAYE" ? (
                            <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold">
                              Payé ({p.paymentMethod})
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 text-xs font-semibold">
                              En attente
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex gap-2">
                            {p.status === "EN_ATTENTE" && (
                              <button
                                onClick={() => setPayingPayslip(p)}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-semibold inline-flex items-center gap-1"
                              >
                                <Banknote className="w-3.5 h-3.5" /> Payer
                              </button>
                            )}
                            <button
                              onClick={() => setPrintPayslip(p)}
                              className="px-2.5 py-1 rounded-lg bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-1"
                            >
                              <Printer className="w-3.5 h-3.5" /> Bulletin A4
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="no-print bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 text-left">Employé</th>
                  <th className="px-4 py-3 text-left">Date</th>
                  <th className="px-4 py-3 text-left">Mode / Motif</th>
                  <th className="px-4 py-3 text-right">Montant</th>
                  <th className="px-4 py-3 text-center">Déduit sur paie</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {advances.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                      Aucune avance accordée ce mois-ci.
                    </td>
                  </tr>
                ) : (
                  advances.map((a) => (
                    <tr key={a.id}>
                      <td className="px-4 py-3 font-bold">
                        {a.employee.lastName} {a.employee.firstName}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {formatDateFR(a.advanceDate)}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div>{PAYMENT_METHOD_LABELS[a.paymentMethod]}</div>
                        <div className="text-slate-400">{a.reason}</div>
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-orange-600">
                        {formatFCFA(a.amount)}
                      </td>
                      <td className="px-4 py-3 text-center text-xs">
                        {a.isDeducted ? (
                          <span className="text-emerald-700 font-semibold">
                            Déduit
                          </span>
                        ) : (
                          <span className="text-amber-700 font-semibold">
                            À déduire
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
      )}

      {/* Modal Générer Bulletin */}
      {showGen && (
        <div className="no-print fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleGeneratePayslip}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl text-sm"
          >
            <h3 className="font-bold text-lg">
              Générer Bulletin ({MONTHS_FR[month - 1]} {year})
            </h3>
            <div>
              <label className="block font-medium mb-1">Employé actif *</label>
              <select
                required
                value={genForm.employeeId}
                onChange={(e) =>
                  setGenForm({ ...genForm, employeeId: e.target.value })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
              >
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.lastName} {e.firstName} —{" "}
                    {e.contracts[0]
                      ? formatFCFA(e.contracts[0].baseSalary)
                      : "Sans contrat"}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium mb-1">
                  Heures supp. (FCFA)
                </label>
                <input
                  type="number"
                  min={0}
                  value={genForm.overtimeAmount}
                  onChange={(e) =>
                    setGenForm({ ...genForm, overtimeAmount: e.target.value })
                  }
                  className="w-full px-3 py-2 border rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">
                  Prime rendement (FCFA)
                </label>
                <input
                  type="number"
                  min={0}
                  value={genForm.performanceBonus}
                  onChange={(e) =>
                    setGenForm({ ...genForm, performanceBonus: e.target.value })
                  }
                  className="w-full px-3 py-2 border rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">ITS / Impôt (FCFA)</label>
                <input
                  type="number"
                  min={0}
                  value={genForm.taxDeduction}
                  onChange={(e) =>
                    setGenForm({ ...genForm, taxDeduction: e.target.value })
                  }
                  className="w-full px-3 py-2 border rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">
                  Autre retenue (FCFA)
                </label>
                <input
                  type="number"
                  min={0}
                  value={genForm.otherDeduction}
                  onChange={(e) =>
                    setGenForm({ ...genForm, otherDeduction: e.target.value })
                  }
                  className="w-full px-3 py-2 border rounded-lg"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={genForm.applyCnps}
                onChange={(e) =>
                  setGenForm({ ...genForm, applyCnps: e.target.checked })
                }
              />
              Appliquer la retenue CNPS salarié (si N° CNPS renseigné)
            </label>
            <p className="text-xs text-slate-500 bg-slate-50 p-2.5 rounded-lg">
              Les absences injustifiées pointées et les avances non déduites du mois seront calculées automatiquement.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowGen(false)}
                className="px-4 py-2 rounded-lg border"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-orange-600 text-white font-semibold"
              >
                Calculer &amp; Générer
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Avance */}
      {showAdv && (
        <div className="no-print fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateAdvance}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl text-sm"
          >
            <h3 className="font-bold text-lg">Accorder une Avance sur Salaire</h3>
            <div>
              <label className="block font-medium mb-1">Employé *</label>
              <select
                required
                value={advForm.employeeId}
                onChange={(e) =>
                  setAdvForm({ ...advForm, employeeId: e.target.value })
                }
                className="w-full px-3 py-2 border rounded-lg bg-white"
              >
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.lastName} {e.firstName} ({e.position})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Montant (FCFA) *</label>
              <input
                type="number"
                required
                min={500}
                value={advForm.amount}
                onChange={(e) =>
                  setAdvForm({ ...advForm, amount: e.target.value })
                }
                className="w-full px-3 py-2 border rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Mode de versement</label>
              <select
                value={advForm.paymentMethod}
                onChange={(e) =>
                  setAdvForm({
                    ...advForm,
                    paymentMethod: e.target.value as PaymentMethod,
                  })
                }
                className="w-full px-3 py-2 border rounded-lg bg-white"
              >
                <option value="ESPECES">Espèces</option>
                <option value="WAVE">Wave</option>
                <option value="ORANGE_MONEY">Orange Money</option>
                <option value="MTN_MOMO">MTN MoMo</option>
                <option value="MOOV_MONEY">Moov Money</option>
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Motif</label>
              <input
                value={advForm.reason}
                onChange={(e) =>
                  setAdvForm({ ...advForm, reason: e.target.value })
                }
                className="w-full px-3 py-2 border rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAdv(false)}
                className="px-4 py-2 rounded-lg border"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-orange-600 text-white font-semibold"
              >
                Enregistrer l&apos;avance
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Paiement Bulletin */}
      {payingPayslip && (
        <div className="no-print fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handlePayPayslip}
            className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-xl text-sm"
          >
            <h3 className="font-bold text-lg">Régler le Salaire</h3>
            <div>
              Employé :{" "}
              <strong>
                {payingPayslip.employee.lastName}{" "}
                {payingPayslip.employee.firstName}
              </strong>
            </div>
            <div className="text-lg font-extrabold text-orange-600">
              Net à payer : {formatFCFA(payingPayslip.netPayable)}
            </div>
            <div>
              <label className="block font-medium mb-1">Mode de paiement</label>
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                className="w-full px-3 py-2 border rounded-lg bg-white"
              >
                <option value="ESPECES">Espèces (FCFA)</option>
                <option value="WAVE">Wave</option>
                <option value="ORANGE_MONEY">Orange Money</option>
                <option value="MTN_MOMO">MTN MoMo</option>
                <option value="MOOV_MONEY">Moov Money</option>
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPayingPayslip(null)}
                className="px-4 py-2 rounded-lg border"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-semibold inline-flex items-center gap-1"
              >
                <CheckCircle2 className="w-4 h-4" /> Confirmer paiement
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Impression Bulletin A4 */}
      {printPayslip && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-3xl w-full overflow-hidden shadow-2xl">
            <div className="no-print flex items-center justify-between px-5 py-3.5 bg-slate-50 border-b">
              <h3 className="font-bold text-slate-900">
                Bulletin de Paie — {printPayslip.reference}
              </h3>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="px-4 py-1.5 rounded-lg bg-orange-600 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4" /> Imprimer (Format A4)
                </button>
                <button
                  onClick={() => setPrintPayslip(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-200"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 bg-slate-100 flex justify-center max-h-[80vh] overflow-y-auto">
              <div className="print-a4 bg-white w-full p-8 border border-slate-300 text-slate-900 text-xs space-y-6">
                <div className="flex justify-between items-start border-b-2 border-slate-900 pb-4">
                  <div>
                    <div className="text-lg font-extrabold uppercase">
                      {depotInfo.depotName}
                    </div>
                    <div>{depotInfo.address}</div>
                    <div>Tél : {depotInfo.phone}</div>
                    {depotInfo.rccm && <div>RCCM : {depotInfo.rccm}</div>}
                  </div>
                  <div className="text-right">
                    <div className="text-base font-extrabold uppercase text-orange-700">
                      BULLETIN DE PAIE
                    </div>
                    <div className="font-bold mt-1">
                      Période : {MONTHS_FR[printPayslip.month - 1]}{" "}
                      {printPayslip.year}
                    </div>
                    <div>Réf : {printPayslip.reference}</div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-lg border border-slate-200">
                  <div className="space-y-1">
                    <div>
                      <strong>Salarié :</strong>{" "}
                      {printPayslip.employee.lastName}{" "}
                      {printPayslip.employee.firstName}
                    </div>
                    <div>
                      <strong>Matricule :</strong>{" "}
                      {printPayslip.employee.matricule}
                    </div>
                    <div>
                      <strong>Poste :</strong> {printPayslip.employee.position}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div>
                      <strong>Embauche :</strong>{" "}
                      {formatDateFR(printPayslip.employee.hireDate)}
                    </div>
                    <div>
                      <strong>N° CNPS :</strong>{" "}
                      {printPayslip.employee.cnpsNumber || "Non affilié"}
                    </div>
                    <div>
                      <strong>Jours travaillés :</strong>{" "}
                      {printPayslip.workedDays} j (Absences inj. :{" "}
                      {printPayslip.unjustifiedAbsences})
                    </div>
                  </div>
                </div>

                <table className="w-full border-collapse border border-slate-300">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="border border-slate-300 px-3 py-2 text-left">
                        Rubrique
                      </th>
                      <th className="border border-slate-300 px-3 py-2 text-right">
                        Gains (+)
                      </th>
                      <th className="border border-slate-300 px-3 py-2 text-right">
                        Retenues (-)
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="border border-slate-300 px-3 py-2">
                        Salaire de base
                      </td>
                      <td className="border border-slate-300 px-3 py-2 text-right">
                        {formatFCFA(printPayslip.baseSalary)}
                      </td>
                      <td className="border border-slate-300 px-3 py-2 text-right" />
                    </tr>
                    {printPayslip.transportAllowance > 0 && (
                      <tr>
                        <td className="border border-slate-300 px-3 py-2">
                          Prime de transport
                        </td>
                        <td className="border border-slate-300 px-3 py-2 text-right">
                          {formatFCFA(printPayslip.transportAllowance)}
                        </td>
                        <td className="border border-slate-300 px-3 py-2 text-right" />
                      </tr>
                    )}
                    {printPayslip.housingAllowance > 0 && (
                      <tr>
                        <td className="border border-slate-300 px-3 py-2">
                          Prime de logement
                        </td>
                        <td className="border border-slate-300 px-3 py-2 text-right">
                          {formatFCFA(printPayslip.housingAllowance)}
                        </td>
                        <td className="border border-slate-300 px-3 py-2 text-right" />
                      </tr>
                    )}
                    {printPayslip.mealAllowance > 0 && (
                      <tr>
                        <td className="border border-slate-300 px-3 py-2">
                          Prime de panier
                        </td>
                        <td className="border border-slate-300 px-3 py-2 text-right">
                          {formatFCFA(printPayslip.mealAllowance)}
                        </td>
                        <td className="border border-slate-300 px-3 py-2 text-right" />
                      </tr>
                    )}
                    {printPayslip.overtimeAmount > 0 && (
                      <tr>
                        <td className="border border-slate-300 px-3 py-2">
                          Heures supplémentaires
                        </td>
                        <td className="border border-slate-300 px-3 py-2 text-right">
                          {formatFCFA(printPayslip.overtimeAmount)}
                        </td>
                        <td className="border border-slate-300 px-3 py-2 text-right" />
                      </tr>
                    )}
                    {printPayslip.performanceBonus > 0 && (
                      <tr>
                        <td className="border border-slate-300 px-3 py-2">
                          Prime de rendement
                        </td>
                        <td className="border border-slate-300 px-3 py-2 text-right">
                          {formatFCFA(printPayslip.performanceBonus)}
                        </td>
                        <td className="border border-slate-300 px-3 py-2 text-right" />
                      </tr>
                    )}
                    {printPayslip.absenceDeduction > 0 && (
                      <tr>
                        <td className="border border-slate-300 px-3 py-2">
                          Retenue absences non justifiées
                        </td>
                        <td className="border border-slate-300 px-3 py-2 text-right" />
                        <td className="border border-slate-300 px-3 py-2 text-right text-red-700">
                          {formatFCFA(printPayslip.absenceDeduction)}
                        </td>
                      </tr>
                    )}
                    {printPayslip.advanceDeduction > 0 && (
                      <tr>
                        <td className="border border-slate-300 px-3 py-2">
                          Déduction avances sur salaire
                        </td>
                        <td className="border border-slate-300 px-3 py-2 text-right" />
                        <td className="border border-slate-300 px-3 py-2 text-right text-red-700">
                          {formatFCFA(printPayslip.advanceDeduction)}
                        </td>
                      </tr>
                    )}
                    {printPayslip.cnpsEmployeeDeduction > 0 && (
                      <tr>
                        <td className="border border-slate-300 px-3 py-2">
                          Cotisation CNPS (part salariale)
                        </td>
                        <td className="border border-slate-300 px-3 py-2 text-right" />
                        <td className="border border-slate-300 px-3 py-2 text-right text-red-700">
                          {formatFCFA(printPayslip.cnpsEmployeeDeduction)}
                        </td>
                      </tr>
                    )}
                    {printPayslip.taxDeduction > 0 && (
                      <tr>
                        <td className="border border-slate-300 px-3 py-2">
                          Impôts sur salaire (ITS / IGR)
                        </td>
                        <td className="border border-slate-300 px-3 py-2 text-right" />
                        <td className="border border-slate-300 px-3 py-2 text-right text-red-700">
                          {formatFCFA(printPayslip.taxDeduction)}
                        </td>
                      </tr>
                    )}
                    {printPayslip.otherDeduction > 0 && (
                      <tr>
                        <td className="border border-slate-300 px-3 py-2">
                          Autres retenues
                        </td>
                        <td className="border border-slate-300 px-3 py-2 text-right" />
                        <td className="border border-slate-300 px-3 py-2 text-right text-red-700">
                          {formatFCFA(printPayslip.otherDeduction)}
                        </td>
                      </tr>
                    )}
                    <tr className="bg-slate-50 font-bold">
                      <td className="border border-slate-300 px-3 py-2">
                        TOTAUX
                      </td>
                      <td className="border border-slate-300 px-3 py-2 text-right">
                        {formatFCFA(printPayslip.grossSalary)}
                      </td>
                      <td className="border border-slate-300 px-3 py-2 text-right text-red-700">
                        {formatFCFA(
                          printPayslip.grossSalary - printPayslip.netPayable
                        )}
                      </td>
                    </tr>
                  </tbody>
                </table>

                <div className="flex justify-between items-center bg-slate-900 text-white p-4 rounded-lg">
                  <span className="text-sm font-bold uppercase">
                    NET À PAYER (FCFA)
                  </span>
                  <span className="text-xl font-extrabold">
                    {formatFCFA(printPayslip.netPayable)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-8 pt-6 text-center text-[11px] text-slate-600">
                  <div>
                    <div className="font-semibold mb-10">
                      Signature Employeur / Gérant
                    </div>
                    <div className="border-t border-slate-300 pt-1">
                      Cachet &amp; Signature
                    </div>
                  </div>
                  <div>
                    <div className="font-semibold mb-10">
                      Signature Salarié (Pour acquit)
                    </div>
                    <div className="border-t border-slate-300 pt-1">
                      Lu et approuvé
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
