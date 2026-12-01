"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Search,
  Plus,
  Minus,
  Trash2,
  UserPlus,
  ShoppingBag,
  Printer,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  XCircle,
  History,
} from "lucide-react";
import type { ClientType, PaymentMethod, ProductCategory } from "@prisma/client";
import type { UserPermissions } from "@/lib/permissions";
import {
  ABIDJAN_COMMUNES,
  CATEGORY_LABELS,
  CLIENT_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  formatDateTimeFR,
  formatFCFA,
} from "@/lib/format";
import { ReceiptModal, type ReceiptSale } from "./ReceiptModal";

interface ProductItem {
  id: string;
  sku: string;
  name: string;
  brand: string;
  category: ProductCategory;
  unitType: string;
  unitsPerPackage: number;
  wholesalePrice: number;
  semiWholesalePrice: number;
  retailPrice: number;
  fullStock: number;
  minStockAlert: number;
  packagingType?: {
    id: string;
    code: string;
    name: string;
    isReturnable: boolean;
    depositPrice: number;
  } | null;
}

interface ClientItem {
  id: string;
  code: string;
  name: string;
  phone: string;
  commune: string;
  clientType: ClientType;
  creditLimit: number;
  financialBalance: number;
  packagingBalances: Array<{
    quantityOwed: number;
    packagingType: { id: string; code: string; name: string };
  }>;
}

interface CartLine {
  product: ProductItem;
  quantity: number;
  emptiesReturned: number;
}

interface PosClientProps {
  permissions: UserPermissions;
  depotInfo: {
    depotName: string;
    address: string;
    phone: string;
    receiptFooter: string;
  };
}

