"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Plus, FileWarning, Edit3 } from "lucide-react";
import type { ContractStatus, ContractType, EmployeeStatus } from "@prisma/client";
import {
  ABIDJAN_COMMUNES,
  ATTENDANCE_STATUS_LABELS,
  CONTRACT_STATUS_LABELS,
  CONTRACT_TYPE_LABELS,
  EMPLOYEE_STATUS_LABELS,
  MONTHS_FR,
  formatDateFR,
  formatFCFA,
  toDateKey,
} from "@/lib/format";

interface EmployeeDetail {
  id: string;
  matricule: string;
  firstName: string;
  lastName: string;
  phone: string;
  address?: string | null;
  commune?: string | null;
  position: string;
  hireDate: string;
  idDocumentNumber?: string | null;
  cnpsNumber?: string | null;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  annualLeaveBalance: number;
  status: EmployeeStatus;
  userId?: string | null;
  user?: { id: string; username: string; fullName: string } | null;
  contracts: Array<{
    id: string;
    contractType: ContractType;
    startDate: string;
    endDate?: string | null;
    baseSalary: number;
    transportAllowance: number;
    housingAllowance: number;
    mealAllowance: number;
    status: ContractStatus;
    notes?: string | null;
  }>;
  attendances: Array<{
    id: string;
    dateKey: string;
    status: keyof typeof ATTENDANCE_STATUS_LABELS;
    checkInTime?: string | null;
    checkOutTime?: string | null;
  }>;
  payslips: Array<{
    id: string;
    reference: string;
    month: number;
    year: number;
    netPayable: number;
    status: string;
  }>;
}

