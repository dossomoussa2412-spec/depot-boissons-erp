import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";
import type { ClientType, PaymentMethod } from "@prisma/client";

const saleItemInputSchema = z.object({
  productId: z.string().min(1),
  quantity: z.number().int().positive("La quantité doit être supérieure à 0"),
  emptiesReturned: z.number().int().min(0).default(0),
});

const createSaleSchema = z.object({
  clientId: z.string().nullable().optional(),
  walkInName: z.string().trim().max(120).nullable().optional(),
  pricingTier: z.enum([
    "MAQUIS_BAR",
    "REVENDEUR_BOUTIQUE",
    "PARTICULIER_EVENEMENT",
  ]),
  paymentMethod: z.enum([
    "ESPECES",
    "WAVE",
    "ORANGE_MONEY",
    "MTN_MOMO",
    "MOOV_MONEY",
    "CREDIT",
    "MIXTE",
  ]),
  paymentRef: z.string().trim().max(80).nullable().optional(),
  paidAmount: z.number().int().min(0),
  discountTotal: z.number().int().min(0).default(0),
  loanEmptiesWithoutDeposit: z.boolean().default(false),
  notes: z.string().trim().max(300).nullable().optional(),
  items: z.array(saleItemInputSchema).min(1, "Ajoutez au moins un produit au panier."),
});

function getPriceByTier(
  product: {
    wholesalePrice: number;
    semiWholesalePrice: number;
    retailPrice: number;
  },
  tier: ClientType
): number {
  switch (tier) {
    case "MAQUIS_BAR":
      return product.wholesalePrice;
    case "REVENDEUR_BOUTIQUE":
      return product.semiWholesalePrice;
    case "PARTICULIER_EVENEMENT":
    default:
      return product.retailPrice;
  }
}

export async function GET(request: Request) {
  const auth = await requireApiSession("canAccessPos");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const limit = Math.min(Number(searchParams.get("limit") || 30), 100);

  const sales = await prisma.sale.findMany({
    take: limit,
    orderBy: { createdAt: "desc" },
    include: {
      client: { select: { id: true, code: true, name: true, phone: true, commune: true } },
      cashier: { select: { id: true, fullName: true } },
      items: true,
    },
  });

  return NextResponse.json({ sales });
}

