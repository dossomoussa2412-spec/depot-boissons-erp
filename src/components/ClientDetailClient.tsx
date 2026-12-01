"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Banknote,
  Check,
  Copy,
  Edit3,
  MessageSquare,
  PackageCheck,
  Phone,
  MapPin,
} from "lucide-react";
import type { ClientType, PaymentMethod } from "@prisma/client";
import {
  ABIDJAN_COMMUNES,
  CLIENT_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  formatDateTimeFR,
  formatFCFA,
} from "@/lib/format";

interface ClientDetailData {
  id: string;
  code: string;
  name: string;
  phone: string;
  commune: string;
  address?: string | null;
  clientType: ClientType;
  creditLimit: number;
  financialBalance: number;
  notes?: string | null;
  packagingBalances: Array<{
    id: string;
    quantityOwed: number;
    packagingType: {
      id: string;
      code: string;
      name: string;
      depositPrice: number;
    };
  }>;
  sales: Array<{
    id: string;
    receiptNumber: string;
    createdAt: string;
    grandTotal: number;
    paidAmount: number;
    creditAmount: number;
    paymentMethod: PaymentMethod;
    status: string;
    cashier: { fullName: string };
  }>;
  payments: Array<{
    id: string;
    createdAt: string;
    amount: number;
    paymentMethod: PaymentMethod;
    reference?: string | null;
    note?: string | null;
    receivedBy: { fullName: string };
  }>;
}

interface PackagingOption {
  id: string;
  code: string;
  name: string;
  depositPrice: number;
}

