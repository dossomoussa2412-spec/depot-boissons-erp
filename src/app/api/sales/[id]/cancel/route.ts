import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";

const cancelSchema = z.object({
  reason: z.string().trim().min(3, "Veuillez indiquer le motif d'annulation."),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiSession("canCancelSales");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = cancelSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Motif invalide." },
        { status: 400 }
      );
    }

    const updatedSale = await prisma.$transaction(async (tx) => {
      const sale = await tx.sale.findUnique({
        where: { id },
        include: { items: true },
      });

      if (!sale) {
        throw new Error("Vente introuvable.");
      }
      if (sale.status === "CANCELLED") {
        throw new Error("Cette vente est déjà annulée.");
      }

      // Réintégration des stocks et inversion des mouvements d'emballages
      for (const item of sale.items) {
        await tx.product.update({
          where: { id: item.productId },
          data: { fullStock: { increment: item.quantity } },
        });

        if (item.packagingTypeId) {
          await tx.packagingType.update({
            where: { id: item.packagingTypeId },
            data: {
              emptyInStock: { decrement: item.emptiesReturned },
              emptyOutside: { decrement: item.emptiesDelta },
            },
          });

          await tx.packagingMovement.create({
            data: {
              packagingTypeId: item.packagingTypeId,
              movementType: "ADJUSTMENT",
              quantity: Math.abs(item.emptiesDelta) || item.emptiesReturned,
              deltaInStock: -item.emptiesReturned,
              deltaOutside: -item.emptiesDelta,
              clientId: sale.clientId,
              saleId: sale.id,
              userId: auth.user.id,
              note: `Annulation vente ${sale.receiptNumber} : ${parsed.data.reason}`,
            },
          });
        }
      }

      if (sale.clientId && sale.creditAmount > 0) {
        await tx.client.update({
          where: { id: sale.clientId },
          data: { financialBalance: { decrement: sale.creditAmount } },
        });
      }

      return tx.sale.update({
        where: { id: sale.id },
        data: {
          status: "CANCELLED",
          cancelReason: parsed.data.reason,
          cancelledAt: new Date(),
          cancelledById: auth.user.id,
        },
      });
    });

    return NextResponse.json({ sale: updatedSale });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur lors de l'annulation.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
