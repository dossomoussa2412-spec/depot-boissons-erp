import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";

const advanceSchema = z.object({
  employeeId: z.string().min(1),
  amount: z.number().int().positive("Montant > 0 requis"),
  targetMonth: z.number().int().min(1).max(12),
  targetYear: z.number().int().min(2020).max(2100),
  paymentMethod: z.enum([
    "ESPECES",
    "WAVE",
    "ORANGE_MONEY",
    "MTN_MOMO",
    "MOOV_MONEY",
  ]),
  reason: z.string().trim().nullable().optional(),
});

export async function GET(request: Request) {
  const auth = await requireApiSession("canManagePayroll");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const month = searchParams.get("month");
  const year = searchParams.get("year");

  const advances = await prisma.salaryAdvance.findMany({
    where: {
      ...(month ? { targetMonth: Number(month) } : {}),
      ...(year ? { targetYear: Number(year) } : {}),
    },
    orderBy: { advanceDate: "desc" },
    include: {
      employee: {
        select: {
          id: true,
          matricule: true,
          firstName: true,
          lastName: true,
          position: true,
        },
      },
    },
  });

  return NextResponse.json({ advances });
}

export async function POST(request: Request) {
  const auth = await requireApiSession("canManagePayroll");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const parsed = advanceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Données invalides." },
        { status: 400 }
      );
    }

    const advance = await prisma.salaryAdvance.create({
      data: {
        ...parsed.data,
        reason: parsed.data.reason || "Avance sur salaire",
        approvedById: auth.user.id,
      },
      include: {
        employee: {
          select: { matricule: true, firstName: true, lastName: true },
        },
      },
    });

    return NextResponse.json({ advance }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Erreur lors de l'enregistrement de l'avance." },
      { status: 400 }
    );
  }
}
