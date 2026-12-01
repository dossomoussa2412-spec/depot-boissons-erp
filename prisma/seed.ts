import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import {
  ALL_PERMISSIONS,
  EMPTY_PERMISSIONS,
  getDefaultPermissionsForRole,
} from "../src/lib/permissions";

const prisma = new PrismaClient();

function toDateKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

async function main() {
  console.log("Début du seed de la base de données (Dépôt de Boissons Abidjan)...");

  // 1. Paramètres du dépôt
  await prisma.depotSetting.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      depotName: "Dépôt Ivoire Boissons",
      address: "Yopougon Zone Industrielle, Abidjan - Côte d'Ivoire",
      phone: "+225 07 08 11 22 33",
      rccm: "CI-ABJ-2026-B-10482",
      ccNumber: "2604589-K",
      receiptFooter:
        "Merci de votre confiance ! Vérifiez vos casiers et la monnaie avant de quitter le dépôt.",
      cnpsEmployeeRate: 6.3,
      standardWorkingDays: 26,
    },
  });

  // 2. Utilisateurs de démonstration
  const adminPasswordHash = await bcrypt.hash("Admin123!", 10);
  const cashierPasswordHash = await bcrypt.hash("Caisse123!", 10);
  const hrPasswordHash = await bcrypt.hash("Rh123456!", 10);
  const stockPasswordHash = await bcrypt.hash("Stock123!", 10);

  const adminUser = await prisma.user.upsert({
    where: { username: "admin" },
    update: {},
    create: {
      username: "admin",
      email: "admin@depot-abidjan.ci",
      fullName: "Konan Kouadio Serge",
      passwordHash: adminPasswordHash,
      role: "ADMIN",
      isActive: true,
      permissions: ALL_PERMISSIONS as unknown as object,
    },
  });

  const cashierUser = await prisma.user.upsert({
    where: { username: "caissier" },
    update: {},
    create: {
      username: "caissier",
      email: "caisse@depot-abidjan.ci",
      fullName: "Traoré Mariam",
      passwordHash: cashierPasswordHash,
      role: "CASHIER",
      isActive: true,
      permissions: getDefaultPermissionsForRole("CASHIER") as unknown as object,
    },
  });

  const rhUser = await prisma.user.upsert({
    where: { username: "rh" },
    update: {},
    create: {
      username: "rh",
      email: "rh@depot-abidjan.ci",
      fullName: "N'Guessan Adjoua Clarisse",
      passwordHash: hrPasswordHash,
      role: "HR_MANAGER",
      isActive: true,
      permissions: {
        ...EMPTY_PERMISSIONS,
        canAccessHR: true,
        canManagePayroll: true,
      },
    },
  });

  await prisma.user.upsert({
    where: { username: "stock" },
    update: {},
    create: {
      username: "stock",
      email: "stock@depot-abidjan.ci",
      fullName: "Bamba Ibrahim",
      passwordHash: stockPasswordHash,
      role: "STOCK_MANAGER",
      isActive: true,
      permissions: getDefaultPermissionsForRole("STOCK_MANAGER") as unknown as object,
    },
  });

  // 3. Types d'emballages (Casiers & Packs)
  const packagingDefs = [
    {
      code: "SOL-12",
      name: "Casier 12 Bouteilles 65cl (Solibra)",
      supplier: "SOLIBRA",
      isReturnable: true,
      unitsPerCrate: 12,
      depositPrice: 3000,
      bottleDepositPrice: 150,
      emptyInStock: 64,
      emptyOutside: 18,
      damagedCount: 2,
    },
    {
      code: "SOL-24",
      name: "Casier 24 Bouteilles 33cl/50cl (Solibra)",
      supplier: "SOLIBRA",
      isReturnable: true,
      unitsPerCrate: 24,
      depositPrice: 3600,
      bottleDepositPrice: 100,
      emptyInStock: 48,
      emptyOutside: 11,
      damagedCount: 1,
    },
    {
      code: "BRA-12",
      name: "Casier 12 Bouteilles 65cl (Brassivoire)",
      supplier: "BRASSIVOIRE",
      isReturnable: true,
      unitsPerCrate: 12,
      depositPrice: 3000,
      bottleDepositPrice: 150,
      emptyInStock: 38,
      emptyOutside: 8,
      damagedCount: 0,
    },
    {
      code: "BRA-24",
      name: "Casier 24 Bouteilles 33cl/50cl (Brassivoire)",
      supplier: "BRASSIVOIRE",
      isReturnable: true,
      unitsPerCrate: 24,
      depositPrice: 3600,
      bottleDepositPrice: 100,
      emptyInStock: 30,
      emptyOutside: 12,
      damagedCount: 0,
    },
    {
      code: "NON-CONS",
      name: "Pack / Carton (Non consigné)",
      supplier: "AUTRE",
      isReturnable: false,
      unitsPerCrate: 6,
      depositPrice: 0,
      bottleDepositPrice: 0,
      emptyInStock: 0,
      emptyOutside: 0,
      damagedCount: 0,
    },
  ];

  const packagingMap: Record<string, string> = {};
  for (const pkg of packagingDefs) {
    const record = await prisma.packagingType.upsert({
      where: { code: pkg.code },
      update: {},
      create: pkg,
    });
    packagingMap[pkg.code] = record.id;
  }

  // 4. Catalogue produits (marché d'Abidjan)
  const productsDefs = [
    {
      sku: "BOCK-65-12",
      name: "Bock Solibra 65cl (Casier 12)",
      brand: "Solibra",
      category: "BIERE" as const,
      unitType: "CASIER" as const,
      unitsPerPackage: 12,
      purchasePrice: 5400,
      wholesalePrice: 6000,
      semiWholesalePrice: 6300,
      retailPrice: 6600,
      fullStock: 125,
      minStockAlert: 20,
      packagingCode: "SOL-12",
    },
    {
      sku: "FLAG-65-12",
      name: "Flag Spéciale 65cl (Casier 12)",
      brand: "Solibra",
      category: "BIERE" as const,
      unitType: "CASIER" as const,
      unitsPerPackage: 12,
      purchasePrice: 6200,
      wholesalePrice: 6800,
      semiWholesalePrice: 7200,
      retailPrice: 7500,
      fullStock: 88,
      minStockAlert: 15,
      packagingCode: "SOL-12",
    },
    {
      sku: "CASTEL-65-12",
      name: "Castel Beer 65cl (Casier 12)",
      brand: "Solibra",
      category: "BIERE" as const,
      unitType: "CASIER" as const,
      unitsPerPackage: 12,
      purchasePrice: 6400,
      wholesalePrice: 7000,
      semiWholesalePrice: 7300,
      retailPrice: 7800,
      fullStock: 72,
      minStockAlert: 15,
      packagingCode: "SOL-12",
    },
    {
      sku: "BEAUFORT-50-24",
      name: "Beaufort Lager 50cl (Casier 24)",
      brand: "Solibra",
      category: "BIERE" as const,
      unitType: "CASIER" as const,
      unitsPerPackage: 24,
      purchasePrice: 10200,
      wholesalePrice: 11000,
      semiWholesalePrice: 11500,
      retailPrice: 12000,
      fullStock: 60,
      minStockAlert: 12,
      packagingCode: "SOL-24",
    },
    {
      sku: "IVOIRE-65-12",
      name: "Ivoire Spéciale 65cl (Casier 12)",
      brand: "Brassivoire",
      category: "BIERE" as const,
      unitType: "CASIER" as const,
      unitsPerPackage: 12,
      purchasePrice: 5500,
      wholesalePrice: 6100,
      semiWholesalePrice: 6400,
      retailPrice: 6800,
      fullStock: 92,
      minStockAlert: 15,
      packagingCode: "BRA-12",
    },
    {
      sku: "HEINEKEN-33-24",
      name: "Heineken 33cl (Casier 24)",
      brand: "Brassivoire",
      category: "BIERE" as const,
      unitType: "CASIER" as const,
      unitsPerPackage: 24,
      purchasePrice: 13800,
      wholesalePrice: 14800,
      semiWholesalePrice: 15500,
      retailPrice: 16500,
      fullStock: 42,
      minStockAlert: 10,
      packagingCode: "BRA-24",
    },
    {
      sku: "GUINNESS-33-24",
      name: "Guinness Smooth 33cl (Casier 24)",
      brand: "Solibra",
      category: "BIERE" as const,
      unitType: "CASIER" as const,
      unitsPerPackage: 24,
      purchasePrice: 12500,
      wholesalePrice: 13500,
      semiWholesalePrice: 14000,
      retailPrice: 14800,
      fullStock: 35,
      minStockAlert: 10,
      packagingCode: "SOL-24",
    },
    {
      sku: "COCA-33-24",
      name: "Coca-Cola 33cl (Casier 24)",
      brand: "Solibra",
      category: "SUCRERIE" as const,
      unitType: "CASIER" as const,
      unitsPerPackage: 24,
      purchasePrice: 6600,
      wholesalePrice: 7200,
      semiWholesalePrice: 7600,
      retailPrice: 8000,
      fullStock: 96,
      minStockAlert: 15,
      packagingCode: "SOL-24",
    },
    {
      sku: "YOUKI-33-24",
      name: "Youki Cocktail 33cl (Casier 24)",
      brand: "Solibra",
      category: "SUCRERIE" as const,
      unitType: "CASIER" as const,
      unitsPerPackage: 24,
      purchasePrice: 6300,
      wholesalePrice: 6900,
      semiWholesalePrice: 7300,
      retailPrice: 7800,
      fullStock: 84,
      minStockAlert: 15,
      packagingCode: "SOL-24",
    },
    {
      sku: "ORANGINA-33-24",
      name: "Orangina 33cl (Casier 24)",
      brand: "Solibra",
      category: "SUCRERIE" as const,
      unitType: "CASIER" as const,
      unitsPerPackage: 24,
      purchasePrice: 6800,
      wholesalePrice: 7400,
      semiWholesalePrice: 7800,
      retailPrice: 8200,
      fullStock: 7, // Stock bas volontaire pour démonstration
      minStockAlert: 12,
      packagingCode: "SOL-24",
    },
    {
      sku: "AWA-150-6",
      name: "Eau Minérale Awa 1.5L (Pack 6)",
      brand: "Awa",
      category: "EAU_MINERALE" as const,
      unitType: "PACK" as const,
      unitsPerPackage: 6,
      purchasePrice: 1650,
      wholesalePrice: 1900,
      semiWholesalePrice: 2100,
      retailPrice: 2400,
      fullStock: 160,
      minStockAlert: 25,
      packagingCode: "NON-CONS",
    },
    {
      sku: "CELESTE-150-6",
      name: "Eau Minérale Céleste 1.5L (Pack 6)",
      brand: "Céleste",
      category: "EAU_MINERALE" as const,
      unitType: "PACK" as const,
      unitsPerPackage: 6,
      purchasePrice: 1550,
      wholesalePrice: 1800,
      semiWholesalePrice: 2000,
      retailPrice: 2300,
      fullStock: 145,
      minStockAlert: 25,
      packagingCode: "NON-CONS",
    },
    {
      sku: "BARON-LESTAC-75",
      name: "Vin Baron de Lestac Bordeaux 75cl",
      brand: "Castel",
      category: "VIN_SPIRITUEUX" as const,
      unitType: "UNITE" as const,
      unitsPerPackage: 1,
      purchasePrice: 4200,
      wholesalePrice: 4800,
      semiWholesalePrice: 5200,
      retailPrice: 5800,
      fullStock: 26,
      minStockAlert: 6,
      packagingCode: "NON-CONS",
    },
    {
      sku: "JACK-DANIELS-70",
      name: "Whisky Jack Daniel's 70cl",
      brand: "Import",
      category: "VIN_SPIRITUEUX" as const,
      unitType: "UNITE" as const,
      unitsPerPackage: 1,
      purchasePrice: 17500,
      wholesalePrice: 19500,
      semiWholesalePrice: 20500,
      retailPrice: 22000,
      fullStock: 5, // Stock bas volontaire pour démonstration
      minStockAlert: 8,
      packagingCode: "NON-CONS",
    },
  ];

  const productMap: Record<string, string> = {};
  for (const prod of productsDefs) {
    const { packagingCode, ...rest } = prod;
    const record = await prisma.product.upsert({
      where: { sku: prod.sku },
      update: {},
      create: {
        ...rest,
        packagingTypeId: packagingMap[packagingCode],
      },
    });
    productMap[prod.sku] = record.id;
  }

  // 5. Clients Abidjanais
  const clientsDefs = [
    {
      code: "CLI-001",
      name: "Maquis Le Baron",
      phone: "+225 07 08 45 12 30",
      commune: "Yopougon",
      address: "Rue Princesse, face pharmacie",
      clientType: "MAQUIS_BAR" as const,
      creditLimit: 500000,
      financialBalance: 125000,
      notes: "Client fidèle, livraison chaque mardi et vendredi.",
      empties: [
        { code: "SOL-12", qty: 10 },
        { code: "SOL-24", qty: 5 },
      ],
    },
    {
      code: "CLI-002",
      name: "Espace Détente Zone 4",
      phone: "+225 05 55 89 10 22",
      commune: "Marcory",
      address: "Boulevard de Marseille, Zone 4",
      clientType: "MAQUIS_BAR" as const,
      creditLimit: 800000,
      financialBalance: 0,
      notes: "Règle principalement par Wave ou Orange Money.",
      empties: [
        { code: "BRA-12", qty: 4 },
        { code: "BRA-24", qty: 6 },
      ],
    },
    {
      code: "CLI-003",
      name: "Boutique Chez Moussa",
      phone: "+225 01 40 22 98 11",
      commune: "Abobo",
      address: "Carrefour Samaké",
      clientType: "REVENDEUR_BOUTIQUE" as const,
      creditLimit: 250000,
      financialBalance: 68000,
      notes: "Demi-gros, vient récupérer avec tricycle.",
      empties: [
        { code: "SOL-12", qty: 8 },
        { code: "BRA-12", qty: 4 },
      ],
    },
    {
      code: "CLI-004",
      name: "Cave & Dépôt Angré 8e Tranche",
      phone: "+225 07 79 34 56 00",
      commune: "Cocody",
      address: "Angré 8ème Tranche, près du marché",
      clientType: "REVENDEUR_BOUTIQUE" as const,
      creditLimit: 400000,
      financialBalance: 0,
      notes: "Achète souvent les bières premium et vins.",
      empties: [
        { code: "SOL-24", qty: 6 },
        { code: "BRA-24", qty: 6 },
      ],
    },
    {
      code: "CLI-005",
      name: "Comité Organisation Mariage Kouamé",
      phone: "+225 07 49 12 33 44",
      commune: "Koumassi",
      address: "Grand Carrefour Koumassi",
      clientType: "PARTICULIER_EVENEMENT" as const,
      creditLimit: 0,
      financialBalance: 0,
      notes: "Événement week-end, vides à retourner lundi.",
      empties: [],
    },
  ];

  const clientMap: Record<string, string> = {};
  for (const c of clientsDefs) {
    const { empties, ...clientData } = c;
    const client = await prisma.client.upsert({
      where: { code: c.code },
      update: {},
      create: clientData,
    });
    clientMap[c.code] = client.id;

    for (const emp of empties) {
      await prisma.clientPackagingBalance.upsert({
        where: {
          clientId_packagingTypeId: {
            clientId: client.id,
            packagingTypeId: packagingMap[emp.code],
          },
        },
        update: {},
        create: {
          clientId: client.id,
          packagingTypeId: packagingMap[emp.code],
          quantityOwed: emp.qty,
        },
      });
    }
  }

  // 6. Quelques ventes de démonstration du jour (si aucune vente n'existe encore)
  const existingSalesCount = await prisma.sale.count();
  if (existingSalesCount === 0) {
    const today = new Date();
    const datePart = today.toISOString().slice(0, 10).replace(/-/g, "");

    await prisma.sale.create({
      data: {
        receiptNumber: `VTE-${datePart}-0001`,
        clientId: clientMap["CLI-001"],
        pricingTier: "MAQUIS_BAR",
        liquidTotal: 128000,
        depositTotal: 0,
        discountTotal: 0,
        grandTotal: 128000,
        paidAmount: 128000,
        creditAmount: 0,
        paymentMethod: "WAVE",
        paymentRef: "WV-994821",
        status: "COMPLETED",
        cashierId: cashierUser.id,
        items: {
          create: [
            {
              productId: productMap["BOCK-65-12"],
              productName: "Bock Solibra 65cl (Casier 12)",
              quantity: 10,
              unitPrice: 6000,
              purchasePriceSnapshot: 5400,
              liquidSubtotal: 60000,
              packagingTypeId: packagingMap["SOL-12"],
              emptiesReturned: 10,
              unitDepositPrice: 3000,
              depositSubtotal: 0,
              emptiesDelta: 0,
            },
            {
              productId: productMap["FLAG-65-12"],
              productName: "Flag Spéciale 65cl (Casier 12)",
              quantity: 10,
              unitPrice: 6800,
              purchasePriceSnapshot: 6200,
              liquidSubtotal: 68000,
              packagingTypeId: packagingMap["SOL-12"],
              emptiesReturned: 10,
              unitDepositPrice: 3000,
              depositSubtotal: 0,
              emptiesDelta: 0,
            },
          ],
        },
      },
    });

    await prisma.sale.create({
      data: {
        receiptNumber: `VTE-${datePart}-0002`,
        clientId: clientMap["CLI-003"],
        pricingTier: "REVENDEUR_BOUTIQUE",
        liquidTotal: 67000,
        depositTotal: 9000,
        discountTotal: 0,
        grandTotal: 76000,
        paidAmount: 50000,
        creditAmount: 26000,
        paymentMethod: "ESPECES",
        status: "COMPLETED",
        cashierId: cashierUser.id,
        items: {
          create: [
            {
              productId: productMap["COCA-33-24"],
              productName: "Coca-Cola 33cl (Casier 24)",
              quantity: 5,
              unitPrice: 7600,
              purchasePriceSnapshot: 6600,
              liquidSubtotal: 38000,
              packagingTypeId: packagingMap["SOL-24"],
              emptiesReturned: 5,
              unitDepositPrice: 3600,
              depositSubtotal: 0,
              emptiesDelta: 0,
            },
            {
              productId: productMap["AWA-150-6"],
              productName: "Eau Minérale Awa 1.5L (Pack 6)",
              quantity: 10,
              unitPrice: 2100,
              purchasePriceSnapshot: 1650,
              liquidSubtotal: 21000,
              packagingTypeId: packagingMap["NON-CONS"],
              emptiesReturned: 0,
              unitDepositPrice: 0,
              depositSubtotal: 0,
              emptiesDelta: 0,
            },
            {
              productId: productMap["BOCK-65-12"],
              productName: "Bock Solibra 65cl (Casier 12)",
              quantity: 5,
              unitPrice: 6300,
              purchasePriceSnapshot: 5400,
              liquidSubtotal: 31500,
              packagingTypeId: packagingMap["SOL-12"],
              emptiesReturned: 2,
              unitDepositPrice: 3000,
              depositSubtotal: 9000,
              emptiesDelta: 3,
            },
          ],
        },
      },
    });
  }

  // 7. Employés RH, Contrats, Présences, Congés et Avances
  const now = new Date();
  const cddExpiringSoon = new Date(now.getTime() + 18 * 24 * 60 * 60 * 1000); // Expire dans 18 jours

  const employeesDefs = [
    {
      matricule: "EMP-001",
      firstName: "Kouadio Serge",
      lastName: "KONAN",
      phone: "+225 07 08 11 22 33",
      address: "Niangon Sud",
      commune: "Yopougon",
      position: "Gérant",
      hireDate: new Date("2022-03-01"),
      idDocumentNumber: "CI-004589210",
      cnpsNumber: "1902458712",
      emergencyContactName: "Konan Akissi (Épouse)",
      emergencyContactPhone: "+225 07 09 44 55 66",
      annualLeaveBalance: 24,
      status: "ACTIF" as const,
      userId: adminUser.id,
      contract: {
        contractType: "CDI" as const,
        startDate: new Date("2022-03-01"),
        endDate: null,
        baseSalary: 350000,
        transportAllowance: 30000,
        housingAllowance: 50000,
        mealAllowance: 0,
        status: "EN_COURS" as const,
      },
    },
    {
      matricule: "EMP-002",
      firstName: "Mariam",
      lastName: "TRAORÉ",
      phone: "+225 05 44 21 89 00",
      address: "Selmer",
      commune: "Yopougon",
      position: "Caissière",
      hireDate: new Date("2023-06-15"),
      idDocumentNumber: "CI-008912345",
      cnpsNumber: "1945781203",
      emergencyContactName: "Traoré Seydou",
      emergencyContactPhone: "+225 05 44 10 20 30",
      annualLeaveBalance: 21,
      status: "ACTIF" as const,
      userId: cashierUser.id,
      contract: {
        contractType: "CDI" as const,
        startDate: new Date("2023-06-15"),
        endDate: null,
        baseSalary: 140000,
        transportAllowance: 25000,
        housingAllowance: 0,
        mealAllowance: 15000,
        status: "EN_COURS" as const,
      },
    },
    {
      matricule: "EMP-003",
      firstName: "Ibrahim",
      lastName: "BAMBA",
      phone: "+225 01 02 33 44 55",
      address: "Maroc",
      commune: "Yopougon",
      position: "Magasinier",
      hireDate: new Date("2023-09-01"),
      idDocumentNumber: "CI-007741258",
      cnpsNumber: "1956231478",
      emergencyContactName: "Bamba Fatou",
      emergencyContactPhone: "+225 01 02 99 88 77",
      annualLeaveBalance: 18,
      status: "ACTIF" as const,
      userId: null,
      contract: {
        contractType: "CDI" as const,
        startDate: new Date("2023-09-01"),
        endDate: null,
        baseSalary: 130000,
        transportAllowance: 25000,
        housingAllowance: 0,
        mealAllowance: 15000,
        status: "EN_COURS" as const,
      },
    },
    {
      matricule: "EMP-004",
      firstName: "Yao Patrick",
      lastName: "KOUAKOU",
      phone: "+225 07 68 77 12 09",
      address: "Saguidiba",
      commune: "Abobo",
      position: "Chauffeur-Livreur",
      hireDate: new Date("2025-12-20"),
      idDocumentNumber: "CI-006123987",
      cnpsNumber: "1988124560",
      emergencyContactName: "Kouakou Jean",
      emergencyContactPhone: "+225 07 68 00 11 22",
      annualLeaveBalance: 15,
      status: "ACTIF" as const,
      userId: null,
      contract: {
        contractType: "CDD" as const,
        startDate: new Date("2025-12-20"),
        endDate: cddExpiringSoon,
        baseSalary: 125000,
        transportAllowance: 25000,
        housingAllowance: 0,
        mealAllowance: 20000,
        status: "EN_COURS" as const,
      },
    },
    {
      matricule: "EMP-005",
      firstName: "Lassina",
      lastName: "DIABATÉ",
      phone: "+225 05 99 88 12 34",
      address: "Ananeraie",
      commune: "Yopougon",
      position: "Livreur / Manutentionnaire",
      hireDate: new Date("2026-04-01"),
      idDocumentNumber: "CI-009874123",
      cnpsNumber: null,
      emergencyContactName: "Diabaté Mamadou",
      emergencyContactPhone: "+225 05 99 11 22 33",
      annualLeaveBalance: 12,
      status: "ACTIF" as const,
      userId: null,
      contract: {
        contractType: "JOURNALIER" as const,
        startDate: new Date("2026-04-01"),
        endDate: null,
        baseSalary: 5000, // 5 000 FCFA / jour travaillé
        transportAllowance: 20000,
        housingAllowance: 0,
        mealAllowance: 10000,
        status: "EN_COURS" as const,
      },
    },
    {
      matricule: "EMP-006",
      firstName: "Adjoua Clarisse",
      lastName: "N'GUESSAN",
      phone: "+225 07 15 62 48 90",
      address: "Riviera Palmeraie",
      commune: "Cocody",
      position: "Responsable RH",
      hireDate: new Date("2023-02-01"),
      idDocumentNumber: "CI-003365412",
      cnpsNumber: "1911223344",
      emergencyContactName: "N'Guessan Paul",
      emergencyContactPhone: "+225 07 15 00 00 11",
      annualLeaveBalance: 26,
      status: "ACTIF" as const,
      userId: rhUser.id,
      contract: {
        contractType: "CDI" as const,
        startDate: new Date("2023-02-01"),
        endDate: null,
        baseSalary: 240000,
        transportAllowance: 30000,
        housingAllowance: 25000,
        mealAllowance: 0,
        status: "EN_COURS" as const,
      },
    },
  ];

  const empMap: Record<string, string> = {};
  for (const e of employeesDefs) {
    const { contract, ...empData } = e;
    const emp = await prisma.employee.upsert({
      where: { matricule: e.matricule },
      update: {},
      create: empData,
    });
    empMap[e.matricule] = emp.id;

    const existingContracts = await prisma.contract.count({
      where: { employeeId: emp.id },
    });
    if (existingContracts === 0) {
      await prisma.contract.create({
        data: {
          employeeId: emp.id,
          ...contract,
        },
      });
    }
  }

  // Pointages du jour
  const todayKey = toDateKey(now);
  const attendanceSamples = [
    { matricule: "EMP-001", status: "PRESENT" as const, checkIn: "07:30", checkOut: "18:00" },
    { matricule: "EMP-002", status: "PRESENT" as const, checkIn: "07:45", checkOut: null },
    { matricule: "EMP-003", status: "PRESENT" as const, checkIn: "07:40", checkOut: null },
    { matricule: "EMP-004", status: "RETARD" as const, checkIn: "08:35", checkOut: null },
    { matricule: "EMP-005", status: "PRESENT" as const, checkIn: "07:50", checkOut: null },
    { matricule: "EMP-006", status: "PRESENT" as const, checkIn: "08:00", checkOut: null },
  ];

  for (const att of attendanceSamples) {
    await prisma.attendance.upsert({
      where: {
        employeeId_dateKey: {
          employeeId: empMap[att.matricule],
          dateKey: todayKey,
        },
      },
      update: {},
      create: {
        employeeId: empMap[att.matricule],
        date: new Date(todayKey + "T00:00:00.000Z"),
        dateKey: todayKey,
        status: att.status,
        checkInTime: att.checkIn,
        checkOutTime: att.checkOut,
        recordedById: rhUser.id,
      },
    });
  }

  // Demande de permission en attente
  const existingLeaves = await prisma.leaveOrPermission.count();
  if (existingLeaves === 0) {
    const nextWeek = new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000);
    const nextWeekEnd = new Date(now.getTime() + 6 * 24 * 60 * 60 * 1000);
    await prisma.leaveOrPermission.create({
      data: {
        employeeId: empMap["EMP-003"],
        category: "PERMISSION_ABSENCE",
        startDate: nextWeek,
        endDate: nextWeekEnd,
        daysCount: 2,
        reason: "Démarche administrative renouvellement CNI à Abidjan.",
        status: "EN_ATTENTE",
      },
    });
  }

  // Avance sur salaire du mois en cours
  const existingAdvances = await prisma.salaryAdvance.count();
  if (existingAdvances === 0) {
    await prisma.salaryAdvance.create({
      data: {
        employeeId: empMap["EMP-004"],
        amount: 25000,
        advanceDate: now,
        targetMonth: now.getMonth() + 1,
        targetYear: now.getFullYear(),
        paymentMethod: "ORANGE_MONEY",
        reason: "Acompte quinzaine",
        approvedById: adminUser.id,
      },
    });
  }

  console.log("Seed terminé avec succès !");
  console.log("Comptes de démonstration :");
  console.log("  - Admin / Gérant : admin / Admin123!");
  console.log("  - Caissier       : caissier / Caisse123!");
  console.log("  - Responsable RH : rh / Rh123456!");
  console.log("  - Stock          : stock / Stock123!");
}

main()
  .catch((e) => {
    console.error("Erreur pendant le seed :", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
