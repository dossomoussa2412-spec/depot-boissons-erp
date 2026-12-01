import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";

const leaveSchema = z.object({
  employeeId: z.string().min(1),
  category: z.enum([
    "CONGE_ANNUEL",
    "CONGE_MALADIE",
    "CONGE_MATERNITE",
    "CONGE_SANS_SOLDE",
    "PERMISSION_ABSENCE",
  ]),
  startDate: z.string().min(4),
  endDate: z.string().min(4),
  hoursCount: z.number().int().min(1).max(24).nullable().optional(),
  reason: z.string().trim().min(3, "Motif requis"),
});

export async function GET() {
  const auth = await requireApiSession("canAccessHR");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const leaves = await prisma.leaveOrPermission.findMany({
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    include: {
      employee: {
        select: {
          id: true,
          matricule: true,
          firstName: true,
          lastName: true,
          position: true,
          annualLeaveBalance: true,
        },
      },
    },
  });

  return NextResponse.json({ leaves });
}

export async function POST(request: Request) {
  const auth = await requireApiSession("canAccessHR");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const parsed = leaveSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Demande invalide." },
        { status: 400 }
      );
    }

    const start = new Date(parsed.data.startDate);
    const end = new Date(parsed.data.endDate);
    if (end < start) {
      return NextResponse.json(
        { error: "La date de fin doit être postérieure ou égale à la date de début." },
        { status: 400 }
      );
    }

    let daysCount =
      Math.floor((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    if (
      parsed.data.category === "PERMISSION_ABSENCE" &&
      parsed.data.hoursCount &&
      daysCount === 1
    ) {
      daysCount = Number((parsed.data.hoursCount / 8).toFixed(2));
    }

    const leave = await prisma.leaveOrPermission.create({
      data: {
        employeeId: parsed.data.employeeId,
        category: parsed.data.category,
        startDate: start,
        endDate: end,
        daysCount,
        hoursCount: parsed.data.hoursCount || null,
        reason: parsed.data.reason,
        status: "EN_ATTENTE",
      },
      include: {
        employee: {
          select: { firstName: true, lastName: true, matricule: true },
        },
      },
    });

    return NextResponse.json({ leave }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Erreur lors de l'enregistrement de la demande." },
      { status: 400 }
    );
  }
}
