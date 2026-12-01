import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";

const contractSchema = z.object({
  employeeId: z.string().min(1),
  contractType: z.enum(["CDI", "CDD", "STAGE", "JOURNALIER"]),
  startDate: z.string().min(4),
  endDate: z.string().nullable().optional(),
  baseSalary: z.number().int().min(0),
  transportAllowance: z.number().int().min(0).default(0),
  housingAllowance: z.number().int().min(0).default(0),
  mealAllowance: z.number().int().min(0).default(0),
  notes: z.string().trim().nullable().optional(),
});

const patchContractSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["EN_COURS", "EXPIRE", "RESILIE"]).optional(),
  endDate: z.string().nullable().optional(),
  baseSalary: z.number().int().min(0).optional(),
  transportAllowance: z.number().int().min(0).optional(),
  housingAllowance: z.number().int().min(0).optional(),
  mealAllowance: z.number().int().min(0).optional(),
});

export async function POST(request: Request) {
  const auth = await requireApiSession("canAccessHR");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const parsed = contractSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Contrat invalide." },
        { status: 400 }
      );
    }

    const contract = await prisma.$transaction(async (tx) => {
      // Marquer les anciens contrats en cours comme résiliés/remplacés
      await tx.contract.updateMany({
        where: { employeeId: parsed.data.employeeId, status: "EN_COURS" },
        data: { status: "RESILIE" },
      });

      return tx.contract.create({
        data: {
          employeeId: parsed.data.employeeId,
          contractType: parsed.data.contractType,
          startDate: new Date(parsed.data.startDate),
          endDate: parsed.data.endDate ? new Date(parsed.data.endDate) : null,
          baseSalary: parsed.data.baseSalary,
          transportAllowance: parsed.data.transportAllowance,
          housingAllowance: parsed.data.housingAllowance,
          mealAllowance: parsed.data.mealAllowance,
          status: "EN_COURS",
          notes: parsed.data.notes || null,
        },
      });
    });

    return NextResponse.json({ contract }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Erreur lors de la création du contrat." },
      { status: 400 }
    );
  }
}

export async function PATCH(request: Request) {
  const auth = await requireApiSession("canAccessHR");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const parsed = patchContractSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Données invalides." },
        { status: 400 }
      );
    }

    const { id, endDate, ...rest } = parsed.data;
    const contract = await prisma.contract.update({
      where: { id },
      data: {
        ...rest,
        ...(endDate !== undefined
          ? { endDate: endDate ? new Date(endDate) : null }
          : {}),
      },
    });

    return NextResponse.json({ contract });
  } catch {
    return NextResponse.json(
      { error: "Erreur lors de la mise à jour du contrat." },
      { status: 400 }
    );
  }
}