export function EmployeeDetailClient({ employeeId }: { employeeId: string }) {
  const [emp, setEmp] = useState<EmployeeDetail | null>(null);
  const [unlinkedUsers, setUnlinkedUsers] = useState<
    Array<{ id: string; username: string; fullName: string }>
  >([]);
  const [loading, setLoading] = useState(true);

  const [showNewContract, setShowNewContract] = useState(false);
  const [cForm, setCForm] = useState({
    contractType: "CDI" as ContractType,
    startDate: toDateKey(new Date()),
    endDate: "",
    baseSalary: "150000",
    transportAllowance: "25000",
    housingAllowance: "0",
    mealAllowance: "0",
    notes: "",
  });

  const [showEdit, setShowEdit] = useState(false);
  const [editForm, setEditForm] = useState({
    firstName: "",
    lastName: "",
    phone: "",
    commune: "",
    address: "",
    position: "",
    idDocumentNumber: "",
    cnpsNumber: "",
    emergencyContactName: "",
    emergencyContactPhone: "",
    annualLeaveBalance: "30",
    status: "ACTIF" as EmployeeStatus,
    userId: "",
  });

  async function load() {
    setLoading(true);
    try {
      const res = await fetch(`/api/hr/employees/${employeeId}`);
      if (res.ok) {
        const d = await res.json();
        setEmp(d.employee);
        setUnlinkedUsers(d.unlinkedUsers || []);
        setEditForm({
          firstName: d.employee.firstName,
          lastName: d.employee.lastName,
          phone: d.employee.phone,
          commune: d.employee.commune || ABIDJAN_COMMUNES[0],
          address: d.employee.address || "",
          position: d.employee.position,
          idDocumentNumber: d.employee.idDocumentNumber || "",
          cnpsNumber: d.employee.cnpsNumber || "",
          emergencyContactName: d.employee.emergencyContactName || "",
          emergencyContactPhone: d.employee.emergencyContactPhone || "",
          annualLeaveBalance: String(d.employee.annualLeaveBalance),
          status: d.employee.status,
          userId: d.employee.userId || "",
        });
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [employeeId]);

  async function handleCreateContract(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/hr/contracts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        employeeId,
        contractType: cForm.contractType,
        startDate: cForm.startDate,
        endDate: cForm.endDate || null,
        baseSalary: Number(cForm.baseSalary),
        transportAllowance: Number(cForm.transportAllowance || 0),
        housingAllowance: Number(cForm.housingAllowance || 0),
        mealAllowance: Number(cForm.mealAllowance || 0),
        notes: cForm.notes || null,
      }),
    });
    if (!res.ok) {
      const d = await res.json();
      alert(d.error || "Erreur contrat.");
      return;
    }
    setShowNewContract(false);
    await load();
  }

  async function handleUpdateEmployee(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch(`/api/hr/employees/${employeeId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...editForm,
        annualLeaveBalance: Number(editForm.annualLeaveBalance),
        userId: editForm.userId || null,
      }),
    });
    if (!res.ok) {
      alert("Erreur mise à jour.");
      return;
    }
    setShowEdit(false);
    await load();
  }

  if (loading || !emp) {
    return <div className="py-12 text-center text-slate-400">Chargement...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <Link
            href="/rh"
            className="text-xs font-semibold text-slate-500 hover:text-orange-600 inline-flex items-center gap-1 mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Retour aux employés
          </Link>
          <h1 className="text-2xl font-bold text-slate-900">
            {emp.lastName} {emp.firstName}{" "}
            <span className="text-sm font-normal text-slate-400">
              ({emp.matricule})
            </span>
          </h1>
          <p className="text-sm text-slate-600">
            {emp.position} • Embauché le {formatDateFR(emp.hireDate)} •{" "}
            <span className="font-semibold">
              {EMPLOYEE_STATUS_LABELS[emp.status]}
            </span>
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => setShowEdit(true)}
            className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold inline-flex items-center gap-1.5"
          >
            <Edit3 className="w-4 h-4" /> Modifier fiche
          </button>
          <button
            onClick={() => setShowNewContract(true)}
            className="px-4 py-2 rounded-xl bg-orange-600 text-white text-sm font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Nouveau Contrat
          </button>
        </div>
      </div>

      {/* Infos administratives */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
        <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-1.5">
          <div className="text-xs font-bold uppercase text-slate-400">
            Coordonnées
          </div>
          <div>
            <strong>Tél :</strong> {emp.phone}
          </div>
          <div>
            <strong>Commune :</strong> {emp.commune || "—"}
          </div>
          <div>
            <strong>Adresse :</strong> {emp.address || "—"}
          </div>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-1.5">
          <div className="text-xs font-bold uppercase text-slate-400">
            Pièces &amp; CNPS
          </div>
          <div>
            <strong>CNI / Attestation :</strong> {emp.idDocumentNumber || "—"}
          </div>
          <div>
            <strong>N° CNPS :</strong> {emp.cnpsNumber || "Non affilié"}
          </div>
          <div>
            <strong>Compte App :</strong>{" "}
            {emp.user ? `${emp.user.username}` : "Non lié"}
          </div>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-1.5">
          <div className="text-xs font-bold uppercase text-slate-400">
            Urgence &amp; Congés
          </div>
          <div>
            <strong>Contact urgence :</strong>{" "}
            {emp.emergencyContactName || "—"}
          </div>
          <div>
            <strong>Tél urgence :</strong> {emp.emergencyContactPhone || "—"}
          </div>
          <div>
            <strong>Solde congés :</strong>{" "}
            <span className="font-bold text-emerald-700">
              {emp.annualLeaveBalance} jours
            </span>
          </div>
        </div>
      </div>

      {/* Contrats */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 font-bold text-slate-900">
          Contrats de travail ({emp.contracts.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-2.5 text-left">Type</th>
                <th className="px-4 py-2.5 text-left">Début / Fin</th>
                <th className="px-4 py-2.5 text-right">Salaire Base</th>
                <th className="px-4 py-2.5 text-right">Primes Fixes</th>
                <th className="px-4 py-2.5 text-center">Statut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {emp.contracts.map((c) => {
                const expiring =
                  c.status === "EN_COURS" &&
                  c.endDate &&
                  (new Date(c.endDate).getTime() - Date.now()) / 86400000 <= 30;
                return (
                  <tr key={c.id}>
                    <td className="px-4 py-3 font-bold">
                      {CONTRACT_TYPE_LABELS[c.contractType]}
                    </td>
                    <td className="px-4 py-3">
                      <div>Du {formatDateFR(c.startDate)}</div>
                      {c.endDate && (
                        <div
                          className={`flex items-center gap-1 ${
                            expiring ? "text-red-600 font-bold" : "text-slate-500"
                          }`}
                        >
                          {expiring && <FileWarning className="w-3.5 h-3.5" />}
                          Au {formatDateFR(c.endDate)}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-bold">
                      {formatFCFA(c.baseSalary)}
                      {c.contractType === "JOURNALIER" ? "/jour" : ""}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-600">
                      Tr: {formatFCFA(c.transportAllowance)} • Log:{" "}
                      {formatFCFA(c.housingAllowance)} • Pan:{" "}
                      {formatFCFA(c.mealAllowance)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-full font-semibold ${
                          c.status === "EN_COURS"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {CONTRACT_STATUS_LABELS[c.status]}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Derniers pointages & bulletins */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 font-bold text-slate-900">
            Pointages récents
          </div>
          <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto text-xs">
            {emp.attendances.map((a) => (
              <div
                key={a.id}
                className="px-4 py-2.5 flex items-center justify-between"
              >
                <span className="font-medium">{a.dateKey}</span>
                <span>{ATTENDANCE_STATUS_LABELS[a.status]}</span>
                <span className="text-slate-400">
                  {a.checkInTime || "—"} / {a.checkOutTime || "—"}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 font-bold text-slate-900">
            Bulletins de paie
          </div>
          <div className="divide-y divide-slate-100 text-xs">
            {emp.payslips.length === 0 ? (
              <div className="p-6 text-center text-slate-400">
                Aucun bulletin généré.
              </div>
            ) : (
              emp.payslips.map((p) => (
                <div
                  key={p.id}
                  className="px-4 py-3 flex items-center justify-between"
                >
                  <div>
                    <div className="font-bold">
                      {MONTHS_FR[p.month - 1]} {p.year}
                    </div>
                    <div className="text-slate-400">{p.reference}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-slate-900">
                      {formatFCFA(p.netPayable)}
                    </div>
                    <div className="text-emerald-700 font-medium">
                      {p.status}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Modal Nouveau Contrat */}
      {showNewContract && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateContract}
            className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl text-sm"
          >
            <h3 className="font-bold text-lg">Nouveau Contrat de Travail</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium mb-1">Type *</label>
                <select
                  value={cForm.contractType}
                  onChange={(e) =>
                    setCForm({
                      ...cForm,
                      contractType: e.target.value as ContractType,
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  {Object.entries(CONTRACT_TYPE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">
                  Salaire base / Taux jour (FCFA) *
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  value={cForm.baseSalary}
                  onChange={(e) =>
                    setCForm({ ...cForm, baseSalary: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Date début *</label>
                <input
                  type="date"
                  required
                  value={cForm.startDate}
                  onChange={(e) =>
                    setCForm({ ...cForm, startDate: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">
                  Date fin (CDD / Stage)
                </label>
                <input
                  type="date"
                  value={cForm.endDate}
                  onChange={(e) =>
                    setCForm({ ...cForm, endDate: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Prime Transport</label>
                <input
                  type="number"
                  min={0}
                  value={cForm.transportAllowance}
                  onChange={(e) =>
                    setCForm({ ...cForm, transportAllowance: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Prime Logement</label>
                <input
                  type="number"
                  min={0}
                  value={cForm.housingAllowance}
                  onChange={(e) =>
                    setCForm({ ...cForm, housingAllowance: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Prime Panier</label>
                <input
                  type="number"
                  min={0}
                  value={cForm.mealAllowance}
                  onChange={(e) =>
                    setCForm({ ...cForm, mealAllowance: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewContract(false)}
                className="px-4 py-2 rounded-lg border"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-orange-600 text-white font-semibold"
              >
                Enregistrer Contrat
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Edition Employé */}
      {showEdit && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleUpdateEmployee}
            className="bg-white rounded-2xl max-w-xl w-full p-6 space-y-4 shadow-xl text-sm"
          >
            <h3 className="font-bold text-lg">Modifier Fiche Employé</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium mb-1">Nom</label>
                <input
                  required
                  value={editForm.lastName}
                  onChange={(e) =>
                    setEditForm({ ...editForm, lastName: e.target.value })
                  }
                  className="w-full px-3 py-2 border rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Prénoms</label>
                <input
                  required
                  value={editForm.firstName}
                  onChange={(e) =>
                    setEditForm({ ...editForm, firstName: e.target.value })
                  }
                  className="w-full px-3 py-2 border rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Téléphone</label>
                <input
                  required
                  value={editForm.phone}
                  onChange={(e) =>
                    setEditForm({ ...editForm, phone: e.target.value })
                  }
                  className="w-full px-3 py-2 border rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Poste</label>
                <input
                  required
                  value={editForm.position}
                  onChange={(e) =>
                    setEditForm({ ...editForm, position: e.target.value })
                  }
                  className="w-full px-3 py-2 border rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Statut</label>
                <select
                  value={editForm.status}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      status: e.target.value as EmployeeStatus,
                    })
                  }
                  className="w-full px-3 py-2 border rounded-lg bg-white"
                >
                  {Object.entries(EMPLOYEE_STATUS_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">N° CNPS</label>
                <input
                  value={editForm.cnpsNumber}
                  onChange={(e) =>
                    setEditForm({ ...editForm, cnpsNumber: e.target.value })
                  }
                  className="w-full px-3 py-2 border rounded-lg"
                />
              </div>
              <div className="col-span-2">
                <label className="block font-medium mb-1">Compte utilisateur lié</label>
                <select
                  value={editForm.userId}
                  onChange={(e) =>
                    setEditForm({ ...editForm, userId: e.target.value })
                  }
                  className="w-full px-3 py-2 border rounded-lg bg-white"
                >
                  <option value="">-- Aucun --</option>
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
                onClick={() => setShowEdit(false)}
                className="px-4 py-2 rounded-lg border"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-orange-600 text-white font-semibold"
              >
                Enregistrer
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