export async function POST(request: Request) {
  const auth = await requireApiSession("canAccessPos");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const parsed = createSaleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Données de vente invalides." },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const productIds = input.items.map((i) => i.productId);

    const result = await prisma.$transaction(async (tx) => {
      const products = await tx.product.findMany({
        where: { id: { in: productIds }, isActive: true },
        include: { packagingType: true },
      });

      const productMap = new Map(products.map((p) => [p.id, p]));

      let client = null;
      if (input.clientId) {
        client = await tx.client.findUnique({ where: { id: input.clientId } });
        if (!client || !client.isActive) {
          throw new Error("Client introuvable ou inactif.");
        }
      }

      if (input.loanEmptiesWithoutDeposit && !client) {
        throw new Error(
          "Le prêt d'emballages sans consigne nécessite de sélectionner un client enregistré."
        );
      }

      let liquidTotal = 0;
      let depositTotal = 0;

      const preparedItems: Array<{
        productId: string;
        productName: string;
        quantity: number;
        unitPrice: number;
        purchasePriceSnapshot: number;
        liquidSubtotal: number;
        packagingTypeId: string | null;
        emptiesReturned: number;
        unitDepositPrice: number;
        depositSubtotal: number;
        emptiesDelta: number;
        isReturnable: boolean;
      }> = [];

      // Agrégation par produit si doublon dans le panier
      const qtyByProduct = new Map<string, number>();
      for (const item of input.items) {
        qtyByProduct.set(
          item.productId,
          (qtyByProduct.get(item.productId) || 0) + item.quantity
        );
      }

      for (const [pid, totalQty] of qtyByProduct.entries()) {
        const product = productMap.get(pid);
        if (!product) {
          throw new Error("Un produit sélectionné est introuvable.");
        }
        if (product.fullStock < totalQty) {
          throw new Error(
            `Stock insuffisant pour "${product.name}" (disponible : ${product.fullStock}, demandé : ${totalQty}).`
          );
        }
      }

      for (const item of input.items) {
        const product = productMap.get(item.productId)!;
        const unitPrice = getPriceByTier(product, input.pricingTier);
        const liquidSubtotal = unitPrice * item.quantity;
        liquidTotal += liquidSubtotal;

        const pkg = product.packagingType;
        const isReturnable = Boolean(pkg && pkg.isReturnable);
        const emptiesReturned = isReturnable ? item.emptiesReturned : 0;
        const emptiesDelta = isReturnable ? item.quantity - emptiesReturned : 0;
        const unitDepositPrice = isReturnable && pkg ? pkg.depositPrice : 0;

        let depositSubtotal = 0;
        if (isReturnable) {
          if (input.loanEmptiesWithoutDeposit && emptiesDelta > 0) {
            // Prêt d'emballages : pas de consigne facturée maintenant, porté en vides dus
            depositSubtotal = 0;
          } else {
            depositSubtotal = emptiesDelta * unitDepositPrice;
          }
        }
        depositTotal += depositSubtotal;

        preparedItems.push({
          productId: product.id,
          productName: product.name,
          quantity: item.quantity,
          unitPrice,
          purchasePriceSnapshot: product.purchasePrice,
          liquidSubtotal,
          packagingTypeId: pkg?.id ?? null,
          emptiesReturned,
          unitDepositPrice,
          depositSubtotal,
          emptiesDelta,
          isReturnable,
        });
      }

      const grandTotal = Math.max(0, liquidTotal + depositTotal - input.discountTotal);
      let paidAmount = Math.min(input.paidAmount, grandTotal);
      let paymentMethod: PaymentMethod = input.paymentMethod;

      if (paymentMethod === "CREDIT") {
        paidAmount = 0;
      }

      const creditAmount = Math.max(0, grandTotal - paidAmount);
      if (creditAmount > 0 && paidAmount > 0 && paymentMethod !== "MIXTE") {
        paymentMethod = "MIXTE";
      }

      // Vérification stricte côté serveur de la permission de crédit et du plafond
      if (creditAmount > 0) {
        if (!auth.user.permissions.canGrantCredit) {
          throw new Error(
            "FORBIDDEN_CREDIT: Vous n'avez pas l'autorisation d'accorder des ventes à crédit."
          );
        }
        if (!client) {
          throw new Error(
            "Une vente à crédit (ou partiellement payée) nécessite un client enregistré."
          );
        }
        const projectedBalance = client.financialBalance + creditAmount;
        if (projectedBalance > client.creditLimit) {
          throw new Error(
            `Plafond de crédit dépassé pour ${client.name} (Plafond : ${client.creditLimit} FCFA, Solde projeté : ${projectedBalance} FCFA).`
          );
        }
      }

      // Génération numéro de reçu unique
      const now = new Date();
      const dateCode = now.toISOString().slice(0, 10).replace(/-/g, "");
      const todayStart = new Date(now);
      todayStart.setHours(0, 0, 0, 0);
      const countToday = await tx.sale.count({
        where: { createdAt: { gte: todayStart } },
      });
      const receiptNumber = `VTE-${dateCode}-${String(countToday + 1).padStart(4, "0")}-${Math.floor(10 + Math.random() * 89)}`;

      const sale = await tx.sale.create({
        data: {
          receiptNumber,
          clientId: client?.id ?? null,
          walkInName: !client ? input.walkInName || "Client Comptoir" : null,
          pricingTier: input.pricingTier,
          liquidTotal,
          depositTotal,
          discountTotal: input.discountTotal,
          grandTotal,
          paidAmount,
          creditAmount,
          paymentMethod,
          paymentRef: input.paymentRef || null,
          notes: input.notes || null,
          cashierId: auth.user.id,
          items: {
            create: preparedItems.map(({ isReturnable: _ignore, ...rest }) => rest),
          },
        },
        include: {
          client: true,
          cashier: { select: { id: true, fullName: true } },
          items: true,
        },
      });

      // Mise à jour stocks produits & mouvements d'emballages
      for (const item of preparedItems) {
        await tx.product.update({
          where: { id: item.productId },
          data: { fullStock: { decrement: item.quantity } },
        });

        if (item.isReturnable && item.packagingTypeId) {
          await tx.packagingType.update({
            where: { id: item.packagingTypeId },
            data: {
              emptyInStock: { increment: item.emptiesReturned },
              emptyOutside: { increment: item.emptiesDelta },
            },
          });

          if (item.emptiesReturned > 0 || item.emptiesDelta !== 0) {
            await tx.packagingMovement.create({
              data: {
                packagingTypeId: item.packagingTypeId,
                movementType: item.emptiesDelta >= 0 ? "SALE_OUT" : "SALE_RETURN",
                quantity: Math.abs(item.emptiesDelta) || item.emptiesReturned,
                deltaInStock: item.emptiesReturned,
                deltaOutside: item.emptiesDelta,
                clientId: client?.id ?? null,
                saleId: sale.id,
                userId: auth.user.id,
                note: `Vente ${sale.receiptNumber} (${item.productName})`,
              },
            });
          }

          // Mise à jour solde de vides du client si prêt d'emballages ou retour excédentaire
          if (client && (input.loanEmptiesWithoutDeposit || item.emptiesDelta < 0)) {
            const existingBalance = await tx.clientPackagingBalance.findUnique({
              where: {
                clientId_packagingTypeId: {
                  clientId: client.id,
                  packagingTypeId: item.packagingTypeId,
                },
              },
            });
            const currentOwed = existingBalance?.quantityOwed ?? 0;
            const nextOwed = Math.max(0, currentOwed + item.emptiesDelta);
            await tx.clientPackagingBalance.upsert({
              where: {
                clientId_packagingTypeId: {
                  clientId: client.id,
                  packagingTypeId: item.packagingTypeId,
                },
              },
              update: { quantityOwed: nextOwed },
              create: {
                clientId: client.id,
                packagingTypeId: item.packagingTypeId,
                quantityOwed: nextOwed,
              },
            });
          }
        }
      }

      // Mise à jour solde financier du client si crédit
      if (client && creditAmount > 0) {
        await tx.client.update({
          where: { id: client.id },
          data: { financialBalance: { increment: creditAmount } },
        });
      }

      return sale;
    });

    return NextResponse.json({ sale: result }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur lors de l'enregistrement de la vente.";
    if (message.startsWith("FORBIDDEN_CREDIT:")) {
      return NextResponse.json(
        { error: message.replace("FORBIDDEN_CREDIT:", "").trim() },
        { status: 403 }
      );
    }
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