export function ClientDetailClient({
  clientId,
  depotName,
}: {
  clientId: string;
  depotName: string;
}) {
  const [client, setClient] = useState<ClientDetailData | null>(null);
  const [packagingTypes, setPackagingTypes] = useState<PackagingOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  // Modal acompte
  const [showPayment, setShowPayment] = useState(false);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<PaymentMethod>("ESPECES");
  const [payRef, setPayRef] = useState("");
  const [payNote, setPayNote] = useState("");

  // Modal restitution vides
  const [showReturn, setShowReturn] = useState(false);
  const [retPkgId, setRetPkgId] = useState("");
  const [retQty, setRetQty] = useState("1");
  const [retCreditBalance, setRetCreditBalance] = useState(false);
  const [retNote, setRetNote] = useState("");

  // Modal édition
  const [showEdit, setShowEdit] = useState(false);
  const [editForm, setEditForm] = useState({
    name: "",
    phone: "",
    commune: "",
    address: "",
    clientType: "MAQUIS_BAR" as ClientType,
    creditLimit: "0",
    notes: "",
  });

  async function load() {
    setLoading(true);
    try {
      const res = await fetch(`/api/clients/${clientId}`);
      if (res.ok) {
        const data = await res.json();
        setClient(data.client);
        setPackagingTypes(data.packagingTypes || []);
        if (data.packagingTypes?.length && !retPkgId) {
          setRetPkgId(data.packagingTypes[0].id);
        }
        setEditForm({
          name: data.client.name,
          phone: data.client.phone,
          commune: data.client.commune,
          address: data.client.address || "",
          clientType: data.client.clientType,
          creditLimit: String(data.client.creditLimit),
          notes: data.client.notes || "",
        });
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [clientId]);

  function buildWhatsAppSummary(): string {
    if (!client) return "";
    const lines = [
      `*${depotName} — Relevé Client*`,
      `Client : *${client.name}* (${client.commune})`,
      `Solde financier dû : *${formatFCFA(client.financialBalance)}*`,
    ];

    if (client.packagingBalances.length > 0) {
      lines.push(`Emballages vides à rendre :`);
      for (const b of client.packagingBalances) {
        lines.push(`  • ${b.quantityOwed} × ${b.packagingType.name}`);
      }
    } else {
      lines.push(`Emballages vides à rendre : Aucun`);
    }

    lines.push(
      `Merci pour votre fidélité ! Contactez-nous pour toute commande ou règlement (Wave / Orange Money / Espèces).`
    );
    return lines.join("\n");
  }

  async function handleCopyWhatsApp() {
    const text = buildWhatsAppSummary();
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  async function handlePaymentSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch(`/api/clients/${clientId}/payment`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        amount: Number(payAmount),
        paymentMethod: payMethod,
        reference: payRef || null,
        note: payNote || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || "Erreur lors de l'encaissement.");
      return;
    }
    setShowPayment(false);
    setPayAmount("");
    setPayRef("");
    setPayNote("");
    await load();
  }

  async function handleReturnSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch(`/api/clients/${clientId}/return-empties`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        packagingTypeId: retPkgId,
        quantity: Number(retQty),
        creditDepositToBalance: retCreditBalance,
        note: retNote || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || "Erreur lors de la restitution.");
      return;
    }
    setShowReturn(false);
    setRetQty("1");
    setRetNote("");
    await load();
  }

  async function handleEditSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch(`/api/clients/${clientId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...editForm,
        creditLimit: Number(editForm.creditLimit || 0),
      }),
    });
    if (!res.ok) {
      alert("Erreur lors de la mise à jour.");
      return;
    }
    setShowEdit(false);
    await load();
  }

  if (loading || !client) {
    return (
      <div className="py-12 text-center text-slate-400">
        Chargement de la fiche client...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <Link
            href="/clients"
            className="text-xs font-semibold text-slate-500 hover:text-orange-600 inline-flex items-center gap-1 mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Retour aux clients
          </Link>
          <h1 className="text-2xl font-bold text-slate-900">
            {client.name}{" "}
            <span className="text-sm font-normal text-slate-400">
              ({client.code})
            </span>
          </h1>
          <div className="flex flex-wrap items-center gap-3 text-sm text-slate-600 mt-1">
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-4 h-4 text-slate-400" />
              {client.commune} {client.address ? `— ${client.address}` : ""}
            </span>
            <span className="inline-flex items-center gap-1">
              <Phone className="w-4 h-4 text-slate-400" />
              {client.phone}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-xs font-semibold">
              {CLIENT_TYPE_LABELS[client.clientType]}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleCopyWhatsApp}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4" /> Récapitulatif copié !
              </>
            ) : (
              <>
                <MessageSquare className="w-4 h-4" /> Copier récap WhatsApp
              </>
            )}
          </button>
          <button
            onClick={() => setShowPayment(true)}
            className="px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm"
          >
            <Banknote className="w-4 h-4" /> Encaisser acompte
          </button>
          <button
            onClick={() => setShowReturn(true)}
            className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm"
          >
            <PackageCheck className="w-4 h-4" /> Restitution vides
          </button>
          <button
            onClick={() => setShowEdit(true)}
            className="px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1"
          >
            <Edit3 className="w-4 h-4" /> Modifier
          </button>
        </div>
      </div>

      {/* Cartes Situation */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            Solde Financier Dû
          </div>
          <div
            className={`text-2xl font-extrabold mt-1 ${
              client.financialBalance > 0 ? "text-red-600" : "text-emerald-700"
            }`}
          >
            {formatFCFA(client.financialBalance)}
          </div>
          <div className="text-xs text-slate-400 mt-1">
            Plafond autorisé : {formatFCFA(client.creditLimit)}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <div className="text-xs font-semibold text-slate-500 uppercase mb-2">
            Emballages Vides à Rendre
          </div>
          {client.packagingBalances.length === 0 ? (
            <div className="text-sm text-emerald-700 font-medium">
              Aucun emballage dû.
            </div>
          ) : (
            <div className="space-y-1">
              {client.packagingBalances.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between text-sm"
                >
                  <span className="text-slate-700">{b.packagingType.name}</span>
                  <span className="font-bold text-amber-700">
                    {b.quantityOwed}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-slate-900 text-slate-100 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-400 uppercase mb-2">
            <span>Aperçu message WhatsApp</span>
            <Copy className="w-3.5 h-3.5" />
          </div>
          <pre className="text-[11px] whitespace-pre-wrap font-sans text-slate-200 leading-relaxed">
            {buildWhatsAppSummary()}
          </pre>
        </div>
      </div>

      {/* Historique achats et paiements */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 font-bold text-slate-900">
            Historique des achats ({client.sales.length})
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-2.5 text-left">Reçu / Date</th>
                  <th className="px-4 py-2.5 text-right">Total</th>
                  <th className="px-4 py-2.5 text-right">Payé</th>
                  <th className="px-4 py-2.5 text-right">Crédit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {client.sales.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-slate-400">
                      Aucun achat enregistré.
                    </td>
                  </tr>
                ) : (
                  client.sales.map((s) => (
                    <tr key={s.id}>
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-slate-900">
                          {s.receiptNumber}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {formatDateTimeFR(s.createdAt)}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold">
                        {formatFCFA(s.grandTotal)}
                      </td>
                      <td className="px-4 py-2.5 text-right text-emerald-700">
                        {formatFCFA(s.paidAmount)}
                      </td>
                      <td className="px-4 py-2.5 text-right text-red-600 font-semibold">
                        {s.creditAmount > 0 ? formatFCFA(s.creditAmount) : "—"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 font-bold text-slate-900">
            Règlements &amp; Acomptes reçus ({client.payments.length})
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-2.5 text-left">Date</th>
                  <th className="px-4 py-2.5 text-left">Mode</th>
                  <th className="px-4 py-2.5 text-right">Montant</th>
                  <th className="px-4 py-2.5 text-left">Caissier</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {client.payments.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-slate-400">
                      Aucun acompte enregistré.
                    </td>
                  </tr>
                ) : (
                  client.payments.map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-2.5">
                        <div>{formatDateTimeFR(p.createdAt)}</div>
                        {p.note && (
                          <div className="text-[11px] text-slate-400">{p.note}</div>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        {PAYMENT_METHOD_LABELS[p.paymentMethod]}
                        {p.reference && (
                          <div className="text-[10px] text-slate-400">
                            Réf: {p.reference}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right font-bold text-emerald-700">
                        {formatFCFA(p.amount)}
                      </td>
                      <td className="px-4 py-2.5 text-slate-600">
                        {p.receivedBy.fullName}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Modal Acompte */}
      {showPayment && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handlePaymentSubmit}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <h3 className="font-bold text-lg text-slate-900">
              Encaisser un acompte client
            </h3>
            <div className="text-xs text-slate-500">
              Solde actuel dû :{" "}
              <strong className="text-red-600">
                {formatFCFA(client.financialBalance)}
              </strong>
            </div>
            <div className="space-y-3 text-sm">
              <div>
                <label className="block font-medium mb-1">Montant (FCFA) *</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Mode de paiement</label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="ESPECES">Espèces (FCFA)</option>
                  <option value="WAVE">Wave</option>
                  <option value="ORANGE_MONEY">Orange Money</option>
                  <option value="MTN_MOMO">MTN MoMo</option>
                  <option value="MOOV_MONEY">Moov Money</option>
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">
                  Référence Mobile Money (optionnel)
                </label>
                <input
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Observation</label>
                <input
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder="ex: Règlement partiel facture de mardi"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowPayment(false)}
                className="px-4 py-2 rounded-lg border text-sm"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-orange-600 text-white text-sm font-semibold"
              >
                Valider l&apos;encaissement
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Restitution de vides */}
      {showReturn && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleReturnSubmit}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <h3 className="font-bold text-lg text-slate-900">
              Restitution d&apos;emballages vides
            </h3>
            <div className="space-y-3 text-sm">
              <div>
                <label className="block font-medium mb-1">Type de casier *</label>
                <select
                  value={retPkgId}
                  onChange={(e) => setRetPkgId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  {packagingTypes.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (Consigne: {formatFCFA(p.depositPrice)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">
                  Quantité de vides rendus *
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={retQty}
                  onChange={(e) => setRetQty(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700 bg-slate-50 p-2.5 rounded-lg border">
                <input
                  type="checkbox"
                  checked={retCreditBalance}
                  onChange={(e) => setRetCreditBalance(e.target.checked)}
                />
                <span>
                  Déduire la valeur de la consigne du solde financier dû (si le client avait payé la consigne à crédit)
                </span>
              </label>
              <div>
                <label className="block font-medium mb-1">Note</label>
                <input
                  value={retNote}
                  onChange={(e) => setRetNote(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowReturn(false)}
                className="px-4 py-2 rounded-lg border text-sm"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold"
              >
                Enregistrer le retour
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Edition */}
      {showEdit && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleEditSubmit}
            className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl"
          >
            <h3 className="font-bold text-lg text-slate-900">
              Modifier la fiche client
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="sm:col-span-2">
                <label className="block font-medium mb-1">Nom / Établissement</label>
                <input
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Téléphone / WhatsApp</label>
                <input
                  required
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Commune</label>
                <select
                  value={editForm.commune}
                  onChange={(e) =>
                    setEditForm({ ...editForm, commune: e.target.value })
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
                <label className="block font-medium mb-1">Profil tarifaire</label>
                <select
                  value={editForm.clientType}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      clientType: e.target.value as ClientType,
                    })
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
                <label className="block font-medium mb-1">
                  Plafond de crédit (FCFA)
                </label>
                <input
                  type="number"
                  min={0}
                  value={editForm.creditLimit}
                  onChange={(e) =>
                    setEditForm({ ...editForm, creditLimit: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium mb-1">Adresse</label>
                <input
                  value={editForm.address}
                  onChange={(e) =>
                    setEditForm({ ...editForm, address: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowEdit(false)}
                className="px-4 py-2 rounded-lg border text-sm"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-orange-600 text-white text-sm font-semibold"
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
