"use client";

import React, { useEffect, useState } from "react";
import {
  Truck,
  Boxes,
  AlertOctagon,
  ClipboardCheck,
  Plus,
} from "lucide-react";
import type { BreakageReason } from "@prisma/client";
import {
  BREAKAGE_REASON_LABELS,
  formatDateTimeFR,
  formatFCFA,
} from "@/lib/format";
import { InventoryExportControl } from "./InventoryExportControl";

interface PackagingTypeRow {
  id: string;
  code: string;
  name: string;
  supplier: string;
  isReturnable: boolean;
  depositPrice: number;
  emptyInStock: number;
  emptyOutside: number;
  damagedCount: number;
  products: Array<{ id: string; name: string; fullStock: number }>;
}

interface ProductSimple {
  id: string;
  name: string;
  fullStock: number;
  packagingTypeId?: string | null;
}

interface DeliveryRow {
  id: string;
  reference: string;
  supplierName: string;
  deliveryDate: string;
  totalPurchaseCost: number;
  receivedBy: { fullName: string };
  items: Array<{
    id: string;
    quantityFull: number;
    emptiesExchanged: number;
    product: { name: string };
  }>;
}

interface BreakageRow {
  id: string;
  createdAt: string;
  fullQtyBroken: number;
  emptyQtyBroken: number;
  reason: BreakageReason;
  description: string;
  estimatedLoss: number;
  product?: { name: string } | null;
  packagingType?: { name: string } | null;
  reportedBy: { fullName: string };
}

