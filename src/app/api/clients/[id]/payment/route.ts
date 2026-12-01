import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";

const paymentSchema = z.object({
  amount: z.number().int().positive("Le montant doit être supérieur à 0 FCFA."),
  paymentMethod: z.enum([
    "ESPECES",
    "WAVE",
    "ORANGE_MONEY",
    "MTN_MOMO",
    "MOOV_MONEY",
  ]),
  reference: z.string().trim().max(80).nullable().optional(),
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
    const parsed = paymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Paiement invalide." },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const client = await tx.client.findUnique({ where: { id } });
      if (!client) throw new Error("Client introuvable.");

      const payment = await tx.clientPayment.create({
        data: {
          clientId: client.id,
          amount: parsed.data.amount,
          paymentMethod: parsed.data.paymentMethod,
          reference: parsed.data.reference || null,
          note: parsed.data.note || "Acompte / Règlement créance client",
          receivedById: auth.user.id,
        },
      });

      const nextBalance = Math.max(0, client.financialBalance - parsed.data.amount);
      const updatedClient = await tx.client.update({
        where: { id: client.id },
        data: { financialBalance: nextBalance },
      });

      return { payment, client: updatedClient };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Erreur d'encaissement.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
