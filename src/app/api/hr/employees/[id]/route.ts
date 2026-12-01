import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";

const updateEmployeeSchema = z.object({
  firstName: z.string().trim().min(2).optional(),
  lastName: z.string().trim().min(2).optional(),
  phone: z.string().trim().min(6).optional(),
  address: z.string().trim().nullable().optional(),
  commune: z.string().trim().nullable().optional(),
  position: z.string().trim().min(2).optional(),
  idDocumentNumber: z.string().trim().nullable().optional(),
  cnpsNumber: z.string().trim().nullable().optional(),
  emergencyContactName: z.string().trim().nullable().optional(),
  emergencyContactPhone: z.string().trim().nullable().optional(),
  annualLeaveBalance: z.number().min(0).optional(),
  status: z.enum(["ACTIF", "SUSPENDU", "SORTI"]).optional(),
  userId: z.string().nullable().optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiSession("canAccessHR");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  const employee = await prisma.employee.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, username: true, fullName: true, role: true } },
      contracts: { orderBy: { startDate: "desc" } },
      attendances: { orderBy: { date: "desc" }, take: 35 },
      leaves: { orderBy: { createdAt: "desc" }, take: 20 },
      advances: { orderBy: { advanceDate: "desc" }, take: 20 },
      payslips: { orderBy: [{ year: "desc" }, { month: "desc" }], take: 12 },
    },
  });

  if (!employee) {
    return NextResponse.json({ error: "Employé introuvable." }, { status: 404 });
  }

  const unlinkedUsers = await prisma.user.findMany({
    where: { OR: [{ employee: null }, { id: employee.userId || "" }] },
    select: { id: true, username: true, fullName: true },
  });

  return NextResponse.json({ employee, unlinkedUsers });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiSession("canAccessHR");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateEmployeeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Données invalides." },
        { status: 400 }
      );
    }

    const employee = await prisma.employee.update({
      where: { id },
      data: parsed.data,
    });

    return NextResponse.json({ employee });
  } catch {
    return NextResponse.json(
      { error: "Erreur lors de la mise à jour de l'employé." },
      { status: 400 }
    );
  }
}
