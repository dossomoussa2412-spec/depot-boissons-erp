import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";

export async function GET() {
  const auth = await requireApiSession("canAccessPos");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const canSeePurchasePrice = auth.user.permissions.canViewPurchasesAndMargins;

  const [products, packagingTypes, clients, settings] = await Promise.all([
    prisma.product.findMany({
      where: { isActive: true },
      orderBy: [{ category: "asc" }, { name: "asc" }],
      select: {
        id: true,
        sku: true,
        name: true,
        brand: true,
        category: true,
        unitType: true,
        unitsPerPackage: true,
        purchasePrice: canSeePurchasePrice,
        wholesalePrice: true,
        semiWholesalePrice: true,
        retailPrice: true,
        fullStock: true,
        minStockAlert: true,
        packagingTypeId: true,
        packagingType: {
          select: {
            id: true,
            code: true,
            name: true,
            isReturnable: true,
            depositPrice: true,
            bottleDepositPrice: true,
            unitsPerCrate: true,
          },
        },
      },
    }),
    prisma.packagingType.findMany({
      orderBy: { name: "asc" },
    }),
    prisma.client.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      include: {
        packagingBalances: {
          where: { quantityOwed: { gt: 0 } },
          include: {
            packagingType: {
              select: { id: true, code: true, name: true },
            },
          },
        },
      },
    }),
    prisma.depotSetting.findUnique({ where: { id: "default" } }),
  ]);

  return NextResponse.json({
    products,
    packagingTypes,
    clients,
    settings,
    permissions: auth.user.permissions,
  });
}
