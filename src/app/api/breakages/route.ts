import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";

const breakageSchema = z.object({
  productId: z.string().nullable().optional(),
  packagingTypeId: z.string().nullable().optional(),
  fullQtyBroken: z.number().int().min(0).default(0),
  emptyQtyBroken: z.number().int().min(0).default(0),
  reason: z.enum([
    "CASSE_MANIPULATION",
    "CASSE_LIVRAISON",
    "PEREMPTION_AVARIE",
    "PERTE_INVENTAIRE",
    "AUTRE",
  ]),
  description: z.string().trim().min(3, "Veuillez décrire le motif de la casse/avarie."),
});

export async function GET() {
  const auth = await requireApiSession("canManageStock");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const reports = await prisma.breakageReport.findMany({
    take: 40,
    orderBy: { createdAt: "desc" },
    include: {
      product: { select: { name: true, sku: true } },
      packagingType: { select: { name: true, code: true } },
      reportedBy: { select: { fullName: true } },
    },
  });

  return NextResponse.json({ reports });
}

export async function POST(request: Request) {
  const auth = await requireApiSession("canManageStock");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const parsed = breakageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Déclaration invalide." },
        { status: 400 }
      );
    }

    const { productId, packagingTypeId, fullQtyBroken, emptyQtyBroken, reason, description } =
      parsed.data;

    if (fullQtyBroken === 0 && emptyQtyBroken === 0) {
      return NextResponse.json(
        { error: "Indiquez au moins une quantité cassée (pleine ou vide)." },
        { status: 400 }
      );
    }

    const report = await prisma.$transaction(async (tx) => {
      let estimatedLoss = 0;
      let resolvedPkgId = packagingTypeId || null;

      if (productId && fullQtyBroken > 0) {
        const product = await tx.product.findUnique({ where: { id: productId } });
        if (!product) throw new Error("Produit introuvable.");
        if (product.fullStock < fullQtyBroken) {
          throw new Error(
            `Stock plein insuffisant pour ${product.name} (actuel : ${product.fullStock}).`
          );
        }

        await tx.product.update({
          where: { id: product.id },
          data: { fullStock: { decrement: fullQtyBroken } },
        });
        estimatedLoss += product.purchasePrice * fullQtyBroken;
        if (!resolvedPkgId && product.packagingTypeId) {
          resolvedPkgId = product.packagingTypeId;
        }
      }

      if (resolvedPkgId && emptyQtyBroken > 0) {
        const pkg = await tx.packagingType.findUnique({
          where: { id: resolvedPkgId },
        });
        if (!pkg) throw new Error("Emballage introuvable.");
        if (pkg.emptyInStock < emptyQtyBroken) {
          throw new Error(
            `Stock vide insuffisant pour ${pkg.name} (actuel : ${pkg.emptyInStock}).`
          );
        }

        await tx.packagingType.update({
          where: { id: pkg.id },
          data: {
            emptyInStock: { decrement: emptyQtyBroken },
            damagedCount: { increment: emptyQtyBroken },
          },
        });
        estimatedLoss += pkg.depositPrice * emptyQtyBroken;

        await tx.packagingMovement.create({
          data: {
            packagingTypeId: pkg.id,
            movementType: "BREAKAGE",
            quantity: emptyQtyBroken,
            deltaInStock: -emptyQtyBroken,
            deltaOutside: 0,
            userId: auth.user.id,
            note: `Casse/Avarie : ${description}`,
          },
        });
      }

      return tx.breakageReport.create({
        data: {
          productId: productId || null,
          packagingTypeId: resolvedPkgId,
          fullQtyBroken,
          emptyQtyBroken,
          reason,
          description,
          estimatedLoss,
          reportedById: auth.user.id,
        },
        include: {
          product: { select: { name: true } },
          packagingType: { select: { name: true } },
        },
      });
    });

    return NextResponse.json({ report }, { status: 201 });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Erreur lors de la déclaration.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