export function StockClient({
  canSeeMargins,
  depotInfo,
}: {
  canSeeMargins: boolean;
  depotInfo: {
    depotName: string;
    address: string;
    phone: string;
  };
}) {
  const [tab, setTab] = useState<"packaging" | "deliveries" | "breakage" | "inventory">(
    "packaging"
  );
  const [packagingTypes, setPackagingTypes] = useState<PackagingTypeRow[]>([]);
  const [products, setProducts] = useState<ProductSimple[]>([]);
  const [deliveries, setDeliveries] = useState<DeliveryRow[]>([]);
  const [breakages, setBreakages] = useState<BreakageRow[]>([]);
  const [loading, setLoading] = useState(true);

  // Formulaire livraison fournisseur
  const [supplierName, setSupplierName] = useState("SOLIBRA");
  const [deliveryNotes, setDeliveryNotes] = useState("");
  const [delItems, setDelItems] = useState<
    Array<{
      productId: string;
      quantityFull: string;
      unitPurchasePrice: string;
      emptiesExchanged: string;
    }>
  >([{ productId: "", quantityFull: "20", unitPurchasePrice: "", emptiesExchanged: "20" }]);

  // Formulaire casse / avarie
  const [brkProductId, setBrkProductId] = useState("");
  const [brkPkgId, setBrkPkgId] = useState("");
  const [brkFullQty, setBrkFullQty] = useState("0");
  const [brkEmptyQty, setBrkEmptyQty] = useState("0");
  const [brkReason, setBrkReason] = useState<BreakageReason>("CASSE_MANIPULATION");
  const [brkDesc, setBrkDesc] = useState("");

  // Formulaire inventaire
  const [invTargetType, setInvTargetType] = useState<"PRODUCT" | "PACKAGING">("PRODUCT");
  const [invTargetId, setInvTargetId] = useState("");
  const [invCountedQty, setInvCountedQty] = useState("0");
  const [invNote, setInvNote] = useState("");

  async function load() {
    setLoading(true);
    try {
      const [pkgRes, delRes, brkRes] = await Promise.all([
        fetch("/api/packaging"),
        fetch("/api/deliveries"),
        fetch("/api/breakages"),
      ]);
      if (pkgRes.ok) {
        const d = await pkgRes.json();
        setPackagingTypes(d.packagingTypes || []);
        setProducts(d.products || []);
        if (d.products?.length && !delItems[0].productId) {
          setDelItems([
            {
              productId: d.products[0].id,
              quantityFull: "20",
              unitPurchasePrice: "",
              emptiesExchanged: "20",
            },
          ]);
          setInvTargetId(d.products[0].id);
        }
      }
      if (delRes.ok) {
        const d = await delRes.json();
        setDeliveries(d.deliveries || []);
      }
      if (brkRes.ok) {
        const d = await brkRes.json();
        setBreakages(d.reports || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleDeliverySubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/deliveries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        supplierName,
        notes: deliveryNotes || null,
        items: delItems.map((it) => ({
          productId: it.productId,
          quantityFull: Number(it.quantityFull),
          ...(canSeeMargins && it.unitPurchasePrice !== ""
            ? { unitPurchasePrice: Number(it.unitPurchasePrice) }
            : {}),
          emptiesExchanged: Number(it.emptiesExchanged || 0),
        })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || "Erreur livraison.");
      return;
    }
    setDeliveryNotes("");
    await load();
    alert(`Livraison ${data.delivery.reference} enregistrée !`);
  }

  async function handleBreakageSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/breakages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId: brkProductId || null,
        packagingTypeId: brkPkgId || null,
        fullQtyBroken: Number(brkFullQty || 0),
        emptyQtyBroken: Number(brkEmptyQty || 0),
        reason: brkReason,
        description: brkDesc,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || "Erreur déclaration casse.");
      return;
    }
    setBrkFullQty("0");
    setBrkEmptyQty("0");
    setBrkDesc("");
    await load();
  }

  async function handleInventorySubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/stock/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetType: invTargetType,
        targetId: invTargetId,
        countedQty: Number(invCountedQty),
        note: invNote,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || "Erreur ajustement inventaire.");
      return;
    }
    setInvNote("");
    await load();
    alert("Inventaire ajusté avec succès !");
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Stock, Approvisionnements &amp; Emballages
          </h1>
          <p className="text-sm text-slate-500">
            Suivi des 3 états d&apos;emballages (Pleins / Vides en stock / Vides dehors), livraisons fournisseurs et casse
          </p>
        </div>
        <InventoryExportControl depotInfo={depotInfo} />
      </div>

      {/* Onglets */}
      <div className="flex flex-wrap gap-2 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-sm w-fit">
        {[
          { id: "packaging", label: "3 États Emballages", icon: Boxes },
          { id: "deliveries", label: "Livraisons Fournisseurs", icon: Truck },
          { id: "breakage", label: "Casse & Avaries", icon: AlertOctagon },
          { id: "inventory", label: "Inventaire Physique", icon: ClipboardCheck },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id as typeof tab)}
              className={`px-3.5 py-2 rounded-xl text-sm font-medium flex items-center gap-1.5 ${
                tab === item.id
                  ? "bg-orange-600 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="py-12 text-center text-slate-400">Chargement...</div>
      ) : tab === "packaging" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {packagingTypes.map((pkg) => {
            const totalFullInThisPkg = pkg.products.reduce(
              (sum, pr) => sum + pr.fullStock,
              0
            );
            return (
              <div
                key={pkg.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-xs font-bold uppercase text-orange-600">
                      {pkg.supplier} • {pkg.code}
                    </div>
                    <h3 className="font-bold text-slate-900">{pkg.name}</h3>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-xs font-semibold text-slate-700">
                    Consigne : {formatFCFA(pkg.depositPrice)}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2">
                  <div className="p-3 rounded-xl bg-sky-50 border border-sky-100 text-center">
                    <div className="text-[11px] text-sky-700 font-medium">
                      Pleins en stock
                    </div>
                    <div className="text-xl font-extrabold text-sky-900 mt-0.5">
                      {totalFullInThisPkg}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-100 text-center">
                    <div className="text-[11px] text-emerald-700 font-medium">
                      Vides en stock
                    </div>
                    <div className="text-xl font-extrabold text-emerald-900 mt-0.5">
                      {pkg.emptyInStock}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-100 text-center">
                    <div className="text-[11px] text-amber-700 font-medium">
                      Vides dehors
                    </div>
                    <div className="text-xl font-extrabold text-amber-900 mt-0.5">
                      {pkg.emptyOutside}
                    </div>
                  </div>
                </div>

                {pkg.damagedCount > 0 && (
                  <div className="text-xs text-red-600 font-medium">
                    Casiers cassés / réformés cumulés : {pkg.damagedCount}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : tab === "deliveries" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleDeliverySubmit}
            className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4"
          >
            <h2 className="font-bold text-slate-900">
              Nouvelle Livraison Fournisseur
            </h2>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <label className="block font-medium mb-1">Fournisseur *</label>
                <select
                  value={supplierName}
                  onChange={(e) => setSupplierName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="SOLIBRA">SOLIBRA</option>
                  <option value="BRASSIVOIRE">BRASSIVOIRE</option>
                  <option value="EAUX MINERALES (AWA/CELESTE)">
                    Eaux Minérales
                  </option>
                  <option value="GROSSISTE VINS & SPIRITUEUX">
                    Vins &amp; Spiritueux
                  </option>
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Notes / BL</label>
                <input
                  value={deliveryNotes}
                  onChange={(e) => setDeliveryNotes(e.target.value)}
                  placeholder="N° Bon de livraison"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="space-y-3">
              {delItems.map((it, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs"
                >
                  <select
                    value={it.productId}
                    onChange={(e) => {
                      const copy = [...delItems];
                      copy[idx].productId = e.target.value;
                      setDelItems(copy);
                    }}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} (Stock: {p.fullStock})
                      </option>
                    ))}
                  </select>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] text-slate-500">
                        Qté Pleine reçue
                      </label>
                      <input
                        type="number"
                        min={1}
                        required
                        value={it.quantityFull}
                        onChange={(e) => {
                          const copy = [...delItems];
                          copy[idx].quantityFull = e.target.value;
                          setDelItems(copy);
                        }}
                        className="w-full px-2 py-1.5 border rounded-lg bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-500">
                        Vides échangés
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={it.emptiesExchanged}
                        onChange={(e) => {
                          const copy = [...delItems];
                          copy[idx].emptiesExchanged = e.target.value;
                          setDelItems(copy);
                        }}
                        className="w-full px-2 py-1.5 border rounded-lg bg-white"
                      />
                    </div>
                    {canSeeMargins && (
                      <div>
                        <label className="block text-[10px] text-slate-500">
                          Prix achat (FCFA)
                        </label>
                        <input
                          type="number"
                          min={0}
                          placeholder="Auto"
                          value={it.unitPurchasePrice}
                          onChange={(e) => {
                            const copy = [...delItems];
                            copy[idx].unitPurchasePrice = e.target.value;
                            setDelItems(copy);
                          }}
                          className="w-full px-2 py-1.5 border rounded-lg bg-white"
                        />
                      </div>
                    )}
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={() =>
                  setDelItems([
                    ...delItems,
                    {
                      productId: products[0]?.id || "",
                      quantityFull: "10",
                      unitPurchasePrice: "",
                      emptiesExchanged: "10",
                    },
                  ])
                }
                className="text-xs font-semibold text-orange-600 inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Ajouter une ligne produit
              </button>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-sm font-bold"
            >
              Valider l&apos;entrée en stock
            </button>
          </form>

          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 font-bold text-slate-900">
              Dernières livraisons fournisseurs
            </div>
            <div className="divide-y divide-slate-100">
              {deliveries.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-400">
                  Aucune livraison enregistrée.
                </div>
              ) : (
                deliveries.map((d) => (
                  <div key={d.id} className="p-4 text-sm space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">
                        {d.reference} — {d.supplierName}
                      </span>
                      {canSeeMargins && (
                        <span className="font-bold text-orange-700">
                          {formatFCFA(d.totalPurchaseCost)}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500">
                      {formatDateTimeFR(d.deliveryDate)} • Reçu par{" "}
                      {d.receivedBy.fullName}
                    </div>
                    <div className="text-xs text-slate-700 pt-1">
                      {d.items
                        .map(
                          (it) =>
                            `${it.quantityFull}× ${it.product.name} (${it.emptiesExchanged} vides rendus)`
                        )
                        .join(" • ")}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : tab === "breakage" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleBreakageSubmit}
            className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3 text-sm"
          >
            <h2 className="font-bold text-slate-900 text-base">
              Déclarer une Casse / Avarie
            </h2>
            <p className="text-xs text-slate-500">
              Ajuste le stock physique sans fausser le montant de la caisse.
            </p>
            <div>
              <label className="block font-medium mb-1">
                Produit plein concerné (optionnel)
              </label>
              <select
                value={brkProductId}
                onChange={(e) => setBrkProductId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
              >
                <option value="">-- Aucun produit plein --</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} (Stock: {p.fullStock})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">
                Emballage vide concerné (optionnel)
              </label>
              <select
                value={brkPkgId}
                onChange={(e) => setBrkPkgId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
              >
                <option value="">-- Auto / Aucun emballage vide --</option>
                {packagingTypes
                  .filter((p) => p.isReturnable)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (Vides stock: {p.emptyInStock})
                    </option>
                  ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium mb-1">
                  Qté pleine cassée/avariée
                </label>
                <input
                  type="number"
                  min={0}
                  value={brkFullQty}
                  onChange={(e) => setBrkFullQty(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">
                  Qté emballage vide cassé
                </label>
                <input
                  type="number"
                  min={0}
                  value={brkEmptyQty}
                  onChange={(e) => setBrkEmptyQty(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div>
              <label className="block font-medium mb-1">Motif *</label>
              <select
                value={brkReason}
                onChange={(e) => setBrkReason(e.target.value as BreakageReason)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
              >
                {Object.entries(BREAKAGE_REASON_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Description *</label>
              <textarea
                required
                rows={2}
                value={brkDesc}
                onChange={(e) => setBrkDesc(e.target.value)}
                placeholder="ex: Chute d'un casier lors du déchargement"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold"
            >
              Enregistrer la casse / avarie
            </button>
          </form>

          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 font-bold text-slate-900">
              Historique des casses et avaries
            </div>
            <div className="divide-y divide-slate-100">
              {breakages.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-400">
                  Aucune casse enregistrée.
                </div>
              ) : (
                breakages.map((b) => (
                  <div key={b.id} className="p-4 text-sm space-y-1">
                    <div className="flex justify-between font-semibold text-slate-900">
                      <span>{BREAKAGE_REASON_LABELS[b.reason]}</span>
                      <span className="text-red-600">
                        {b.fullQtyBroken > 0 && `${b.fullQtyBroken} plein(s) `}
                        {b.emptyQtyBroken > 0 && `${b.emptyQtyBroken} vide(s)`}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600">{b.description}</div>
                    <div className="text-[11px] text-slate-400">
                      {formatDateTimeFR(b.createdAt)} • Déclaré par{" "}
                      {b.reportedBy.fullName}
                      {b.product ? ` • ${b.product.name}` : ""}
                      {canSeeMargins && b.estimatedLoss > 0
                        ? ` • Perte estimée : ${formatFCFA(b.estimatedLoss)}`
                        : ""}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleInventorySubmit}
          className="max-w-lg bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4 text-sm"
        >
          <h2 className="font-bold text-base text-slate-900">
            Ajustement d&apos;Inventaire Physique
          </h2>
          <div>
            <label className="block font-medium mb-1">Type de stock</label>
            <select
              value={invTargetType}
              onChange={(e) => {
                const t = e.target.value as "PRODUCT" | "PACKAGING";
                setInvTargetType(t);
                setInvTargetId(
                  t === "PRODUCT"
                    ? products[0]?.id || ""
                    : packagingTypes[0]?.id || ""
                );
              }}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
            >
              <option value="PRODUCT">Stock Produits Pleins</option>
              <option value="PACKAGING">Stock Emballages Vides</option>
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">Élément à ajuster</label>
            <select
              value={invTargetId}
              onChange={(e) => setInvTargetId(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
            >
              {invTargetType === "PRODUCT"
                ? products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (Stock système : {p.fullStock})
                    </option>
                  ))
                : packagingTypes
                    .filter((p) => p.isReturnable)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} (Vides système : {p.emptyInStock})
                      </option>
                    ))}
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">
              Quantité réelle comptée en rayon *
            </label>
            <input
              type="number"
              min={0}
              required
              value={invCountedQty}
              onChange={(e) => setInvCountedQty(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Motif de l&apos;écart *</label>
            <input
              required
              value={invNote}
              onChange={(e) => setInvNote(e.target.value)}
              placeholder="ex: Inventaire mensuel de fin de mois"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-orange-600 text-white font-bold"
          >
            Appliquer l&apos;inventaire
          </button>
        </form>
      )}
    </div>
  );
}
