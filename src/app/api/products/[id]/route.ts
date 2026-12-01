import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";

const updateProductSchema = z.object({
  name: z.string().trim().min(2).optional(),
  brand: z.string().trim().min(1).optional(),
  category: z
    .enum([
      "BIERE",
      "SUCRERIE",
      "EAU_MINERALE",
      "VIN_SPIRITUEUX",
      "ENERGISANTE",
      "JUS",
      "AUTRE",
    ])
    .optional(),
  unitType: z.enum(["CASIER", "PACK", "UNITE", "CARTON"]).optional(),
  unitsPerPackage: z.number().int().positive().optional(),
  purchasePrice: z.number().int().min(0).optional(),
  wholesalePrice: z.number().int().min(0).optional(),
  semiWholesalePrice: z.number().int().min(0).optional(),
  retailPrice: z.number().int().min(0).optional(),
  minStockAlert: z.number().int().min(0).optional(),
  packagingTypeId: z.string().nullable().optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiSession("canManageStock");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateProductSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Données invalides." },
        { status: 400 }
      );
    }

    const updateData = { ...parsed.data };
    if (!auth.user.permissions.canViewPurchasesAndMargins) {
      delete updateData.purchasePrice;
    }

    const product = await prisma.product.update({
      where: { id },
      data: updateData,
      include: { packagingType: true },
    });

    return NextResponse.json({ product });
  } catch {
    return NextResponse.json(
      { error: "Erreur lors de la mise à jour du produit." },
      { status: 400 }
    );
  }
}
