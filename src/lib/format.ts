import type {
  AttendanceStatus,
  BreakageReason,
  ClientType,
  ContractStatus,
  ContractType,
  EmployeeStatus,
  LeaveCategory,
  LeaveStatus,
  PaymentMethod,
  ProductCategory,
  UnitType,
} from "@prisma/client";

/**
 * Formate un montant entier en Franc CFA (ex: 150 000 FCFA) sans décimales.
 */
export function formatFCFA(amount: number | null | undefined): string {
  const val = Math.round(Number(amount ?? 0));
  const formatted = new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 0,
  })
    .format(val)
    .replace(/\u202f|\u00a0/g, " ");
  return `${formatted} FCFA`;
}

export function formatNumber(n: number | null | undefined): string {
  const val = Math.round(Number(n ?? 0));
  return new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 })
    .format(val)
    .replace(/\u202f|\u00a0/g, " ");
}

export function formatDateFR(date: Date | string | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("fr-CI", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
}

export function formatDateTimeFR(date: Date | string | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("fr-CI", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function toDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export const ABIDJAN_COMMUNES = [
  "Yopougon",
  "Cocody",
  "Abobo",
  "Marcory",
  "Koumassi",
  "Treichville",
  "Port-Bouët",
  "Adjamé",
  "Plateau",
  "Attécoubé",
  "Bingerville",
  "Anyama",
  "Songon",
  "Autre / Hors Abidjan",
] as const;

export const CLIENT_TYPE_LABELS: Record<ClientType, string> = {
  MAQUIS_BAR: "Maquis / Bar (Gros)",
  REVENDEUR_BOUTIQUE: "Revendeur / Boutique (Demi-Gros)",
  PARTICULIER_EVENEMENT: "Particulier / Événement (Détail)",
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  ESPECES: "Espèces (FCFA)",
  WAVE: "Wave",
  ORANGE_MONEY: "Orange Money",
  MTN_MOMO: "MTN MoMo",
  MOOV_MONEY: "Moov Money",
  CREDIT: "Crédit / Bon",
  MIXTE: "Mixte (Partiel + Crédit)",
};

export const CATEGORY_LABELS: Record<ProductCategory, string> = {
  BIERE: "Bière",
  SUCRERIE: "Sucrerie / Soda",
  EAU_MINERALE: "Eau Minérale",
  VIN_SPIRITUEUX: "Vin & Spiritueux",
  ENERGISANTE: "Boisson Énergisante",
  JUS: "Jus de fruits",
  AUTRE: "Autre",
};

export const UNIT_TYPE_LABELS: Record<UnitType, string> = {
  CASIER: "Casier",
  PACK: "Pack",
  UNITE: "Unité / Bouteille",
  CARTON: "Carton",
};

export const BREAKAGE_REASON_LABELS: Record<BreakageReason, string> = {
  CASSE_MANIPULATION: "Casse manipulation dépôt",
  CASSE_LIVRAISON: "Casse lors de la livraison",
  PEREMPTION_AVARIE: "Péremption / Produit avarié",
  PERTE_INVENTAIRE: "Écart d'inventaire",
  AUTRE: "Autre motif",
};

export const EMPLOYEE_STATUS_LABELS: Record<EmployeeStatus, string> = {
  ACTIF: "Actif",
  SUSPENDU: "Suspendu",
  SORTI: "Sorti",
};

export const CONTRACT_TYPE_LABELS: Record<ContractType, string> = {
  CDI: "CDI",
  CDD: "CDD",
  STAGE: "Stage",
  JOURNALIER: "Journalier / Prestataire",
};

export const CONTRACT_STATUS_LABELS: Record<ContractStatus, string> = {
  EN_COURS: "En cours",
  EXPIRE: "Expiré",
  RESILIE: "Résilié",
};

export const ATTENDANCE_STATUS_LABELS: Record<AttendanceStatus, string> = {
  PRESENT: "Présent",
  RETARD: "Retard",
  ABSENT_INJUSTIFIE: "Absent injustifié",
  ABSENT_JUSTIFIE: "Absent justifié",
  CONGE_PERMISSION: "En congé / Permission",
};

export const LEAVE_CATEGORY_LABELS: Record<LeaveCategory, string> = {
  CONGE_ANNUEL: "Congé annuel",
  CONGE_MALADIE: "Congé maladie",
  CONGE_MATERNITE: "Congé maternité",
  CONGE_SANS_SOLDE: "Congé sans solde",
  PERMISSION_ABSENCE: "Permission d'absence",
};

export const LEAVE_STATUS_LABELS: Record<LeaveStatus, string> = {
  EN_ATTENTE: "En attente",
  APPROUVE: "Approuvé",
  REFUSE: "Refusé",
};

export const MONTHS_FR = [
  "Janvier",
  "Février",
  "Mars",
  "Avril",
  "Mai",
  "Juin",
  "Juillet",
  "Août",
  "Septembre",
  "Octobre",
  "Novembre",
  "Décembre",
];
