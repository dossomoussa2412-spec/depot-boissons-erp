"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Search,
  Phone,
  MapPin,
  ArrowRight,
  Wallet,
  PackageOpen,
} from "lucide-react";
import type { ClientType } from "@prisma/client";
import {
  ABIDJAN_COMMUNES,
  CLIENT_TYPE_LABELS,
  formatFCFA,
} from "@/lib/format";

interface ClientRow {
  id: string;
  code: string;
  name: string;
  phone: string;
  commune: string;
  address?: string | null;
  clientType: ClientType;
  creditLimit: number;
  financialBalance: number;
  packagingBalances: Array<{
    quantityOwed: number;
    packagingType: { id: string; code: string; name: string };
  }>;
  _count: { sales: number };
}

export function ClientsListClient() {
  const [clients, setClients] = useState<ClientRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [communeFilter, setCommuneFilter] = useState("ALL");
  const [onlyDebtors, setOnlyDebtors] = useState(false);

  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    name: "",
    phone: "",
    commune: ABIDJAN_COMMUNES[0] as string,
    address: "",
    clientType: "MAQUIS_BAR" as ClientType,
    creditLimit: "200000",
    notes: "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/api/clients");
      if (res.ok) {
        const data = await res.json();
        setClients(data.clients || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    return clients.filter((c) => {
      if (communeFilter !== "ALL" && c.commune !== communeFilter) return false;
      if (
        onlyDebtors &&
        c.financialBalance <= 0 &&
        c.packagingBalances.length === 0
      ) {
        return false;
      }
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.commune.toLowerCase().includes(q)
      );
    });
  }, [clients, communeFilter, onlyDebtors, search]);

  const totalDebt = clients.reduce((s, c) => s + c.financialBalance, 0);
  const totalEmptiesOwed = clients.reduce(
    (s, c) => s + c.packagingBalances.reduce((a, b) => a + b.quantityOwed, 0),
    0
  );

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          creditLimit: Number(form.creditLimit || 0),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Erreur lors de la création.");
        return;
      }
      setShowCreate(false);
      setForm({
        name: "",
        phone: "",
        commune: ABIDJAN_COMMUNES[0],
        address: "",
        clientType: "MAQUIS_BAR",
        creditLimit: "200000",
        notes: "",
      });
      await load();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Clients, Créances &amp; Vides Dus
          </h1>
          <p className="text-sm text-slate-500">
            Suivi des maquis, boutiques, plafonds de crédit et emballages à rendre
          </p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-sm font-semibold shadow-sm"
        >
          <Plus className="w-4 h-4" /> Nouveau Client
        </button>
      </div>

      {/* Résumé créances & vides */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm">
          <div className="text-xs font-medium text-slate-500 uppercase">
            Total Clients Actifs
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-1">
            {clients.length}
          </div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500 uppercase">
              Total Créances Financières
            </div>
            <div className="text-2xl font-bold text-red-600 mt-1">
              {formatFCFA(totalDebt)}
            </div>
          </div>
          <Wallet className="w-7 h-7 text-red-200" />
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500 uppercase">
              Total Emballages Dus
            </div>
            <div className="text-2xl font-bold text-amber-600 mt-1">
              {totalEmptiesOwed} casiers
            </div>
          </div>
          <PackageOpen className="w-7 h-7 text-amber-200" />
        </div>
      </div>

      {/* Filtres */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col md:flex-row gap-3 items-center">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par nom, téléphone, code ou commune..."
            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-xl text-sm"
          />
        </div>
        <select
          value={communeFilter}
          onChange={(e) => setCommuneFilter(e.target.value)}
          className="px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white w-full md:w-52"
        >
          <option value="ALL">Toutes les communes</option>
          {ABIDJAN_COMMUNES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer shrink-0">
          <input
            type="checkbox"
            checked={onlyDebtors}
            onChange={(e) => setOnlyDebtors(e.target.checked)}
            className="rounded text-orange-600"
          />
          Débiteurs / Vides dus uniquement
        </label>
      </div>

      {/* Liste */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3 text-left">Client</th>
                <th className="px-4 py-3 text-left">Commune &amp; Contact</th>
                <th className="px-4 py-3 text-left">Profil Tarifaire</th>
                <th className="px-4 py-3 text-right">Solde Dû / Plafond</th>
                <th className="px-4 py-3 text-left">Vides à rendre</th>
                <th className="px-4 py-3 text-right">Fiche</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                    Chargement des clients...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                    Aucun client trouvé.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900">{c.name}</div>
                      <div className="text-xs text-slate-400">{c.code}</div>
                    </td>
                    <td className="px-4 py-3 text-xs space-y-1">
                      <div className="flex items-center gap-1 text-slate-700 font-medium">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" />
                        {c.commune}
                      </div>
                      <div className="flex items-center gap-1 text-slate-500">
                        <Phone className="w-3.5 h-3.5 text-slate-400" />
                        {c.phone}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-medium">
                        {CLIENT_TYPE_LABELS[c.clientType]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div
                        className={`font-bold ${
                          c.financialBalance > 0 ? "text-red-600" : "text-emerald-700"
                        }`}
                      >
                        {formatFCFA(c.financialBalance)}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Plafond : {formatFCFA(c.creditLimit)}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {c.packagingBalances.length === 0 ? (
                        <span className="text-slate-400">Aucun vide dû</span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {c.packagingBalances.map((b) => (
                            <span
                              key={b.packagingType.id}
                              className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-semibold"
                            >
                              {b.quantityOwed}× {b.packagingType.code}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/clients/${c.id}`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-orange-600 text-white text-xs font-semibold transition-colors"
                      >
                        Détails <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal création client */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreate}
            className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl"
          >
            <h3 className="font-bold text-lg text-slate-900">
              Enregistrer un nouveau client
            </h3>
            {error && (
              <div className="p-2.5 rounded-lg bg-red-50 text-red-700 text-xs">
                {error}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="sm:col-span-2">
                <label className="block font-medium text-slate-700 mb-1">
                  Nom / Établissement *
                </label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="ex: Maquis L'Ambassade"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Téléphone / WhatsApp *
                </label>
                <input
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+225 07 00 00 00 00"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Commune d&apos;Abidjan *
                </label>
                <select
                  value={form.commune}
                  onChange={(e) => setForm({ ...form, commune: e.target.value })}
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
                <label className="block font-medium text-slate-700 mb-1">
                  Type de client
                </label>
                <select
                  value={form.clientType}
                  onChange={(e) =>
                    setForm({ ...form, clientType: e.target.value as ClientType })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  {Object.entries(CLIENT_TYPE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Plafond de crédit (FCFA)
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.creditLimit}
                  onChange={(e) =>
                    setForm({ ...form, creditLimit: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium text-slate-700 mb-1">
                  Adresse / Repère
                </label>
                <input
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="ex: Carrefour Siporex, à côté de la pharmacie"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium text-slate-700 mb-1">
                  Notes internes
                </label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-sm"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-orange-600 text-white text-sm font-semibold"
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
