import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";

const inventorySchema = z.object({
  targetType: z.enum(["PRODUCT", "PACKAGING"]),
  targetId: z.string().min(1),
  countedQty: z.number().int().min(0),
  note: z.string().trim().min(2, "Motif de l'ajustement requis"),
});

export async function POST(request: Request) {
  const auth = await requireApiSession("canManageStock");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const parsed = inventorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Données invalides." },
        { status: 400 }
      );
    }

    const { targetType, targetId, countedQty, note } = parsed.data;

    if (targetType === "PRODUCT") {
      const product = await prisma.product.findUnique({ where: { id: targetId } });
      if (!product) {
        return NextResponse.json({ error: "Produit introuvable." }, { status: 404 });
      }
      const diff = countedQty - product.fullStock;
      const updated = await prisma.product.update({
        where: { id: targetId },
        data: { fullStock: countedQty },
      });

      if (diff < 0) {
        await prisma.breakageReport.create({
          data: {
            productId: product.id,
            fullQtyBroken: Math.abs(diff),
            reason: "PERTE_INVENTAIRE",
            description: `Ajustement inventaire (${product.fullStock} -> ${countedQty}) : ${note}`,
            estimatedLoss: Math.abs(diff) * product.purchasePrice,
            reportedById: auth.user.id,
          },
        });
      }

      return NextResponse.json({ product: updated });
    } else {
      const pkg = await prisma.packagingType.findUnique({ where: { id: targetId } });
      if (!pkg) {
        return NextResponse.json({ error: "Emballage introuvable." }, { status: 404 });
      }
      const diff = countedQty - pkg.emptyInStock;
      const updated = await prisma.packagingType.update({
        where: { id: targetId },
        data: { emptyInStock: countedQty },
      });

      await prisma.packagingMovement.create({
        data: {
          packagingTypeId: pkg.id,
          movementType: "ADJUSTMENT",
          quantity: Math.abs(diff),
          deltaInStock: diff,
          deltaOutside: 0,
          userId: auth.user.id,
          note: `Inventaire physique (${pkg.emptyInStock} -> ${countedQty}) : ${note}`,
        },
      });

      return NextResponse.json({ packagingType: updated });
    }
  } catch {
    return NextResponse.json(
      { error: "Erreur lors de l'ajustement d'inventaire." },
      { status: 400 }
    );
  }
}
