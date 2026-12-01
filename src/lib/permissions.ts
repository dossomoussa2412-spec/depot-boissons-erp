import type { UserRole } from "@prisma/client";

export interface UserPermissions {
  canAccessPos: boolean;
  canManageClients: boolean;
  canGrantCredit: boolean;
  canManageStock: boolean;
  canViewPurchasesAndMargins: boolean;
  canCancelSales: boolean;
  canCloseCash: boolean;
  canAccessHR: boolean;
  canManagePayroll: boolean;
  canManageUsersAndSettings: boolean;
}

export type PermissionKey = keyof UserPermissions;

export const PERMISSION_DEFINITIONS: Array<{
  key: PermissionKey;
  label: string;
  description: string;
  category: "Commercial" | "Stock & Finance" | "RH & Paie" | "Administration";
}> = [
  {
    key: "canAccessPos",
    label: "Accès Caisse (POS) & Reçus",
    description: "Enregistrer des ventes rapides et imprimer des reçus (80 mm / A5).",
    category: "Commercial",
  },
  {
    key: "canManageClients",
    label: "Gestion des Clients & Encaissements",
    description: "Créer/modifier des fiches clients, encaisser des acomptes et restitutions de vides.",
    category: "Commercial",
  },
  {
    key: "canGrantCredit",
    label: "Accorder des Ventes à Crédit",
    description: "Autoriser la mise en créance / bon client lors d'une vente en caisse.",
    category: "Commercial",
  },
  {
    key: "canCancelSales",
    label: "Annulation / Suppression de Ventes",
    description: "Annuler une vente validée et réintégrer le stock.",
    category: "Commercial",
  },
  {
    key: "canCloseCash",
    label: "Clôture de Caisse (Z de caisse)",
    description: "Consulter les totaux journaliers et effectuer le Z de caisse.",
    category: "Stock & Finance",
  },
  {
    key: "canManageStock",
    label: "Stocks, Catalogue & Approvisionnements",
    description: "Gérer les produits, livraisons fournisseurs, emballages et déclarations de casse.",
    category: "Stock & Finance",
  },
  {
    key: "canViewPurchasesAndMargins",
    label: "Prix d'achat, Marges & Statistiques financières",
    description: "Voir les coûts d'achat fournisseurs, bénéfices nets et marges commerciales.",
    category: "Stock & Finance",
  },
  {
    key: "canAccessHR",
    label: "Module RH (Employés, Contrats, Présences, Congés)",
    description: "Gérer les dossiers du personnel, contrats, pointages et permissions d'absence.",
    category: "RH & Paie",
  },
  {
    key: "canManagePayroll",
    label: "Paie, Avances & Bulletins de Salaire",
    description: "Accorder des avances, calculer la paie mensuelle et imprimer les bulletins A4.",
    category: "RH & Paie",
  },
  {
    key: "canManageUsersAndSettings",
    label: "Utilisateurs, Permissions & Paramètres globaux",
    description: "Créer/modifier des comptes utilisateurs, réinitialiser les accès et configurer le dépôt.",
    category: "Administration",
  },
];

export const EMPTY_PERMISSIONS: UserPermissions = {
  canAccessPos: false,
  canManageClients: false,
  canGrantCredit: false,
  canManageStock: false,
  canViewPurchasesAndMargins: false,
  canCancelSales: false,
  canCloseCash: false,
  canAccessHR: false,
  canManagePayroll: false,
  canManageUsersAndSettings: false,
};

export const ALL_PERMISSIONS: UserPermissions = {
  canAccessPos: true,
  canManageClients: true,
  canGrantCredit: true,
  canManageStock: true,
  canViewPurchasesAndMargins: true,
  canCancelSales: true,
  canCloseCash: true,
  canAccessHR: true,
  canManagePayroll: true,
  canManageUsersAndSettings: true,
};

export function getDefaultPermissionsForRole(role: UserRole): UserPermissions {
  switch (role) {
    case "ADMIN":
      return { ...ALL_PERMISSIONS };
    case "HR_MANAGER":
      return {
        ...EMPTY_PERMISSIONS,
        canAccessHR: true,
        canManagePayroll: true,
      };
    case "STOCK_MANAGER":
      return {
        ...EMPTY_PERMISSIONS,
        canManageStock: true,
      };
    case "CASHIER":
    default:
      // Restriction stricte par défaut pour les caissiers
      return {
        ...EMPTY_PERMISSIONS,
        canAccessPos: true,
        canManageClients: true,
      };
  }
}

export function normalizePermissions(raw: unknown): UserPermissions {
  const result: UserPermissions = { ...EMPTY_PERMISSIONS };
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    const record = raw as Record<string, unknown>;
    for (const key of Object.keys(EMPTY_PERMISSIONS) as PermissionKey[]) {
      result[key] = record[key] === true;
    }
  }
  return result;
}

export function hasPermission(
  permissions: UserPermissions | null | undefined,
  key: PermissionKey
): boolean {
  if (!permissions) return false;
  return permissions[key] === true;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: "Administrateur / Gérant",
  HR_MANAGER: "Responsable RH",
  STOCK_MANAGER: "Gestionnaire de Stock",
  CASHIER: "Caissier",
};
