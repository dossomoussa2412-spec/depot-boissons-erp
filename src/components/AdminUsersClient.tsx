"use client";

import React, { useEffect, useState } from "react";
import {
  ShieldCheck,
  UserPlus,
  Edit3,
  Settings,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import type { UserRole } from "@prisma/client";
import {
  PERMISSION_DEFINITIONS,
  ROLE_LABELS,
  getDefaultPermissionsForRole,
  type PermissionKey,
  type UserPermissions,
} from "@/lib/permissions";

interface UserRow {
  id: string;
  username: string;
  email?: string | null;
  fullName: string;
  role: UserRole;
  isActive: boolean;
  permissions: UserPermissions;
  employee?: {
    id: string;
    matricule: string;
    firstName: string;
    lastName: string;
  } | null;
}

interface EmployeeSimple {
  id: string;
  matricule: string;
  firstName: string;
  lastName: string;
  position: string;
  userId?: string | null;
}

export function AdminUsersClient() {
  const [tab, setTab] = useState<"users" | "settings">("users");
  const [users, setUsers] = useState<UserRow[]>([]);
  const [employees, setEmployees] = useState<EmployeeSimple[]>([]);
  const [loading, setLoading] = useState(true);

  const [showModal, setShowModal] = useState(false);
  const [editingUser, setEditingUser] = useState<UserRow | null>(null);
  const [form, setForm] = useState({
    fullName: "",
    username: "",
    email: "",
    password: "",
    role: "CASHIER" as UserRole,
    isActive: true,
    employeeId: "",
  });
  const [permState, setPermState] = useState<UserPermissions>(
    getDefaultPermissionsForRole("CASHIER")
  );
  const [saving, setSaving] = useState(false);

  // Paramètres globaux
  const [settingsForm, setSettingsForm] = useState({
    depotName: "",
    address: "",
    phone: "",
    rccm: "",
    ccNumber: "",
    receiptFooter: "",
    cnpsEmployeeRate: "6.3",
    standardWorkingDays: "26",
  });

  async function load() {
    setLoading(true);
    try {
      const [uRes, sRes] = await Promise.all([
        fetch("/api/admin/users"),
        fetch("/api/admin/settings"),
      ]);
      if (uRes.ok) {
        const d = await uRes.json();
        setUsers(d.users || []);
        setEmployees(d.employees || []);
      }
      if (sRes.ok) {
        const d = await sRes.json();
        if (d.settings) {
          setSettingsForm({
            depotName: d.settings.depotName || "",
            address: d.settings.address || "",
            phone: d.settings.phone || "",
            rccm: d.settings.rccm || "",
            ccNumber: d.settings.ccNumber || "",
            receiptFooter: d.settings.receiptFooter || "",
            cnpsEmployeeRate: String(d.settings.cnpsEmployeeRate ?? 6.3),
            standardWorkingDays: String(d.settings.standardWorkingDays ?? 26),
          });
        }
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function openCreate() {
    setEditingUser(null);
    setForm({
      fullName: "",
      username: "",
      email: "",
      password: "",
      role: "CASHIER",
      isActive: true,
      employeeId: "",
    });
    setPermState(getDefaultPermissionsForRole("CASHIER"));
    setShowModal(true);
  }

  function openEdit(u: UserRow) {
    setEditingUser(u);
    setForm({
      fullName: u.fullName,
      username: u.username,
      email: u.email || "",
      password: "",
      role: u.role,
      isActive: u.isActive,
      employeeId: u.employee?.id || "",
    });
    setPermState({ ...u.permissions });
    setShowModal(true);
  }

  function handleRoleChange(role: UserRole) {
    setForm((f) => ({ ...f, role }));
    if (!editingUser) {
      setPermState(getDefaultPermissionsForRole(role));
    }
  }

  function togglePerm(key: PermissionKey) {
    setPermState((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  async function handleSaveUser(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        fullName: form.fullName,
        ...(editingUser ? {} : { username: form.username }),
        email: form.email || null,
        ...(form.password ? { password: form.password } : {}),
        role: form.role,
        isActive: form.isActive,
        employeeId: form.employeeId || null,
        permissions: permState,
      };

      const res = await fetch(
        editingUser ? `/api/admin/users/${editingUser.id}` : "/api/admin/users",
        {
          method: editingUser ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      const d = await res.json();
      if (!res.ok) {
        alert(d.error || "Erreur d'enregistrement.");
        return;
      }
      setShowModal(false);
      await load();
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        depotName: settingsForm.depotName,
        address: settingsForm.address,
        phone: settingsForm.phone,
        rccm: settingsForm.rccm || null,
        ccNumber: settingsForm.ccNumber || null,
        receiptFooter: settingsForm.receiptFooter,
        cnpsEmployeeRate: Number(settingsForm.cnpsEmployeeRate),
        standardWorkingDays: Number(settingsForm.standardWorkingDays),
      }),
    });
    if (!res.ok) {
      alert("Erreur lors de l'enregistrement des paramètres.");
      return;
    }
    alert("Paramètres globaux mis à jour !");
    await load();
  }

  const categories = [
    "Commercial",
    "Stock & Finance",
    "RH & Paie",
    "Administration",
  ] as const;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Administration &amp; Contrôle des Accès
          </h1>
          <p className="text-sm text-slate-500">
            Comptes utilisateurs, permissions granulaires par cases à cocher et paramètres du dépôt
          </p>
        </div>
        {tab === "users" && (
          <button
            onClick={openCreate}
            className="px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-sm font-semibold inline-flex items-center gap-1.5"
          >
            <UserPlus className="w-4 h-4" /> Ajouter un Utilisateur
          </button>
        )}
      </div>

      <div className="flex gap-2 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-sm w-fit">
        <button
          onClick={() => setTab("users")}
          className={`px-3.5 py-2 rounded-xl text-sm font-medium flex items-center gap-1.5 ${
            tab === "users"
              ? "bg-orange-600 text-white"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <ShieldCheck className="w-4 h-4" /> Utilisateurs &amp; Permissions ({users.length})
        </button>
        <button
          onClick={() => setTab("settings")}
          className={`px-3.5 py-2 rounded-xl text-sm font-medium flex items-center gap-1.5 ${
            tab === "settings"
              ? "bg-orange-600 text-white"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <Settings className="w-4 h-4" /> Paramètres Globaux
        </button>
      </div>

      {tab === "users" ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 text-left">Utilisateur</th>
                  <th className="px-4 py-3 text-left">Rôle</th>
                  <th className="px-4 py-3 text-left">Fiche Employé</th>
                  <th className="px-4 py-3 text-left">Accès autorisés</th>
                  <th className="px-4 py-3 text-center">Statut</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                      Chargement...
                    </td>
                  </tr>
                ) : (
                  users.map((u) => {
                    const activeCount = Object.values(u.permissions).filter(
                      Boolean
                    ).length;
                    return (
                      <tr key={u.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-900">
                            {u.fullName}
                          </div>
                          <div className="text-xs text-slate-400">
                            {u.username} {u.email ? `• ${u.email}` : ""}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold">
                          {ROLE_LABELS[u.role]}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {u.employee
                            ? `${u.employee.lastName} ${u.employee.firstName} (${u.employee.matricule})`
                            : "—"}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <span className="px-2 py-0.5 rounded bg-slate-100 font-semibold text-slate-700">
                            {activeCount} / 10 permissions
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          {u.isActive ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Actif
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-50 text-red-700">
                              <XCircle className="w-3.5 h-3.5" /> Désactivé
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            onClick={() => openEdit(u)}
                            className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-orange-600 text-white text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <Edit3 className="w-3.5 h-3.5" /> Modifier / Accès
                          </button>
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
        <form
          onSubmit={handleSaveSettings}
          className="max-w-2xl bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4 text-sm"
        >
          <h2 className="font-bold text-base text-slate-900">
            Paramètres du Dépôt &amp; Paie
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block font-medium mb-1">Nom du Dépôt *</label>
              <input
                required
                value={settingsForm.depotName}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, depotName: e.target.value })
                }
                className="w-full px-3 py-2 border rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Adresse *</label>
              <input
                required
                value={settingsForm.address}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, address: e.target.value })
                }
                className="w-full px-3 py-2 border rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Téléphone *</label>
              <input
                required
                value={settingsForm.phone}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, phone: e.target.value })
                }
                className="w-full px-3 py-2 border rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">N° RCCM</label>
              <input
                value={settingsForm.rccm}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, rccm: e.target.value })
                }
                className="w-full px-3 py-2 border rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">
                N° Compte Contribuable
              </label>
              <input
                value={settingsForm.ccNumber}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, ccNumber: e.target.value })
                }
                className="w-full px-3 py-2 border rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">
                Taux CNPS Salarié (%)
              </label>
              <input
                type="number"
                step="0.1"
                value={settingsForm.cnpsEmployeeRate}
                onChange={(e) =>
                  setSettingsForm({
                    ...settingsForm,
                    cnpsEmployeeRate: e.target.value,
                  })
                }
                className="w-full px-3 py-2 border rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">
                Jours ouvrables / mois
              </label>
              <input
                type="number"
                min={1}
                max={31}
                value={settingsForm.standardWorkingDays}
                onChange={(e) =>
                  setSettingsForm({
                    ...settingsForm,
                    standardWorkingDays: e.target.value,
                  })
                }
                className="w-full px-3 py-2 border rounded-lg"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-medium mb-1">
                Pied de page des tickets de caisse
              </label>
              <textarea
                rows={2}
                value={settingsForm.receiptFooter}
                onChange={(e) =>
                  setSettingsForm({
                    ...settingsForm,
                    receiptFooter: e.target.value,
                  })
                }
                className="w-full px-3 py-2 border rounded-lg"
              />
            </div>
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold"
          >
            Sauvegarder les paramètres
          </button>
        </form>
      )}

      {/* Modal Création / Édition Utilisateur & Permissions granulaires */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveUser}
            className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-5 shadow-xl my-8"
          >
            <h3 className="font-bold text-lg text-slate-900">
              {editingUser
                ? `Modifier : ${editingUser.fullName}`
                : "Ajouter un nouvel utilisateur"}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <label className="block font-medium mb-1">Nom complet *</label>
                <input
                  required
                  value={form.fullName}
                  onChange={(e) =>
                    setForm({ ...form, fullName: e.target.value })
                  }
                  className="w-full px-3 py-2 border rounded-lg"
                />
              </div>
              {!editingUser && (
                <div>
                  <label className="block font-medium mb-1">
                    Identifiant de connexion *
                  </label>
                  <input
                    required
                    value={form.username}
                    onChange={(e) =>
                      setForm({ ...form, username: e.target.value })
                    }
                    placeholder="ex: caisse2"
                    className="w-full px-3 py-2 border rounded-lg"
                  />
                </div>
              )}
              <div>
                <label className="block font-medium mb-1">Email (optionnel)</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">
                  {editingUser
                    ? "Nouveau mot de passe (laisser vide pour conserver)"
                    : "Mot de passe *"}
                </label>
                <input
                  type="password"
                  required={!editingUser}
                  minLength={6}
                  value={form.password}
                  onChange={(e) =>
                    setForm({ ...form, password: e.target.value })
                  }
                  placeholder="Min 6 caractères"
                  className="w-full px-3 py-2 border rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Rôle</label>
                <select
                  value={form.role}
                  onChange={(e) => handleRoleChange(e.target.value as UserRole)}
                  className="w-full px-3 py-2 border rounded-lg bg-white"
                >
                  {Object.entries(ROLE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">
                  Associer une fiche Employé (optionnel)
                </label>
                <select
                  value={form.employeeId}
                  onChange={(e) =>
                    setForm({ ...form, employeeId: e.target.value })
                  }
                  className="w-full px-3 py-2 border rounded-lg bg-white"
                >
                  <option value="">-- Aucune --</option>
                  {employees
                    .filter(
                      (e) =>
                        !e.userId ||
                        (editingUser && e.userId === editingUser.id)
                    )
                    .map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.lastName} {e.firstName} ({e.position})
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between bg-slate-50 p-3 rounded-xl border border-slate-200 text-sm">
              <label className="flex items-center gap-2 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) =>
                    setForm({ ...form, isActive: e.target.checked })
                  }
                  className="rounded text-orange-600"
                />
                Compte Actif (autorisé à se connecter)
              </label>

              <button
                type="button"
                onClick={() =>
                  setPermState(getDefaultPermissionsForRole(form.role))
                }
                className="text-xs font-semibold text-orange-600 hover:underline"
              >
                Réinitialiser selon le rôle ({ROLE_LABELS[form.role]})
              </button>
            </div>

            {/* Personnalisation fine des permissions */}
            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              <div className="text-xs font-bold uppercase text-slate-500">
                Personnalisation fine des accès (restriction stricte par défaut)
              </div>
              {categories.map((cat) => (
                <div key={cat} className="space-y-1.5">
                  <div className="text-xs font-bold text-slate-700 bg-slate-100 px-2.5 py-1 rounded">
                    {cat}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {PERMISSION_DEFINITIONS.filter(
                      (d) => d.category === cat
                    ).map((def) => (
                      <label
                        key={def.key}
                        className={`flex items-start gap-2.5 p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                          permState[def.key]
                            ? "bg-orange-50/70 border-orange-300"
                            : "bg-white border-slate-200"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={permState[def.key]}
                          onChange={() => togglePerm(def.key)}
                          className="mt-0.5 rounded text-orange-600"
                        />
                        <div>
                          <div className="font-semibold text-slate-900">
                            {def.label}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {def.description}
                          </div>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="px-4 py-2 rounded-lg border text-sm"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-sm font-bold"
              >
                {saving ? "Enregistrement..." : "Enregistrer"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
