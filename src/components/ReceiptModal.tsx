"use client";

import React, { useState } from "react";
import { Printer, X, FileText, Receipt } from "lucide-react";
import {
  CLIENT_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  formatDateTimeFR,
  formatFCFA,
} from "@/lib/format";
import type { ClientType, PaymentMethod } from "@prisma/client";

export interface ReceiptSale {
  id: string;
  receiptNumber: string;
  createdAt: string | Date;
  pricingTier: ClientType;
  liquidTotal: number;
  depositTotal: number;
  discountTotal: number;
  grandTotal: number;
  paidAmount: number;
  creditAmount: number;
  paymentMethod: PaymentMethod;
  paymentRef?: string | null;
  walkInName?: string | null;
  client?: {
    name: string;
    phone?: string | null;
    commune?: string | null;
  } | null;
  cashier?: {
    fullName: string;
  } | null;
  items: Array<{
    id: string;
    productName: string;
    quantity: number;
    unitPrice: number;
    liquidSubtotal: number;
    emptiesReturned: number;
    depositSubtotal: number;
    emptiesDelta: number;
  }>;
}

interface ReceiptModalProps {
  sale: ReceiptSale;
  depotInfo: {
    depotName: string;
    address: string;
    phone: string;
    receiptFooter: string;
  };
  onClose: () => void;
}

export function ReceiptModal({ sale, depotInfo, onClose }: ReceiptModalProps) {
  const [format, setFormat] = useState<"80mm" | "A5">("80mm");

  function handlePrint() {
    window.print();
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden">
        <div className="no-print flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2">
            <Receipt className="w-5 h-5 text-orange-600" />
            <h3 className="font-bold text-slate-900">
              Reçu {sale.receiptNumber}
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex rounded-lg border border-slate-300 overflow-hidden bg-white text-xs font-medium">
              <button
                onClick={() => setFormat("80mm")}
                className={`px-3 py-1.5 flex items-center gap-1 ${
                  format === "80mm"
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <Receipt className="w-3.5 h-3.5" /> Ticket 80 mm
              </button>
              <button
                onClick={() => setFormat("A5")}
                className={`px-3 py-1.5 flex items-center gap-1 ${
                  format === "A5"
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <FileText className="w-3.5 h-3.5" /> Format A5
              </button>
            </div>
            <button
              onClick={handlePrint}
              className="px-3.5 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4" /> Imprimer
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-500"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 bg-slate-100 flex justify-center max-h-[75vh] overflow-y-auto">
          <div
            className={`bg-white text-slate-900 border border-slate-200 shadow-sm ${
              format === "80mm"
                ? "print-ticket-80mm w-[300px] p-4 font-mono text-xs"
                : "print-a5 w-full max-w-[540px] p-6 text-sm"
            }`}
          >
            <div className="text-center border-b border-dashed border-slate-400 pb-3 mb-3">
              <div className="font-bold text-base uppercase">
                {depotInfo.depotName}
              </div>
              <div className="text-[11px] text-slate-600">{depotInfo.address}</div>
              <div className="text-[11px] text-slate-600">Tél : {depotInfo.phone}</div>
            </div>

            <div className="space-y-1 text-[11px] border-b border-dashed border-slate-400 pb-2.5 mb-3">
              <div className="flex justify-between">
                <span>N° Reçu :</span>
                <span className="font-bold">{sale.receiptNumber}</span>
              </div>
              <div className="flex justify-between">
                <span>Date :</span>
                <span>{formatDateTimeFR(sale.createdAt)}</span>
              </div>
              <div className="flex justify-between">
                <span>Client :</span>
                <span className="font-semibold">
                  {sale.client?.name || sale.walkInName || "Client Comptoir"}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Tarif :</span>
                <span>{CLIENT_TYPE_LABELS[sale.pricingTier]}</span>
              </div>
              <div className="flex justify-between">
                <span>Caissier :</span>
                <span>{sale.cashier?.fullName || "—"}</span>
              </div>
            </div>

            <table className="w-full text-[11px] mb-3">
              <thead>
                <tr className="border-b border-slate-400 text-left">
                  <th className="py-1">Produit</th>
                  <th className="py-1 text-right">Qté</th>
                  <th className="py-1 text-right">Vides</th>
                  <th className="py-1 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dashed divide-slate-200">
                {sale.items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-1.5 pr-1">
                      <div className="font-medium">{item.productName}</div>
                      <div className="text-[10px] text-slate-500">
                        PU : {formatFCFA(item.unitPrice)}
                        {item.depositSubtotal !== 0 &&
                          ` | Consigne : ${formatFCFA(item.depositSubtotal)}`}
                      </div>
                    </td>
                    <td className="py-1.5 text-right align-top">{item.quantity}</td>
                    <td className="py-1.5 text-right align-top">
                      {item.emptiesReturned}
                    </td>
                    <td className="py-1.5 text-right align-top font-semibold">
                      {formatFCFA(item.liquidSubtotal + item.depositSubtotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="border-t border-dashed border-slate-400 pt-2.5 space-y-1 text-[11px]">
              <div className="flex justify-between">
                <span>Sous-total Liquide :</span>
                <span>{formatFCFA(sale.liquidTotal)}</span>
              </div>
              <div className="flex justify-between">
                <span>Consigne Emballages :</span>
                <span>{formatFCFA(sale.depositTotal)}</span>
              </div>
              {sale.discountTotal > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Remise :</span>
                  <span>-{formatFCFA(sale.discountTotal)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-sm border-t border-slate-400 pt-1.5 mt-1">
                <span>TOTAL À PAYER :</span>
                <span>{formatFCFA(sale.grandTotal)}</span>
              </div>
              <div className="flex justify-between pt-1">
                <span>Mode ({PAYMENT_METHOD_LABELS[sale.paymentMethod]}) :</span>
                <span className="font-semibold">{formatFCFA(sale.paidAmount)}</span>
              </div>
              {sale.creditAmount > 0 && (
                <div className="flex justify-between text-red-700 font-bold">
                  <span>Reste à crédit :</span>
                  <span>{formatFCFA(sale.creditAmount)}</span>
                </div>
              )}
              {sale.paymentRef && (
                <div className="flex justify-between text-[10px] text-slate-500">
                  <span>Réf. transaction :</span>
                  <span>{sale.paymentRef}</span>
                </div>
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-dashed border-slate-400 text-center text-[10px] text-slate-600">
              {depotInfo.receiptFooter}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
