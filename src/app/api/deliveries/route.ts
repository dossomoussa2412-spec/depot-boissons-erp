import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";

const deliveryItemSchema = z.object({
  productId: z.string().min(1),
  quantityFull: z.number().int().positive("Quantité livrée > 0 requise"),
  unitPurchasePrice: z.number().int().min(0).optional(),
  emptiesExchanged: z.number().int().min(0).default(0),
});

const deliverySchema = z.object({
  supplierName: z.string().trim().min(2, "Nom du fournisseur requis"),
  notes: z.string().trim().max(300).nullable().optional(),
  items: z.array(deliveryItemSchema).min(1, "Ajoutez au moins un produit livré."),
});

export async function GET() {
  const auth = await requireApiSession("canManageStock");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const canSeeMargins = auth.user.permissions.canViewPurchasesAndMargins;

  const deliveries = await prisma.supplierDelivery.findMany({
    take: 30,
    orderBy: { deliveryDate: "desc" },
    include: {
      receivedBy: { select: { fullName: true } },
      items: {
        include: {
          product: { select: { id: true, name: true, sku: true } },
        },
      },
    },
  });

  const sanitized = canSeeMargins
    ? deliveries
    : deliveries.map((d) => ({
        ...d,
        totalPurchaseCost: 0,
        items: d.items.map((it) => ({ ...it, unitPurchasePrice: 0 })),
      }));

  return NextResponse.json({ deliveries: sanitized, canSeeMargins });
}

export async function POST(request: Request) {
  const auth = await requireApiSession("canManageStock");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const parsed = deliverySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Livraison invalide." },
        { status: 400 }
      );
    }

    const canSeeMargins = auth.user.permissions.canViewPurchasesAndMargins;

    const delivery = await prisma.$transaction(async (tx) => {
      let totalPurchaseCost = 0;
      const itemsToCreate: Array<{
        productId: string;
        quantityFull: number;
        unitPurchasePrice: number;
        emptiesExchanged: number;
      }> = [];

      for (const item of parsed.data.items) {
        const product = await tx.product.findUnique({
          where: { id: item.productId },
          include: { packagingType: true },
        });
        if (!product) throw new Error("Produit introuvable.");

        const priceToUse =
          canSeeMargins && item.unitPurchasePrice !== undefined
            ? item.unitPurchasePrice
            : product.purchasePrice;

        totalPurchaseCost += priceToUse * item.quantityFull;

        // Mise à jour stock plein et prix d'achat si autorisé
        await tx.product.update({
          where: { id: product.id },
          data: {
            fullStock: { increment: item.quantityFull },
            ...(canSeeMargins && item.unitPurchasePrice !== undefined
              ? { purchasePrice: item.unitPurchasePrice }
              : {}),
          },
        });

        // Sortie de vides échangés avec le fournisseur
        if (
          product.packagingType &&
          product.packagingType.isReturnable &&
          item.emptiesExchanged > 0
        ) {
          if (product.packagingType.emptyInStock < item.emptiesExchanged) {
            throw new Error(
              `Vides insuffisants en stock pour ${product.packagingType.name} (disponible : ${product.packagingType.emptyInStock}).`
            );
          }

          await tx.packagingType.update({
            where: { id: product.packagingType.id },
            data: { emptyInStock: { decrement: item.emptiesExchanged } },
          });

          await tx.packagingMovement.create({
            data: {
              packagingTypeId: product.packagingType.id,
              movementType: "SUPPLIER_OUT",
              quantity: item.emptiesExchanged,
              deltaInStock: -item.emptiesExchanged,
              deltaOutside: 0,
              userId: auth.user.id,
              note: `Échange livraison fournisseur ${parsed.data.supplierName} (${product.name})`,
            },
          });
        }

        itemsToCreate.push({
          productId: product.id,
          quantityFull: item.quantityFull,
          unitPurchasePrice: priceToUse,
          emptiesExchanged: item.emptiesExchanged,
        });
      }

      const now = new Date();
      const ref = `LIV-${now.toISOString().slice(0, 10).replace(/-/g, "")}-${Math.floor(100 + Math.random() * 899)}`;

      return tx.supplierDelivery.create({
        data: {
          reference: ref,
          supplierName: parsed.data.supplierName,
          totalPurchaseCost,
          notes: parsed.data.notes || null,
          receivedById: auth.user.id,
          items: { create: itemsToCreate },
        },
        include: {
          items: { include: { product: { select: { name: true } } } },
        },
      });
    });

    return NextResponse.json({ delivery }, { status: 201 });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Erreur d'enregistrement.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
