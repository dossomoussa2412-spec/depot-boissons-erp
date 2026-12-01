import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";

const productSchema = z.object({
  sku: z.string().trim().min(2, "Référence SKU requise"),
  name: z.string().trim().min(2, "Nom du produit requis"),
  brand: z.string().trim().min(1, "Marque requise"),
  category: z.enum([
    "BIERE",
    "SUCRERIE",
    "EAU_MINERALE",
    "VIN_SPIRITUEUX",
    "ENERGISANTE",
    "JUS",
    "AUTRE",
  ]),
  unitType: z.enum(["CASIER", "PACK", "UNITE", "CARTON"]),
  unitsPerPackage: z.number().int().positive(),
  purchasePrice: z.number().int().min(0).default(0),
  wholesalePrice: z.number().int().min(0),
  semiWholesalePrice: z.number().int().min(0),
  retailPrice: z.number().int().min(0),
  fullStock: z.number().int().min(0).default(0),
  minStockAlert: z.number().int().min(0).default(10),
  packagingTypeId: z.string().nullable().optional(),
});

export async function GET() {
  const auth = await requireApiSession("canManageStock");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const canSeePurchasePrice = auth.user.permissions.canViewPurchasesAndMargins;

  const [products, packagingTypes] = await Promise.all([
    prisma.product.findMany({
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
        isActive: true,
        packagingType: true,
      },
    }),
    prisma.packagingType.findMany({ orderBy: { name: "asc" } }),
  ]);

  return NextResponse.json({
    products,
    packagingTypes,
    canSeePurchasePrice,
  });
}

export async function POST(request: Request) {
  const auth = await requireApiSession("canManageStock");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const parsed = productSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Données produit invalides." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const product = await prisma.product.create({
      data: {
        ...data,
        purchasePrice: auth.user.permissions.canViewPurchasesAndMargins
          ? data.purchasePrice
          : 0,
        packagingTypeId: data.packagingTypeId || null,
      },
      include: { packagingType: true },
    });

    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    console.error("Create product error:", error);
    return NextResponse.json(
      { error: "Impossible de créer le produit (SKU déjà existant ?)." },
      { status: 400 }
    );
  }
}
