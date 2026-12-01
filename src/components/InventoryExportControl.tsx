"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ChevronDown,
  FileDown,
  FileSpreadsheet,
  Printer,
  X,
} from "lucide-react";
import type { ProductCategory, UnitType } from "@prisma/client";
import {
  CATEGORY_LABELS,
  UNIT_TYPE_LABELS,
  formatDateFR,
  toDateKey,
} from "@/lib/format";

interface ExportProduct {
  id: string;
  sku: string;
  name: string;
  brand: string;
  category: ProductCategory;
  unitType: UnitType;
  unitsPerPackage: number;
  fullStock: number;
  isActive: boolean;
}

interface InventoryExportControlProps {
  depotInfo: {
    depotName: string;
    address: string;
    phone: string;
  };
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? "");
  if (str.includes(";") || str.includes('"') || str.includes("\n") || str.includes("\r")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function InventoryExportControl({
  depotInfo,
}: InventoryExportControlProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [products, setProducts] = useState<ExportProduct[]>([]);
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [mounted, setMounted] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (showPrintModal) {
      document.body.classList.add("print-inventory-active");
    } else {
      document.body.classList.remove("print-inventory-active");
    }
    return () => {
      document.body.classList.remove("print-inventory-active");
    };
  }, [showPrintModal]);

  async function fetchAllProducts(): Promise<ExportProduct[]> {
    setLoading(true);
    try {
      const res = await fetch("/api/products", { cache: "no-store" });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || "Impossible de charger la liste des produits.");
      }
      const data = await res.json();
      return (data.products || []) as ExportProduct[];
    } finally {
      setLoading(false);
    }
  }

  async function handleOpenPrintView() {
    setMenuOpen(false);
    try {
      const list = await fetchAllProducts();
      setProducts(list);
      setShowPrintModal(true);
    } catch (error) {
      alert(
        error instanceof Error
          ? error.message
          : "Erreur lors du chargement de la fiche d'inventaire."
      );
    }
  }

  async function handleExportCsv() {
    setMenuOpen(false);
    try {
      const list = await fetchAllProducts();
      const headers = [
        "Réf / Code",
        "Désignation du produit",
        "Catégorie / Conditionnement",
        "Stock théorique",
        "Stock physique",
        "Écart",
        "Observations (Casse / Avarie)",
      ];

      const rows = list.map((p) => [
        p.sku,
        p.name,
        `${CATEGORY_LABELS[p.category]} / ${UNIT_TYPE_LABELS[p.unitType]} (${p.unitsPerPackage})`,
        p.fullStock,
        "",
        "",
        "",
      ]);

      const csvContent =
        "\uFEFF" +
        [headers, ...rows]
          .map((row) => row.map((cell) => escapeCsvCell(cell)).join(";"))
          .join("\r\n");

      const blob = new Blob([csvContent], {
        type: "text/csv;charset=utf-8;",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `fiche-inventaire-${toDateKey(new Date())}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (error) {
      alert(
        error instanceof Error
          ? error.message
          : "Erreur lors de l'export CSV."
      );
    }
  }

  const todayFormatted = formatDateFR(new Date());

  return (
    <>
      <div ref={menuRef} className="relative inline-block">
        <button
          type="button"
          disabled={loading}
          onClick={() => setMenuOpen((prev) => !prev)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-semibold shadow-sm transition-colors"
        >
          <FileDown className="w-4 h-4" />
          <span>{loading ? "Chargement..." : "Exporter fiche d'inventaire"}</span>
          <ChevronDown className="w-4 h-4" />
        </button>

        {menuOpen && (
          <div className="absolute right-0 mt-2 w-72 rounded-xl bg-white border border-slate-200 shadow-xl z-40 overflow-hidden py-1">
            <button
              type="button"
              onClick={handleOpenPrintView}
              className="w-full px-4 py-3 text-left text-sm hover:bg-slate-50 flex items-start gap-3 transition-colors"
            >
              <Printer className="w-4 h-4 text-orange-600 mt-0.5 shrink-0" />
              <div>
                <div className="font-semibold text-slate-900">
                  Imprimer / PDF (Feuille de comptage)
                </div>
                <div className="text-xs text-slate-500">
                  Tableau vierge avec colonnes à remplir et signatures
                </div>
              </div>
            </button>
            <div className="border-t border-slate-100" />
            <button
              type="button"
              onClick={handleExportCsv}
              className="w-full px-4 py-3 text-left text-sm hover:bg-slate-50 flex items-start gap-3 transition-colors"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
              <div>
                <div className="font-semibold text-slate-900">
                  Exporter en Excel (CSV)
                </div>
                <div className="text-xs text-slate-500">
                  Fichier .csv UTF-8 BOM (séparateur ;)
                </div>
              </div>
            </button>
          </div>
        )}
      </div>

      {mounted &&
        showPrintModal &&
        createPortal(
          <div className="inventory-print-portal fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-5xl w-full overflow-hidden shadow-2xl">
              <div className="no-print flex items-center justify-between px-5 py-3.5 bg-slate-50 border-b border-slate-200">
                <div>
                  <h3 className="font-bold text-slate-900">
                    Feuille de comptage — Inventaire physique ({products.length}{" "}
                    produits)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Utilisez &laquo; Imprimer / Enregistrer en PDF &raquo; pour éditer la feuille
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Printer className="w-4 h-4" /> Imprimer / PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowPrintModal(false)}
                    className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-600"
                    aria-label="Fermer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="inventory-scroll-area p-6 bg-slate-100 max-h-[80vh] overflow-y-auto flex justify-center">
                <div className="inventory-sheet bg-white text-black w-full max-w-[210mm] p-8 border border-slate-300 shadow-sm text-xs space-y-5">
                  {/* En-tête du dépôt */}
                  <div className="flex items-start justify-between border-b-2 border-black pb-3">
                    <div>
                      <div className="text-base font-extrabold uppercase">
                        {depotInfo.depotName}
                      </div>
                      <div className="text-[11px] text-slate-700">
                        {depotInfo.address}
                      </div>
                      <div className="text-[11px] text-slate-700">
                        Tél : {depotInfo.phone}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-extrabold uppercase">
                        FEUILLE DE COMPTAGE INVENTAIRE
                      </div>
                      <div className="mt-1 font-semibold">
                        Date : {todayFormatted}
                      </div>
                      <div className="text-[11px] text-slate-600">
                        Total références : {products.length}
                      </div>
                    </div>
                  </div>

                  {/* Responsable inventaire */}
                  <div className="flex flex-wrap items-center justify-between gap-4 py-1 text-xs font-semibold">
                    <div>
                      Responsable inventaire : _________________________________________
                    </div>
                    <div>Heure début / fin : ______h______ / ______h______</div>
                  </div>

                  {/* Tableau complet des produits */}
                  <table className="w-full border-collapse border border-black text-[11px]">
                    <thead>
                      <tr className="bg-slate-100">
                        <th className="border border-black px-2 py-2 text-left w-24">
                          Réf / Code
                        </th>
                        <th className="border border-black px-2 py-2 text-left">
                          Désignation du produit
                        </th>
                        <th className="border border-black px-2 py-2 text-left w-40">
                          Catégorie / Conditionnement
                        </th>
                        <th className="border border-black px-2 py-2 text-center w-20">
                          Stock théorique
                        </th>
                        <th className="border border-black px-2 py-2 text-center w-24">
                          Stock physique
                        </th>
                        <th className="border border-black px-2 py-2 text-center w-20">
                          Écart
                        </th>
                        <th className="border border-black px-2 py-2 text-left w-44">
                          Observations (Casse / Avarie)
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {products.length === 0 ? (
                        <tr>
                          <td
                            colSpan={7}
                            className="border border-black px-3 py-6 text-center text-slate-500"
                          >
                            Aucun produit enregistré dans la base de données.
                          </td>
                        </tr>
                      ) : (
                        products.map((p) => (
                          <tr key={p.id}>
                            <td className="border border-black px-2 py-2 font-mono font-semibold">
                              {p.sku}
                            </td>
                            <td className="border border-black px-2 py-2 font-medium">
                              {p.name}
                            </td>
                            <td className="border border-black px-2 py-2">
                              {CATEGORY_LABELS[p.category]} /{" "}
                              {UNIT_TYPE_LABELS[p.unitType]} ({p.unitsPerPackage})
                            </td>
                            <td className="border border-black px-2 py-2 text-center font-bold">
                              {p.fullStock}
                            </td>
                            <td className="border border-black px-2 py-2 h-7" />
                            <td className="border border-black px-2 py-2 h-7" />
                            <td className="border border-black px-2 py-2 h-7" />
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>

                  {/* Zones de signatures en bas de page */}
                  <div className="grid grid-cols-2 gap-10 pt-6 text-center text-xs">
                    <div>
                      <div className="font-bold mb-12">Signature Magasinier</div>
                      <div className="border-t border-black pt-1.5 text-[11px] text-slate-700">
                        Nom &amp; Signature
                      </div>
                    </div>
                    <div>
                      <div className="font-bold mb-12">Signature Gérant</div>
                      <div className="border-t border-black pt-1.5 text-[11px] text-slate-700">
                        Cachet &amp; Signature
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
