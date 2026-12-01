import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";

const employeeSchema = z.object({
  firstName: z.string().trim().min(2, "Prénom requis"),
  lastName: z.string().trim().min(2, "Nom requis"),
  phone: z.string().trim().min(6, "Téléphone requis"),
  address: z.string().trim().nullable().optional(),
  commune: z.string().trim().nullable().optional(),
  position: z.string().trim().min(2, "Poste / Fonction requis"),
  hireDate: z.string().min(4),
  idDocumentNumber: z.string().trim().nullable().optional(),
  cnpsNumber: z.string().trim().nullable().optional(),
  emergencyContactName: z.string().trim().nullable().optional(),
  emergencyContactPhone: z.string().trim().nullable().optional(),
  annualLeaveBalance: z.number().min(0).default(30),
  userId: z.string().nullable().optional(),
});

export async function GET() {
  const auth = await requireApiSession("canAccessHR");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const [employees, users] = await Promise.all([
    prisma.employee.findMany({
      orderBy: [{ status: "asc" }, { lastName: "asc" }],
      include: {
        user: { select: { id: true, username: true, role: true } },
        contracts: {
          orderBy: { startDate: "desc" },
        },
      },
    }),
    prisma.user.findMany({
      where: { employee: null },
      select: { id: true, username: true, fullName: true, role: true },
      orderBy: { fullName: "asc" },
    }),
  ]);

  return NextResponse.json({ employees, unlinkedUsers: users });
}

export async function POST(request: Request) {
  const auth = await requireApiSession("canAccessHR");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const parsed = employeeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Données invalides." },
        { status: 400 }
      );
    }

    const count = await prisma.employee.count();
    const matricule = `EMP-${String(count + 1).padStart(3, "0")}-${Math.floor(10 + Math.random() * 89)}`;

    const employee = await prisma.employee.create({
      data: {
        matricule,
        firstName: parsed.data.firstName,
        lastName: parsed.data.lastName.toUpperCase(),
        phone: parsed.data.phone,
        address: parsed.data.address || null,
        commune: parsed.data.commune || null,
        position: parsed.data.position,
        hireDate: new Date(parsed.data.hireDate),
        idDocumentNumber: parsed.data.idDocumentNumber || null,
        cnpsNumber: parsed.data.cnpsNumber || null,
        emergencyContactName: parsed.data.emergencyContactName || null,
        emergencyContactPhone: parsed.data.emergencyContactPhone || null,
        annualLeaveBalance: parsed.data.annualLeaveBalance,
        userId: parsed.data.userId || null,
      },
      include: { contracts: true },
    });

    return NextResponse.json({ employee }, { status: 201 });
  } catch (error) {
    console.error("Create employee error:", error);
    return NextResponse.json(
      { error: "Erreur lors de la création de la fiche employé." },
      { status: 400 }
    );
  }
}
