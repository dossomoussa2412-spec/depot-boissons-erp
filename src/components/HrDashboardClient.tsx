"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  CalendarCheck,
  FileWarning,
  Plus,
  Check,
  X,
  ArrowRight,
  Clock,
} from "lucide-react";
import type {
  AttendanceStatus,
  ContractType,
  EmployeeStatus,
  LeaveCategory,
  LeaveStatus,
} from "@prisma/client";
import {
  ABIDJAN_COMMUNES,
  ATTENDANCE_STATUS_LABELS,
  CONTRACT_TYPE_LABELS,
  EMPLOYEE_STATUS_LABELS,
  LEAVE_CATEGORY_LABELS,
  LEAVE_STATUS_LABELS,
  formatDateFR,
  formatFCFA,
  toDateKey,
} from "@/lib/format";

interface EmployeeRow {
  id: string;
  matricule: string;
  firstName: string;
  lastName: string;
  phone: string;
  commune?: string | null;
  position: string;
  hireDate: string;
  annualLeaveBalance: number;
  status: EmployeeStatus;
  user?: { id: string; username: string } | null;
  contracts: Array<{
    id: string;
    contractType: ContractType;
    startDate: string;
    endDate?: string | null;
    baseSalary: number;
    status: string;
  }>;
}

interface LeaveRow {
  id: string;
  category: LeaveCategory;
  startDate: string;
  endDate: string;
  daysCount: number;
  hoursCount?: number | null;
  reason: string;
  status: LeaveStatus;
  employee: {
    id: string;
    matricule: string;
    firstName: string;
    lastName: string;
    position: string;
    annualLeaveBalance: number;
  };
}

interface AttendanceEntryForm {
  employeeId: string;
  status: AttendanceStatus;
  checkInTime: string;
  checkOutTime: string;
  notes: string;
}