export function PosClient({ permissions, depotInfo }: PosClientProps) {
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [clients, setClients] = useState<ClientItem[]>([]);
  const [recentSales, setRecentSales] = useState<ReceiptSale[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"pos" | "history">("pos");

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");

  const [selectedClientId, setSelectedClientId] = useState<string>("");
  const [walkInName, setWalkInName] = useState("");
  const [pricingTier, setPricingTier] = useState<ClientType>("PARTICULIER_EVENEMENT");

  const [cart, setCart] = useState<CartLine[]>([]);
  const [loanEmptiesWithoutDeposit, setLoanEmptiesWithoutDeposit] = useState(false);
  const [discountTotal, setDiscountTotal] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("ESPECES");
  const [paidAmountInput, setPaidAmountInput] = useState<string>("");
  const [paymentRef, setPaymentRef] = useState("");
  const [notes, setNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [receiptSale, setReceiptSale] = useState<ReceiptSale | null>(null);

  // Modal création rapide client
  const [showQuickClient, setShowQuickClient] = useState(false);
  const [qcName, setQcName] = useState("");
  const [qcPhone, setQcPhone] = useState("");
  const [qcCommune, setQcCommune] = useState<string>(ABIDJAN_COMMUNES[0]);
  const [qcType, setQcType] = useState<ClientType>("MAQUIS_BAR");
  const [qcCreditLimit, setQcCreditLimit] = useState("0");
  const [qcSaving, setQcSaving] = useState(false);

  async function loadData() {
    setLoading(true);
    try {
      const [bootRes, salesRes] = await Promise.all([
        fetch("/api/pos/bootstrap"),
        fetch("/api/sales?limit=25"),
      ]);
      if (bootRes.ok) {
        const boot = await bootRes.json();
        setProducts(boot.products || []);
        setClients(boot.clients || []);
      }
      if (salesRes.ok) {
        const sData = await salesRes.json();
        setRecentSales(sData.sales || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const selectedClient = useMemo(
    () => clients.find((c) => c.id === selectedClientId) || null,
    [clients, selectedClientId]
  );

  function handleSelectClient(id: string) {
    setSelectedClientId(id);
    const cl = clients.find((c) => c.id === id);
    if (cl) {
      setPricingTier(cl.clientType);
    } else {
      setLoanEmptiesWithoutDeposit(false);
    }
  }

  function getUnitPrice(p: ProductItem): number {
    switch (pricingTier) {
      case "MAQUIS_BAR":
        return p.wholesalePrice;
      case "REVENDEUR_BOUTIQUE":
        return p.semiWholesalePrice;
      default:
        return p.retailPrice;
    }
  }

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchCat = categoryFilter === "ALL" || p.category === categoryFilter;
      const q = search.trim().toLowerCase();
      const matchText =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q);
      return matchCat && matchText;
    });
  }, [products, categoryFilter, search]);

  function addToCart(product: ProductItem) {
    if (product.fullStock <= 0) {
      setErrorMsg(`Rupture de stock pour ${product.name}.`);
      return;
    }
    setErrorMsg("");
    setCart((prev) => {
      const existing = prev.find((l) => l.product.id === product.id);
      if (existing) {
        if (existing.quantity >= product.fullStock) {
          setErrorMsg(`Stock maximum atteint pour ${product.name} (${product.fullStock}).`);
          return prev;
        }
        return prev.map((l) =>
          l.product.id === product.id ? { ...l, quantity: l.quantity + 1 } : l
        );
      }
      return [...prev, { product, quantity: 1, emptiesReturned: 0 }];
    });
  }

  function updateCartLine(
    productId: string,
    field: "quantity" | "emptiesReturned",
    value: number
  ) {
    setCart((prev) =>
      prev
        .map((line) => {
          if (line.product.id !== productId) return line;
          if (field === "quantity") {
            const clamped = Math.max(0, Math.min(value, line.product.fullStock));
            return { ...line, quantity: clamped };
          }
          return { ...line, emptiesReturned: Math.max(0, value) };
        })
        .filter((l) => l.quantity > 0)
    );
  }

  function matchEmptiesToQty(productId: string) {
    setCart((prev) =>
      prev.map((l) =>
        l.product.id === productId ? { ...l, emptiesReturned: l.quantity } : l
      )
    );
  }

  const totals = useMemo(() => {
    let liquidTotal = 0;
    let depositTotal = 0;

    for (const line of cart) {
      const pu = getUnitPrice(line.product);
      liquidTotal += pu * line.quantity;

      const pkg = line.product.packagingType;
      if (pkg && pkg.isReturnable) {
        const delta = line.quantity - line.emptiesReturned;
        if (loanEmptiesWithoutDeposit && delta > 0) {
          depositTotal += 0;
        } else {
          depositTotal += delta * pkg.depositPrice;
        }
      }
    }

    const grandTotal = Math.max(0, liquidTotal + depositTotal - discountTotal);
    return { liquidTotal, depositTotal, grandTotal };
  }, [cart, pricingTier, loanEmptiesWithoutDeposit, discountTotal]);

  const effectivePaidAmount = useMemo(() => {
    if (paymentMethod === "CREDIT") return 0;
    if (paymentMethod === "MIXTE") {
      const parsed = Number(paidAmountInput || 0);
      return Math.max(0, Math.min(parsed, totals.grandTotal));
    }
    return totals.grandTotal;
  }, [paymentMethod, paidAmountInput, totals.grandTotal]);

  const creditAmount = Math.max(0, totals.grandTotal - effectivePaidAmount);

  async function handleValidateSale() {
    if (cart.length === 0) {
      setErrorMsg("Le panier est vide.");
      return;
    }
    setErrorMsg("");
    setSuccessMsg("");
    setSubmitting(true);

    try {
      const res = await fetch("/api/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: selectedClientId || null,
          walkInName: selectedClientId ? null : walkInName || "Client Comptoir",
          pricingTier,
          paymentMethod,
          paymentRef: paymentRef || null,
          paidAmount: effectivePaidAmount,
          discountTotal,
          loanEmptiesWithoutDeposit: Boolean(selectedClientId && loanEmptiesWithoutDeposit),
          notes: notes || null,
          items: cart.map((l) => ({
            productId: l.product.id,
            quantity: l.quantity,
            emptiesReturned: l.product.packagingType?.isReturnable
              ? l.emptiesReturned
              : 0,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Erreur lors de la validation.");
        return;
      }

      setReceiptSale(data.sale);
      setCart([]);
      setDiscountTotal(0);
      setPaidAmountInput("");
      setPaymentRef("");
      setNotes("");
      setPaymentMethod("ESPECES");
      setSuccessMsg(`Vente ${data.sale.receiptNumber} enregistrée avec succès !`);
      await loadData();
    } catch {
      setErrorMsg("Erreur réseau lors de l'enregistrement.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleQuickCreateClient(e: React.FormEvent) {
    e.preventDefault();
    setQcSaving(true);
    try {
      const res = await fetch("/api/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: qcName,
          phone: qcPhone,
          commune: qcCommune,
          clientType: qcType,
          creditLimit: Number(qcCreditLimit || 0),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Erreur création client.");
        return;
      }
      setClients((prev) => [data.client, ...prev]);
      setSelectedClientId(data.client.id);
      setPricingTier(data.client.clientType);
      setShowQuickClient(false);
      setQcName("");
      setQcPhone("");
      setQcCreditLimit("0");
    } finally {
      setQcSaving(false);
    }
  }

  async function handleCancelSale(saleId: string, receiptNumber: string) {
    const reason = window.prompt(
      `Motif d'annulation de la vente ${receiptNumber} :`
    );
    if (!reason || reason.trim().length < 3) return;
    const res = await fetch(`/api/sales/${saleId}/cancel`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason }),
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || "Impossible d'annuler la vente.");
      return;
    }
    await loadData();
  }

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Caisse / Point de Vente (POS)
          </h1>
          <p className="text-sm text-slate-500">
            Vente rapide liquide + gestion automatique des consignes et casiers vides
          </p>
        </div>

        <div className="flex rounded-xl bg-white border border-slate-200 p-1 shadow-sm self-start">
          <button
            onClick={() => setActiveTab("pos")}
            className={`px-3.5 py-1.5 rounded-lg text-sm font-medium flex items-center gap-1.5 ${
              activeTab === "pos"
                ? "bg-orange-600 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <ShoppingBag className="w-4 h-4" /> Caisse
          </button>
          <button
            onClick={() => setActiveTab("history")}
            className={`px-3.5 py-1.5 rounded-lg text-sm font-medium flex items-center gap-1.5 ${
              activeTab === "history"
                ? "bg-orange-600 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <History className="w-4 h-4" /> Ventes récentes ({recentSales.length})
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="no-print p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="no-print p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {activeTab === "history" ? (
        <div className="no-print bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 text-left">Reçu</th>
                  <th className="px-4 py-3 text-left">Client</th>
                  <th className="px-4 py-3 text-left">Mode / Crédit</th>
                  <th className="px-4 py-3 text-right">Liquide</th>
                  <th className="px-4 py-3 text-right">Consigne</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentSales.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-semibold">{s.receiptNumber}</div>
                      <div className="text-xs text-slate-400">
                        {formatDateTimeFR(s.createdAt)}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {s.client?.name || s.walkInName || "Client Comptoir"}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div>{PAYMENT_METHOD_LABELS[s.paymentMethod]}</div>
                      {s.creditAmount > 0 && (
                        <span className="text-red-600 font-semibold">
                          Crédit : {formatFCFA(s.creditAmount)}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">{formatFCFA(s.liquidTotal)}</td>
                    <td className="px-4 py-3 text-right">{formatFCFA(s.depositTotal)}</td>
                    <td className="px-4 py-3 text-right font-bold">
                      {formatFCFA(s.grandTotal)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={() => setReceiptSale(s)}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium inline-flex items-center gap-1"
                        >
                          <Printer className="w-3.5 h-3.5" /> Reçu
                        </button>
                        {permissions.canCancelSales && (
                          <button
                            onClick={() => handleCancelSale(s.id, s.receiptNumber)}
                            className="px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-medium inline-flex items-center gap-1"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Annuler
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="no-print grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Colonne gauche : Catalogue produits */}
          <div className="lg:col-span-7 space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Rechercher une boisson (Bock, Flag, Awa, Coca, Solibra...)"
                    className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-orange-500 outline-none"
                  />
                </div>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
                >
                  <option value="ALL">Toutes catégories</option>
                  {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>

              {loading ? (
                <div className="py-12 text-center text-slate-400 text-sm">
                  Chargement des produits...
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 max-h-[65vh] overflow-y-auto pr-1">
                  {filteredProducts.map((p) => {
                    const price = getUnitPrice(p);
                    const outOfStock = p.fullStock <= 0;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        disabled={outOfStock}
                        onClick={() => addToCart(p)}
                        className={`text-left p-3.5 rounded-xl border transition-all flex flex-col justify-between ${
                          outOfStock
                            ? "bg-slate-50 border-slate-200 opacity-50 cursor-not-allowed"
                            : "bg-white border-slate-200 hover:border-orange-400 hover:shadow-md active:scale-[0.99]"
                        }`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-[11px] font-semibold uppercase tracking-wide text-orange-600">
                              {p.brand}
                            </span>
                            <span
                              className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${
                                p.fullStock <= p.minStockAlert
                                  ? "bg-red-50 text-red-700"
                                  : "bg-emerald-50 text-emerald-700"
                              }`}
                            >
                              Stock : {p.fullStock}
                            </span>
                          </div>
                          <div className="font-bold text-slate-900 text-sm mt-1 leading-snug">
                            {p.name}
                          </div>
                          {p.packagingType?.isReturnable && (
                            <div className="text-[11px] text-slate-500 mt-1">
                              Consigne : {formatFCFA(p.packagingType.depositPrice)}
                            </div>
                          )}
                        </div>
                        <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between">
                          <span className="font-extrabold text-slate-900 text-sm">
                            {formatFCFA(price)}
                          </span>
                          <span className="w-6 h-6 rounded-lg bg-orange-50 text-orange-600 flex items-center justify-center">
                            <Plus className="w-4 h-4" />
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Colonne droite : Panier, Client & Paiement */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-4">
              {/* Sélection Client & Grille tarifaire */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold uppercase text-slate-500">
                    Client &amp; Grille Tarifaire
                  </label>
                  {permissions.canManageClients && (
                    <button
                      type="button"
                      onClick={() => setShowQuickClient(true)}
                      className="text-xs font-semibold text-orange-600 hover:text-orange-700 inline-flex items-center gap-1"
                    >
                      <UserPlus className="w-3.5 h-3.5" /> Nouveau client rapide
                    </button>
                  )}
                </div>

                <select
                  value={selectedClientId}
                  onChange={(e) => handleSelectClient(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
                >
                  <option value="">-- Client Comptoir (Anonyme) --</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.commune}) — Solde: {formatFCFA(c.financialBalance)}
                    </option>
                  ))}
                </select>

                {!selectedClientId && (
                  <input
                    type="text"
                    value={walkInName}
                    onChange={(e) => setWalkInName(e.target.value)}
                    placeholder="Nom client comptoir (optionnel)"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                )}

                {selectedClient && (
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Solde dû / Plafond :</span>
                      <span className="font-semibold text-slate-800">
                        {formatFCFA(selectedClient.financialBalance)} /{" "}
                        {formatFCFA(selectedClient.creditLimit)}
                      </span>
                    </div>
                    {selectedClient.packagingBalances.length > 0 && (
                      <div className="text-amber-700 font-medium">
                        Vides dus :{" "}
                        {selectedClient.packagingBalances
                          .map((b) => `${b.quantityOwed}× ${b.packagingType.code}`)
                          .join(", ")}
                      </div>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ["MAQUIS_BAR", "Gros (Maquis)"],
                      ["REVENDEUR_BOUTIQUE", "Demi-Gros"],
                      ["PARTICULIER_EVENEMENT", "Détail"],
                    ] as const
                  ).map(([tier, label]) => (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => setPricingTier(tier)}
                      className={`py-1.5 px-2 rounded-lg text-xs font-semibold border transition-colors ${
                        pricingTier === tier
                          ? "bg-slate-900 text-white border-slate-900"
                          : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Panier */}
              <div className="border-t border-slate-100 pt-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold uppercase text-slate-500">
                    Panier ({cart.length} article{cart.length > 1 ? "s" : ""})
                  </span>
                  {cart.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setCart([])}
                      className="text-xs text-red-600 hover:underline inline-flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" /> Vider
                    </button>
                  )}
                </div>

                {cart.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                    Cliquez sur les boissons à gauche pour ajouter au panier.
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                    {cart.map((line) => {
                      const pu = getUnitPrice(line.product);
                      const pkg = line.product.packagingType;
                      const isReturnable = Boolean(pkg?.isReturnable);
                      const delta = isReturnable
                        ? line.quantity - line.emptiesReturned
                        : 0;
                      const depositLine =
                        isReturnable && pkg
                          ? loanEmptiesWithoutDeposit && delta > 0
                            ? 0
                            : delta * pkg.depositPrice
                          : 0;

                      return (
                        <div
                          key={line.product.id}
                          className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="font-semibold text-xs text-slate-900">
                                {line.product.name}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {formatFCFA(pu)} / unité
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                updateCartLine(line.product.id, "quantity", 0)
                              }
                              className="text-slate-400 hover:text-red-600"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="grid grid-cols-2 gap-2 text-xs">
                            <div>
                              <span className="block text-[10px] text-slate-500 mb-1">
                                Pleins pris
                              </span>
                              <div className="flex items-center border border-slate-300 rounded-lg bg-white overflow-hidden">
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateCartLine(
                                      line.product.id,
                                      "quantity",
                                      line.quantity - 1
                                    )
                                  }
                                  className="px-2 py-1 hover:bg-slate-100"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <input
                                  type="number"
                                  min={1}
                                  max={line.product.fullStock}
                                  value={line.quantity}
                                  onChange={(e) =>
                                    updateCartLine(
                                      line.product.id,
                                      "quantity",
                                      Number(e.target.value)
                                    )
                                  }
                                  className="w-full text-center font-bold py-1 outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateCartLine(
                                      line.product.id,
                                      "quantity",
                                      line.quantity + 1
                                    )
                                  }
                                  className="px-2 py-1 hover:bg-slate-100"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                            </div>

                            {isReturnable ? (
                              <div>
                                <div className="flex items-center justify-between mb-1">
                                  <span className="text-[10px] text-slate-500">
                                    Vides rendus
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => matchEmptiesToQty(line.product.id)}
                                    className="text-[10px] text-orange-600 font-semibold hover:underline"
                                  >
                                    = Pleins
                                  </button>
                                </div>
                                <div className="flex items-center border border-slate-300 rounded-lg bg-white overflow-hidden">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateCartLine(
                                        line.product.id,
                                        "emptiesReturned",
                                        line.emptiesReturned - 1
                                      )
                                    }
                                    className="px-2 py-1 hover:bg-slate-100"
                                  >
                                    <Minus className="w-3 h-3" />
                                  </button>
                                  <input
                                    type="number"
                                    min={0}
                                    value={line.emptiesReturned}
                                    onChange={(e) =>
                                      updateCartLine(
                                        line.product.id,
                                        "emptiesReturned",
                                        Number(e.target.value)
                                      )
                                    }
                                    className="w-full text-center font-bold py-1 outline-none"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateCartLine(
                                        line.product.id,
                                        "emptiesReturned",
                                        line.emptiesReturned + 1
                                      )
                                    }
                                    className="px-2 py-1 hover:bg-slate-100"
                                  >
                                    <Plus className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex items-end text-[11px] text-slate-400 pb-1">
                                Non consigné
                              </div>
                            )}
                          </div>

                          <div className="flex justify-between text-[11px] pt-1 border-t border-slate-200/70">
                            <span className="text-slate-600">
                              Liquide : {formatFCFA(pu * line.quantity)}
                              {isReturnable && (
                                <span
                                  className={
                                    depositLine > 0
                                      ? " text-amber-700"
                                      : depositLine < 0
                                      ? " text-emerald-700"
                                      : " text-slate-400"
                                  }
                                >
                                  {" "}
                                  | Consigne : {formatFCFA(depositLine)}
                                </span>
                              )}
                            </span>
                            <span className="font-bold text-slate-900">
                              {formatFCFA(pu * line.quantity + depositLine)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {selectedClient && (
                <label className="flex items-center gap-2 text-xs text-slate-700 bg-amber-50 border border-amber-200 rounded-xl p-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={loanEmptiesWithoutDeposit}
                    onChange={(e) => setLoanEmptiesWithoutDeposit(e.target.checked)}
                    className="rounded text-orange-600"
                  />
                  <span>
                    Prêt d&apos;emballages : porter les vides manquants en{" "}
                    <strong>vides dus client</strong> (sans facturer la consigne FCFA)
                  </span>
                </label>
              )}

              {/* Totaux & Paiement */}
              <div className="border-t border-slate-200 pt-3 space-y-2 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Sous-total Liquide</span>
                  <span className="font-medium">{formatFCFA(totals.liquidTotal)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Consigne Emballages</span>
                  <span className="font-medium">{formatFCFA(totals.depositTotal)}</span>
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <span>Remise (FCFA)</span>
                  <input
                    type="number"
                    min={0}
                    value={discountTotal}
                    onChange={(e) => setDiscountTotal(Math.max(0, Number(e.target.value)))}
                    className="w-28 text-right px-2 py-1 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div className="flex justify-between text-lg font-extrabold text-slate-900 pt-2 border-t border-slate-200">
                  <span>TOTAL NET</span>
                  <span className="text-orange-600">{formatFCFA(totals.grandTotal)}</span>
                </div>
              </div>

              <div className="space-y-2.5">
                <label className="block text-xs font-bold uppercase text-slate-500">
                  Mode de règlement
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {(
                    [
                      "ESPECES",
                      "WAVE",
                      "ORANGE_MONEY",
                      "MTN_MOMO",
                      "MOOV_MONEY",
                      "CREDIT",
                      "MIXTE",
                    ] as PaymentMethod[]
                  ).map((mode) => {
                    const isCreditMode = mode === "CREDIT" || mode === "MIXTE";
                    const disabled = isCreditMode && !permissions.canGrantCredit;
                    return (
                      <button
                        key={mode}
                        type="button"
                        disabled={disabled}
                        onClick={() => setPaymentMethod(mode)}
                        title={
                          disabled
                            ? "Permission de crédit requise"
                            : PAYMENT_METHOD_LABELS[mode]
                        }
                        className={`py-2 px-2 rounded-lg text-xs font-semibold border transition-colors ${
                          disabled
                            ? "bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed"
                            : paymentMethod === mode
                            ? "bg-orange-600 text-white border-orange-600"
                            : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        {PAYMENT_METHOD_LABELS[mode]}
                      </button>
                    );
                  })}
                </div>

                {paymentMethod === "MIXTE" && (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">
                        Montant payé (FCFA)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={totals.grandTotal}
                        value={paidAmountInput}
                        onChange={(e) => setPaidAmountInput(e.target.value)}
                        placeholder="0"
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                      />
                    </div>
                    <div className="flex flex-col justify-end">
                      <div className="p-2 rounded-xl bg-red-50 text-red-700 text-xs font-semibold">
                        Reste à crédit : {formatFCFA(creditAmount)}
                      </div>
                    </div>
                  </div>
                )}

                {["WAVE", "ORANGE_MONEY", "MTN_MOMO", "MOOV_MONEY"].includes(
                  paymentMethod
                ) && (
                  <input
                    type="text"
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                    placeholder="Référence transaction Mobile Money (optionnel)"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
                  />
                )}

                <button
                  type="button"
                  disabled={submitting || cart.length === 0}
                  onClick={handleValidateSale}
                  className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-sm shadow-sm transition-colors"
                >
                  {submitting
                    ? "Enregistrement..."
                    : `Valider la vente • ${formatFCFA(totals.grandTotal)}`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal création rapide client */}
      {showQuickClient && (
        <div className="no-print fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleQuickCreateClient}
            className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 shadow-xl"
          >
            <h3 className="font-bold text-lg text-slate-900">
              Nouveau Client Rapide
            </h3>
            <div className="space-y-3 text-sm">
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Nom / Établissement *
                </label>
                <input
                  required
                  value={qcName}
                  onChange={(e) => setQcName(e.target.value)}
                  placeholder="ex: Maquis Chez Tantie"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Téléphone / WhatsApp *
                </label>
                <input
                  required
                  value={qcPhone}
                  onChange={(e) => setQcPhone(e.target.value)}
                  placeholder="+225 07 00 00 00 00"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Commune
                  </label>
                  <select
                    value={qcCommune}
                    onChange={(e) => setQcCommune(e.target.value)}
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
                    Profil tarifaire
                  </label>
                  <select
                    value={qcType}
                    onChange={(e) => setQcType(e.target.value as ClientType)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    {Object.entries(CLIENT_TYPE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Plafond de crédit (FCFA)
                </label>
                <input
                  type="number"
                  min={0}
                  value={qcCreditLimit}
                  onChange={(e) => setQcCreditLimit(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowQuickClient(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-sm"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={qcSaving}
                className="px-4 py-2 rounded-lg bg-orange-600 text-white text-sm font-semibold"
              >
                {qcSaving ? "Création..." : "Créer & Sélectionner"}
              </button>
            </div>
          </form>
        </div>
      )}

      {receiptSale && (
        <ReceiptModal
          sale={receiptSale}
          depotInfo={depotInfo}
          onClose={() => setReceiptSale(null)}
        />
      )}
    </div>
  );
}
