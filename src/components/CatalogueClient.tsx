"use client";

import React, { useEffect, useState } from "react";
import { Plus, Edit3, Search, Package } from "lucide-react";
import type { ProductCategory, UnitType } from "@prisma/client";
import {
  CATEGORY_LABELS,
  UNIT_TYPE_LABELS,
  formatFCFA,
} from "@/lib/format";
import { InventoryExportControl } from "./InventoryExportControl";

interface ProductRow {
  id: string;
  sku: string;
  name: string;
  brand: string;
  category: ProductCategory;
  unitType: UnitType;
  unitsPerPackage: number;
  purchasePrice?: number;
  wholesalePrice: number;
  semiWholesalePrice: number;
  retailPrice: number;
  fullStock: number;
  minStockAlert: number;
  packagingTypeId?: string | null;
  isActive: boolean;
  packagingType?: { id: string; code: string; name: string; depositPrice: number } | null;
}

interface PackagingTypeRow {
  id: string;
  code: string;
  name: string;
  depositPrice: number;
}

export function CatalogueClient({
  canSeePurchasePrice,
  depotInfo,
}: {
  canSeePurchasePrice: boolean;
  depotInfo: {
    depotName: string;
    address: string;
    phone: string;
  };
}) {
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [packagingTypes, setPackagingTypes] = useState<PackagingTypeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    sku: "",
    name: "",
    brand: "Solibra",
    category: "BIERE" as ProductCategory,
    unitType: "CASIER" as UnitType,
    unitsPerPackage: "12",
    purchasePrice: "0",
    wholesalePrice: "6000",
    semiWholesalePrice: "6300",
    retailPrice: "6600",
    fullStock: "0",
    minStockAlert: "10",
    packagingTypeId: "",
  });

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/api/products");
      if (res.ok) {
        const data = await res.json();
        setProducts(data.products || []);
        setPackagingTypes(data.packagingTypes || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function openCreate() {
    setEditingId(null);
    setForm({
      sku: "",
      name: "",
      brand: "Solibra",
      category: "BIERE",
      unitType: "CASIER",
      unitsPerPackage: "12",
      purchasePrice: "0",
      wholesalePrice: "6000",
      semiWholesalePrice: "6300",
      retailPrice: "6600",
      fullStock: "0",
      minStockAlert: "10",
      packagingTypeId: packagingTypes[0]?.id || "",
    });
    setShowModal(true);
  }

  function openEdit(p: ProductRow) {
    setEditingId(p.id);
    setForm({
      sku: p.sku,
      name: p.name,
      brand: p.brand,
      category: p.category,
      unitType: p.unitType,
      unitsPerPackage: String(p.unitsPerPackage),
      purchasePrice: String(p.purchasePrice ?? 0),
      wholesalePrice: String(p.wholesalePrice),
      semiWholesalePrice: String(p.semiWholesalePrice),
      retailPrice: String(p.retailPrice),
      fullStock: String(p.fullStock),
      minStockAlert: String(p.minStockAlert),
      packagingTypeId: p.packagingTypeId || "",
    });
    setShowModal(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        unitsPerPackage: Number(form.unitsPerPackage),
        purchasePrice: Number(form.purchasePrice || 0),
        wholesalePrice: Number(form.wholesalePrice),
        semiWholesalePrice: Number(form.semiWholesalePrice),
        retailPrice: Number(form.retailPrice),
        fullStock: Number(form.fullStock || 0),
        minStockAlert: Number(form.minStockAlert || 10),
        packagingTypeId: form.packagingTypeId || null,
      };

      const res = await fetch(
        editingId ? `/api/products/${editingId}` : "/api/products",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      if (!res.ok) {
        const d = await res.json();
        alert(d.error || "Erreur d'enregistrement.");
        return;
      }
      setShowModal(false);
      await load();
    } finally {
      setSaving(false);
    }
  }

  const filtered = products.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      p.brand.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Catalogue Produits &amp; Tarifs
          </h1>
          <p className="text-sm text-slate-500">
            Boissons, conditionnements, consignes et grilles Gros / Demi-Gros / Détail
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <InventoryExportControl depotInfo={depotInfo} />
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-sm font-semibold shadow-sm"
          >
            <Plus className="w-4 h-4" /> Nouveau Produit
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par nom, marque ou SKU..."
            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-xl text-sm"
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3 text-left">Produit / Marque</th>
                <th className="px-4 py-3 text-left">Emballage &amp; Consigne</th>
                {canSeePurchasePrice && (
                  <th className="px-4 py-3 text-right">Prix Achat</th>
                )}
                <th className="px-4 py-3 text-right">Gros (Maquis)</th>
                <th className="px-4 py-3 text-right">Demi-Gros</th>
                <th className="px-4 py-3 text-right">Détail</th>
                <th className="px-4 py-3 text-right">Stock Plein</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-400">
                    Chargement...
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900 flex items-center gap-2">
                        <Package className="w-4 h-4 text-orange-500 shrink-0" />
                        {p.name}
                      </div>
                      <div className="text-xs text-slate-400">
                        {p.sku} • {p.brand} • {CATEGORY_LABELS[p.category]} (
                        {UNIT_TYPE_LABELS[p.unitType]} de {p.unitsPerPackage})
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {p.packagingType ? (
                        <div>
                          <div className="font-medium text-slate-700">
                            {p.packagingType.name}
                          </div>
                          <div className="text-slate-400">
                            Consigne : {formatFCFA(p.packagingType.depositPrice)}
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    {canSeePurchasePrice && (
                      <td className="px-4 py-3 text-right font-medium text-slate-600">
                        {formatFCFA(p.purchasePrice)}
                      </td>
                    )}
                    <td className="px-4 py-3 text-right font-bold text-slate-900">
                      {formatFCFA(p.wholesalePrice)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-700">
                      {formatFCFA(p.semiWholesalePrice)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-700">
                      {formatFCFA(p.retailPrice)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                          p.fullStock <= p.minStockAlert
                            ? "bg-red-50 text-red-700"
                            : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {p.fullStock}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => openEdit(p)}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 text-xs font-medium inline-flex items-center gap-1"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Modifier
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSave}
            className="bg-white rounded-2xl max-w-xl w-full p-6 space-y-4 shadow-xl"
          >
            <h3 className="font-bold text-lg text-slate-900">
              {editingId ? "Modifier le produit" : "Ajouter un produit au catalogue"}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              {!editingId && (
                <div>
                  <label className="block font-medium mb-1">Code SKU *</label>
                  <input
                    required
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    placeholder="ex: CHILL-33-24"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              )}
              <div className={editingId ? "sm:col-span-2" : ""}>
                <label className="block font-medium mb-1">Désignation *</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="ex: Chill Citron 33cl (Casier 24)"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Marque / Fournisseur *</label>
                <input
                  required
                  value={form.brand}
                  onChange={(e) => setForm({ ...form, brand: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Catégorie</label>
                <select
                  value={form.category}
                  onChange={(e) =>
                    setForm({ ...form, category: e.target.value as ProductCategory })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Conditionnement</label>
                <select
                  value={form.unitType}
                  onChange={(e) =>
                    setForm({ ...form, unitType: e.target.value as UnitType })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  {Object.entries(UNIT_TYPE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Unités / colis</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={form.unitsPerPackage}
                  onChange={(e) =>
                    setForm({ ...form, unitsPerPackage: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium mb-1">
                  Emballage / Consigne associée
                </label>
                <select
                  value={form.packagingTypeId}
                  onChange={(e) =>
                    setForm({ ...form, packagingTypeId: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="">-- Aucun / Non consigné --</option>
                  {packagingTypes.map((pkg) => (
                    <option key={pkg.id} value={pkg.id}>
                      {pkg.name} ({formatFCFA(pkg.depositPrice)})
                    </option>
                  ))}
                </select>
              </div>

              {canSeePurchasePrice && (
                <div>
                  <label className="block font-medium mb-1">
                    Prix d&apos;achat (FCFA)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.purchasePrice}
                    onChange={(e) =>
                      setForm({ ...form, purchasePrice: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              )}
              <div>
                <label className="block font-medium mb-1">
                  Tarif Gros — Maquis (FCFA) *
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={form.wholesalePrice}
                  onChange={(e) =>
                    setForm({ ...form, wholesalePrice: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">
                  Tarif Demi-Gros (FCFA) *
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={form.semiWholesalePrice}
                  onChange={(e) =>
                    setForm({ ...form, semiWholesalePrice: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">
                  Tarif Détail (FCFA) *
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={form.retailPrice}
                  onChange={(e) =>
                    setForm({ ...form, retailPrice: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              {!editingId && (
                <div>
                  <label className="block font-medium mb-1">Stock initial</label>
                  <input
                    type="number"
                    min={0}
                    value={form.fullStock}
                    onChange={(e) =>
                      setForm({ ...form, fullStock: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              )}
              <div>
                <label className="block font-medium mb-1">Seuil alerte stock</label>
                <input
                  type="number"
                  min={0}
                  value={form.minStockAlert}
                  onChange={(e) =>
                    setForm({ ...form, minStockAlert: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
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