export function HrDashboardClient() {
  const [tab, setTab] = useState<"employees" | "attendance" | "leaves">(
    "employees"
  );
  const [employees, setEmployees] = useState<EmployeeRow[]>([]);
  const [unlinkedUsers, setUnlinkedUsers] = useState<
    Array<{ id: string; username: string; fullName: string }>
  >([]);
  const [leaves, setLeaves] = useState<LeaveRow[]>([]);

  // Pointage
  const [attDate, setAttDate] = useState(toDateKey(new Date()));
  const [attEmployees, setAttEmployees] = useState<
    Array<{ id: string; matricule: string; firstName: string; lastName: string; position: string }>
  >([]);
  const [attForms, setAttForms] = useState<Record<string, AttendanceEntryForm>>({});
  const [monthlySummary, setMonthlySummary] = useState<
    Record<
      string,
      {
        present: number;
        late: number;
        unjustified: number;
        justified: number;
        leave: number;
      }
    >
  >({});
  const [savingAtt, setSavingAtt] = useState(false);

  // Modal employé
  const [showNewEmp, setShowNewEmp] = useState(false);
  const [empForm, setEmpForm] = useState({
    firstName: "",
    lastName: "",
    phone: "",
    commune: ABIDJAN_COMMUNES[0] as string,
    address: "",
    position: "Livreur",
    hireDate: toDateKey(new Date()),
    idDocumentNumber: "",
    cnpsNumber: "",
    emergencyContactName: "",
    emergencyContactPhone: "",
    userId: "",
  });

  // Modal demande congé / permission
  const [showNewLeave, setShowNewLeave] = useState(false);
  const [leaveForm, setLeaveForm] = useState({
    employeeId: "",
    category: "PERMISSION_ABSENCE" as LeaveCategory,
    startDate: toDateKey(new Date()),
    endDate: toDateKey(new Date()),
    hoursCount: "",
    reason: "",
  });

  async function loadEmployeesAndLeaves() {
    const [eRes, lRes] = await Promise.all([
      fetch("/api/hr/employees"),
      fetch("/api/hr/leaves"),
    ]);
    if (eRes.ok) {
      const d = await eRes.json();
      setEmployees(d.employees || []);
      setUnlinkedUsers(d.unlinkedUsers || []);
      if (d.employees?.length && !leaveForm.employeeId) {
        setLeaveForm((f) => ({ ...f, employeeId: d.employees[0].id }));
      }
    }
    if (lRes.ok) {
      const d = await lRes.json();
      setLeaves(d.leaves || []);
    }
  }

  async function loadAttendance(date = attDate) {
    const res = await fetch(`/api/hr/attendance?date=${date}`);
    if (res.ok) {
      const d = await res.json();
      setAttEmployees(d.employees || []);
      setMonthlySummary(d.monthlySummary || {});
      const recordMap = new Map<
        string,
        {
          status: AttendanceStatus;
          checkInTime?: string | null;
          checkOutTime?: string | null;
          notes?: string | null;
        }
      >(
        (d.dailyRecords || []).map(
          (r: {
            employeeId: string;
            status: AttendanceStatus;
            checkInTime?: string | null;
            checkOutTime?: string | null;
            notes?: string | null;
          }) => [r.employeeId, r]
        )
      );

      const forms: Record<string, AttendanceEntryForm> = {};
      for (const emp of d.employees || []) {
        const rec = recordMap.get(emp.id);
        forms[emp.id] = {
          employeeId: emp.id,
          status: rec?.status || "PRESENT",
          checkInTime: rec?.checkInTime || "08:00",
          checkOutTime: rec?.checkOutTime || "",
          notes: rec?.notes || "",
        };
      }
      setAttForms(forms);
    }
  }

  useEffect(() => {
    loadEmployeesAndLeaves();
  }, []);

  useEffect(() => {
    loadAttendance(attDate);
  }, [attDate]);

  async function handleCreateEmployee(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/hr/employees", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...empForm,
        userId: empForm.userId || null,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      alert(d.error || "Erreur création employé.");
      return;
    }
    setShowNewEmp(false);
    await loadEmployeesAndLeaves();
    await loadAttendance(attDate);
  }

  async function handleSaveAttendance() {
    setSavingAtt(true);
    try {
      const entries = Object.values(attForms);
      const res = await fetch("/api/hr/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dateKey: attDate, entries }),
      });
      if (!res.ok) {
        alert("Erreur lors de l'enregistrement du pointage.");
        return;
      }
      await loadAttendance(attDate);
      alert(`Pointage du ${attDate} enregistré !`);
    } finally {
      setSavingAtt(false);
    }
  }

  async function handleCreateLeave(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/hr/leaves", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...leaveForm,
        hoursCount: leaveForm.hoursCount ? Number(leaveForm.hoursCount) : null,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      alert(d.error || "Erreur création demande.");
      return;
    }
    setShowNewLeave(false);
    setLeaveForm((f) => ({ ...f, reason: "", hoursCount: "" }));
    await loadEmployeesAndLeaves();
  }

  async function handleLeaveDecision(id: string, status: "APPROUVE" | "REFUSE") {
    const res = await fetch(`/api/hr/leaves/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) {
      const d = await res.json();
      alert(d.error || "Erreur lors de la décision.");
      return;
    }
    await loadEmployeesAndLeaves();
    await loadAttendance(attDate);
  }

  function isContractExpiringSoon(endDate?: string | null): boolean {
    if (!endDate) return false;
    const diffDays =
      (new Date(endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24);
    return diffDays >= 0 && diffDays <= 30;
  }

  const pendingLeavesCount = leaves.filter((l) => l.status === "EN_ATTENTE").length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Ressources Humaines &amp; Pointage
          </h1>
          <p className="text-sm text-slate-500">
            Dossiers employés, contrats CDI/CDD, présences journalières et congés/permissions
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowNewEmp(true)}
            className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-sm font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Nouvel Employé
          </button>
        </div>
      </div>

      {/* Onglets RH */}
      <div className="flex flex-wrap gap-2 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-sm w-fit">
        <button
          onClick={() => setTab("employees")}
          className={`px-3.5 py-2 rounded-xl text-sm font-medium flex items-center gap-1.5 ${
            tab === "employees"
              ? "bg-orange-600 text-white"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <Users className="w-4 h-4" /> Employés &amp; Contrats ({employees.length})
        </button>
        <button
          onClick={() => setTab("attendance")}
          className={`px-3.5 py-2 rounded-xl text-sm font-medium flex items-center gap-1.5 ${
            tab === "attendance"
              ? "bg-orange-600 text-white"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <CalendarCheck className="w-4 h-4" /> Pointage &amp; Synthèse
        </button>
        <button
          onClick={() => setTab("leaves")}
          className={`px-3.5 py-2 rounded-xl text-sm font-medium flex items-center gap-1.5 ${
            tab === "leaves"
              ? "bg-orange-600 text-white"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <Clock className="w-4 h-4" /> Congés &amp; Permissions
          {pendingLeavesCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full text-[11px] bg-amber-400 text-slate-900 font-bold">
              {pendingLeavesCount}
            </span>
          )}
        </button>
      </div>

      {tab === "employees" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 text-left">Employé</th>
                  <th className="px-4 py-3 text-left">Poste &amp; Contact</th>
                  <th className="px-4 py-3 text-left">Contrat actif</th>
                  <th className="px-4 py-3 text-right">Salaire base</th>
                  <th className="px-4 py-3 text-center">Solde Congés</th>
                  <th className="px-4 py-3 text-center">Statut</th>
                  <th className="px-4 py-3 text-right">Dossier</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {employees.map((emp) => {
                  const activeContract = emp.contracts.find(
                    (c) => c.status === "EN_COURS"
                  );
                  const expiringSoon = isContractExpiringSoon(
                    activeContract?.endDate
                  );
                  return (
                    <tr key={emp.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">
                          {emp.lastName} {emp.firstName}
                        </div>
                        <div className="text-xs text-slate-400">
                          {emp.matricule}
                          {emp.user ? ` • Compte: ${emp.user.username}` : ""}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div className="font-semibold text-slate-800">
                          {emp.position}
                        </div>
                        <div className="text-slate-500">{emp.phone}</div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {activeContract ? (
                          <div>
                            <span className="px-2 py-0.5 rounded bg-slate-100 font-semibold">
                              {CONTRACT_TYPE_LABELS[activeContract.contractType]}
                            </span>
                            {activeContract.endDate && (
                              <div
                                className={`mt-1 flex items-center gap-1 ${
                                  expiringSoon
                                    ? "text-red-600 font-bold"
                                    : "text-slate-500"
                                }`}
                              >
                                {expiringSoon && (
                                  <FileWarning className="w-3.5 h-3.5" />
                                )}
                                Fin : {formatDateFR(activeContract.endDate)}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-amber-600 font-medium">
                            Aucun contrat actif
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-900">
                        {activeContract
                          ? `${formatFCFA(activeContract.baseSalary)}${
                              activeContract.contractType === "JOURNALIER"
                                ? "/jour"
                                : ""
                            }`
                          : "—"}
                      </td>
                      <td className="px-4 py-3 text-center text-xs font-semibold">
                        {emp.annualLeaveBalance} j
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                            emp.status === "ACTIF"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-red-50 text-red-700"
                          }`}
                        >
                          {EMPLOYEE_STATUS_LABELS[emp.status]}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/rh/employes/${emp.id}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-orange-600 text-white text-xs font-semibold"
                        >
                          Ouvrir <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "attendance" && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="font-bold text-slate-900">
                  Pointage journalier du personnel
                </h2>
                <p className="text-xs text-slate-500">
                  La synthèse mensuelle alimente automatiquement le calcul de la paie.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={attDate}
                  onChange={(e) => setAttDate(e.target.value)}
                  className="px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
                <button
                  onClick={handleSaveAttendance}
                  disabled={savingAtt}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
                >
                  {savingAtt ? "Enregistrement..." : "Enregistrer le pointage"}
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase">
                  <tr>
                    <th className="px-3 py-2.5 text-left">Employé</th>
                    <th className="px-3 py-2.5 text-left">Statut</th>
                    <th className="px-3 py-2.5 text-left">Arrivée</th>
                    <th className="px-3 py-2.5 text-left">Départ</th>
                    <th className="px-3 py-2.5 text-left">Observation</th>
                    <th className="px-3 py-2.5 text-center">
                      Synthèse mois (P / R / AI)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {attEmployees.map((emp) => {
                    const f = attForms[emp.id];
                    const sum = monthlySummary[emp.id] || {
                      present: 0,
                      late: 0,
                      unjustified: 0,
                      justified: 0,
                      leave: 0,
                    };
                    if (!f) return null;
                    return (
                      <tr key={emp.id}>
                        <td className="px-3 py-2.5">
                          <div className="font-bold text-slate-900">
                            {emp.lastName} {emp.firstName}
                          </div>
                          <div className="text-slate-400">{emp.position}</div>
                        </td>
                        <td className="px-3 py-2.5">
                          <select
                            value={f.status}
                            onChange={(e) =>
                              setAttForms((prev) => ({
                                ...prev,
                                [emp.id]: {
                                  ...prev[emp.id],
                                  status: e.target.value as AttendanceStatus,
                                },
                              }))
                            }
                            className="px-2 py-1.5 border border-slate-300 rounded-lg bg-white"
                          >
                            {Object.entries(ATTENDANCE_STATUS_LABELS).map(
                              ([k, v]) => (
                                <option key={k} value={k}>
                                  {v}
                                </option>
                              )
                            )}
                          </select>
                        </td>
                        <td className="px-3 py-2.5">
                          <input
                            type="time"
                            value={f.checkInTime}
                            onChange={(e) =>
                              setAttForms((prev) => ({
                                ...prev,
                                [emp.id]: {
                                  ...prev[emp.id],
                                  checkInTime: e.target.value,
                                },
                              }))
                            }
                            className="px-2 py-1 border border-slate-300 rounded-lg"
                          />
                        </td>
                        <td className="px-3 py-2.5">
                          <input
                            type="time"
                            value={f.checkOutTime}
                            onChange={(e) =>
                              setAttForms((prev) => ({
                                ...prev,
                                [emp.id]: {
                                  ...prev[emp.id],
                                  checkOutTime: e.target.value,
                                },
                              }))
                            }
                            className="px-2 py-1 border border-slate-300 rounded-lg"
                          />
                        </td>
                        <td className="px-3 py-2.5">
                          <input
                            type="text"
                            value={f.notes}
                            onChange={(e) =>
                              setAttForms((prev) => ({
                                ...prev,
                                [emp.id]: {
                                  ...prev[emp.id],
                                  notes: e.target.value,
                                },
                              }))
                            }
                            placeholder="Note..."
                            className="w-full px-2 py-1 border border-slate-300 rounded-lg"
                          />
                        </td>
                        <td className="px-3 py-2.5 text-center font-semibold">
                          <span className="text-emerald-700">{sum.present}j</span> /{" "}
                          <span className="text-amber-600">{sum.late} ret</span> /{" "}
                          <span className="text-red-600">{sum.unjustified} abs</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === "leaves" && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              onClick={() => setShowNewLeave(true)}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-orange-600 text-white text-sm font-semibold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Enregistrer un Congé / Permission
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3 text-left">Employé</th>
                    <th className="px-4 py-3 text-left">Type &amp; Motif</th>
                    <th className="px-4 py-3 text-left">Période</th>
                    <th className="px-4 py-3 text-center">Durée</th>
                    <th className="px-4 py-3 text-center">Statut</th>
                    <th className="px-4 py-3 text-right">Décision</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {leaves.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-8 text-center text-slate-400"
                      >
                        Aucune demande enregistrée.
                      </td>
                    </tr>
                  ) : (
                    leaves.map((l) => (
                      <tr key={l.id}>
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-900">
                            {l.employee.lastName} {l.employee.firstName}
                          </div>
                          <div className="text-xs text-slate-400">
                            Solde congés : {l.employee.annualLeaveBalance} j
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <div className="font-semibold text-slate-800">
                            {LEAVE_CATEGORY_LABELS[l.category]}
                          </div>
                          <div className="text-slate-500">{l.reason}</div>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {formatDateFR(l.startDate)} → {formatDateFR(l.endDate)}
                        </td>
                        <td className="px-4 py-3 text-center text-xs font-bold">
                          {l.hoursCount
                            ? `${l.hoursCount} h`
                            : `${l.daysCount} jour(s)`}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                              l.status === "APPROUVE"
                                ? "bg-emerald-50 text-emerald-700"
                                : l.status === "REFUSE"
                                ? "bg-red-50 text-red-700"
                                : "bg-amber-50 text-amber-700"
                            }`}
                          >
                            {LEAVE_STATUS_LABELS[l.status]}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {l.status === "EN_ATTENTE" ? (
                            <div className="inline-flex gap-1.5">
                              <button
                                onClick={() =>
                                  handleLeaveDecision(l.id, "APPROUVE")
                                }
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-semibold inline-flex items-center gap-1"
                              >
                                <Check className="w-3.5 h-3.5" /> Approuver
                              </button>
                              <button
                                onClick={() => handleLeaveDecision(l.id, "REFUSE")}
                                className="px-2.5 py-1 rounded-lg bg-red-600 text-white text-xs font-semibold inline-flex items-center gap-1"
                              >
                                <X className="w-3.5 h-3.5" /> Refuser
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">Traité</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modal Nouvel Employé */}
      {showNewEmp && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleCreateEmployee}
            className="bg-white rounded-2xl max-w-xl w-full p-6 space-y-4 shadow-xl"
          >
            <h3 className="font-bold text-lg text-slate-900">
              Créer une fiche Employé
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <label className="block font-medium mb-1">Nom *</label>
                <input
                  required
                  value={empForm.lastName}
                  onChange={(e) =>
                    setEmpForm({ ...empForm, lastName: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Prénoms *</label>
                <input
                  required
                  value={empForm.firstName}
                  onChange={(e) =>
                    setEmpForm({ ...empForm, firstName: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Téléphone *</label>
                <input
                  required
                  value={empForm.phone}
                  onChange={(e) =>
                    setEmpForm({ ...empForm, phone: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Poste / Fonction *</label>
                <input
                  required
                  value={empForm.position}
                  onChange={(e) =>
                    setEmpForm({ ...empForm, position: e.target.value })
                  }
                  placeholder="Caissier, Magasinier, Livreur..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Date d&apos;embauche *</label>
                <input
                  type="date"
                  required
                  value={empForm.hireDate}
                  onChange={(e) =>
                    setEmpForm({ ...empForm, hireDate: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Commune</label>
                <select
                  value={empForm.commune}
                  onChange={(e) =>
                    setEmpForm({ ...empForm, commune: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  {ABIDJAN_COMMUNES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">N° CNI / Attestation</label>
                <input
                  value={empForm.idDocumentNumber}
                  onChange={(e) =>
                    setEmpForm({ ...empForm, idDocumentNumber: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">N° CNPS (optionnel)</label>
                <input
                  value={empForm.cnpsNumber}
                  onChange={(e) =>
                    setEmpForm({ ...empForm, cnpsNumber: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Contact d&apos;urgence</label>
                <input
                  value={empForm.emergencyContactName}
                  onChange={(e) =>
                    setEmpForm({
                      ...empForm,
                      emergencyContactName: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Tél. urgence</label>
                <input
                  value={empForm.emergencyContactPhone}
                  onChange={(e) =>
                    setEmpForm({
                      ...empForm,
                      emergencyContactPhone: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium mb-1">
                  Lier à un compte utilisateur (optionnel)
                </label>
                <select
                  value={empForm.userId}
                  onChange={(e) =>
                    setEmpForm({ ...empForm, userId: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="">-- Aucun compte associé --</option>
                  {unlinkedUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.fullName} ({u.username})
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewEmp(false)}
                className="px-4 py-2 rounded-lg border text-sm"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-orange-600 text-white text-sm font-semibold"
              >
                Créer la fiche
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Demande Congé / Permission */}
      {showNewLeave && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateLeave}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl text-sm"
          >
            <h3 className="font-bold text-lg text-slate-900">
              Demande de Congé ou Permission
            </h3>
            <div>
              <label className="block font-medium mb-1">Employé *</label>
              <select
                required
                value={leaveForm.employeeId}
                onChange={(e) =>
                  setLeaveForm({ ...leaveForm, employeeId: e.target.value })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
              >
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.lastName} {e.firstName} ({e.position})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Catégorie *</label>
              <select
                value={leaveForm.category}
                onChange={(e) =>
                  setLeaveForm({
                    ...leaveForm,
                    category: e.target.value as LeaveCategory,
                  })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
              >
                {Object.entries(LEAVE_CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium mb-1">Date début *</label>
                <input
                  type="date"
                  required
                  value={leaveForm.startDate}
                  onChange={(e) =>
                    setLeaveForm({ ...leaveForm, startDate: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Date fin *</label>
                <input
                  type="date"
                  required
                  value={leaveForm.endDate}
                  onChange={(e) =>
                    setLeaveForm({ ...leaveForm, endDate: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            {leaveForm.category === "PERMISSION_ABSENCE" && (
              <div>
                <label className="block font-medium mb-1">
                  Nombre d&apos;heures (optionnel si permission de quelques heures)
                </label>
                <input
                  type="number"
                  min={1}
                  max={24}
                  value={leaveForm.hoursCount}
                  onChange={(e) =>
                    setLeaveForm({ ...leaveForm, hoursCount: e.target.value })
                  }
                  placeholder="ex: 4"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            )}
            <div>
              <label className="block font-medium mb-1">Motif *</label>
              <textarea
                required
                rows={2}
                value={leaveForm.reason}
                onChange={(e) =>
                  setLeaveForm({ ...leaveForm, reason: e.target.value })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewLeave(false)}
                className="px-4 py-2 rounded-lg border"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-orange-600 text-white font-semibold"
              >
                Soumettre
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
