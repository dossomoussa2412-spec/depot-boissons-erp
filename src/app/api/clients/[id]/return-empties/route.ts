import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";

const returnEmptiesSchema = z.object({
  packagingTypeId: z.string().min(1),
  quantity: z.number().int().positive("Quantité de vides rendus requise (> 0)."),
  creditDepositToBalance: z.boolean().default(false),
  note: z.string().trim().max(250).nullable().optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiSession("canManageClients");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = returnEmptiesSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Données invalides." },
        { status: 400 }
      );
    }

    const { packagingTypeId, quantity, creditDepositToBalance, note } = parsed.data;

    const result = await prisma.$transaction(async (tx) => {
      const [client, pkg] = await Promise.all([
        tx.client.findUnique({ where: { id } }),
        tx.packagingType.findUnique({ where: { id: packagingTypeId } }),
      ]);

      if (!client) throw new Error("Client introuvable.");
      if (!pkg || !pkg.isReturnable) {
        throw new Error("Type d'emballage consigné introuvable.");
      }

      const currentBalance = await tx.clientPackagingBalance.findUnique({
        where: {
          clientId_packagingTypeId: {
            clientId: client.id,
            packagingTypeId: pkg.id,
          },
        },
      });

      const currentOwed = currentBalance?.quantityOwed ?? 0;
      const nextOwed = Math.max(0, currentOwed - quantity);

      await tx.clientPackagingBalance.upsert({
        where: {
          clientId_packagingTypeId: {
            clientId: client.id,
            packagingTypeId: pkg.id,
          },
        },
        update: { quantityOwed: nextOwed },
        create: {
          clientId: client.id,
          packagingTypeId: pkg.id,
          quantityOwed: 0,
        },
      });

      await tx.packagingType.update({
        where: { id: pkg.id },
        data: {
          emptyInStock: { increment: quantity },
          emptyOutside: { decrement: Math.min(pkg.emptyOutside, quantity) },
        },
      });

      await tx.packagingMovement.create({
        data: {
          packagingTypeId: pkg.id,
          movementType: "CLIENT_RETURN",
          quantity,
          deltaInStock: quantity,
          deltaOutside: -quantity,
          clientId: client.id,
          userId: auth.user.id,
          note:
            note ||
            `Restitution de ${quantity} ${pkg.name} par ${client.name}`,
        },
      });

      if (creditDepositToBalance && pkg.depositPrice > 0) {
        const depositCredit = quantity * pkg.depositPrice;
        await tx.client.update({
          where: { id: client.id },
          data: {
            financialBalance: Math.max(0, client.financialBalance - depositCredit),
          },
        });
      }

      return { ok: true, quantityOwed: nextOwed };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Erreur lors de la restitution.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
