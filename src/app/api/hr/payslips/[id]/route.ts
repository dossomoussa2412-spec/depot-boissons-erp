import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";

const paySchema = z.object({
  paymentMethod: z.enum([
    "ESPECES",
    "WAVE",
    "ORANGE_MONEY",
    "MTN_MOMO",
    "MOOV_MONEY",
  ]),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiSession("canManagePayroll");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = paySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Mode de paiement invalide." },
        { status: 400 }
      );
    }

    const payslip = await prisma.payslip.update({
      where: { id },
      data: {
        status: "PAYE",
        paymentMethod: parsed.data.paymentMethod,
        paidAt: new Date(),
      },
      include: {
        employee: {
          select: {
            id: true,
            matricule: true,
            firstName: true,
            lastName: true,
            position: true,
            cnpsNumber: true,
            hireDate: true,
          },
        },
      },
    });

    return NextResponse.json({ payslip });
  } catch {
    return NextResponse.json(
      { error: "Erreur lors du paiement du bulletin." },
      { status: 400 }
    );
  }
}
