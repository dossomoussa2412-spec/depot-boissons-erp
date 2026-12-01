import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";

const generatePayslipSchema = z.object({
  employeeId: z.string().min(1),
  month: z.number().int().min(1).max(12),
  year: z.number().int().min(2020).max(2100),
  overtimeAmount: z.number().int().min(0).default(0),
  performanceBonus: z.number().int().min(0).default(0),
  taxDeduction: z.number().int().min(0).default(0),
  otherDeduction: z.number().int().min(0).default(0),
  applyCnps: z.boolean().default(true),
  notes: z.string().trim().nullable().optional(),
});

export async function GET(request: Request) {
  const auth = await requireApiSession("canManagePayroll");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const now = new Date();
  const month = Number(searchParams.get("month") || now.getMonth() + 1);
  const year = Number(searchParams.get("year") || now.getFullYear());

  const [payslips, employees, advances, settings] = await Promise.all([
    prisma.payslip.findMany({
      where: { month, year },
      orderBy: { createdAt: "desc" },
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
        advances: true,
      },
    }),
    prisma.employee.findMany({
      where: { status: "ACTIF" },
      orderBy: { lastName: "asc" },
      include: {
        contracts: {
          where: { status: "EN_COURS" },
          orderBy: { startDate: "desc" },
          take: 1,
        },
      },
    }),
    prisma.salaryAdvance.findMany({
      where: { targetMonth: month, targetYear: year },
      orderBy: { advanceDate: "desc" },
      include: {
        employee: {
          select: { id: true, matricule: true, firstName: true, lastName: true },
        },
      },
    }),
    prisma.depotSetting.findUnique({ where: { id: "default" } }),
  ]);

  return NextResponse.json({
    month,
    year,
    payslips,
    employees,
    advances,
    settings,
  });
}

export async function POST(request: Request) {
  const auth = await requireApiSession("canManagePayroll");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const parsed = generatePayslipSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Données de paie invalides." },
        { status: 400 }
      );
    }

    const {
      employeeId,
      month,
      year,
      overtimeAmount,
      performanceBonus,
      taxDeduction,
      otherDeduction,
      applyCnps,
      notes,
    } = parsed.data;

    const payslip = await prisma.$transaction(async (tx) => {
      const existing = await tx.payslip.findUnique({
        where: { employeeId_month_year: { employeeId, month, year } },
      });
      if (existing) {
        throw new Error("Un bulletin existe déjà pour cet employé sur ce mois.");
      }

      const [employee, settings] = await Promise.all([
        tx.employee.findUnique({
          where: { id: employeeId },
          include: {
            contracts: {
              where: { status: "EN_COURS" },
              orderBy: { startDate: "desc" },
              take: 1,
            },
          },
        }),
        tx.depotSetting.findUnique({ where: { id: "default" } }),
      ]);

      if (!employee) throw new Error("Employé introuvable.");
      const contract = employee.contracts[0];
      if (!contract) {
        throw new Error(
          `Aucun contrat en cours trouvé pour ${employee.firstName} ${employee.lastName}.`
        );
      }

      const monthPrefix = `${year}-${String(month).padStart(2, "0")}`;
      const attendances = await tx.attendance.findMany({
        where: { employeeId, dateKey: { startsWith: monthPrefix } },
      });

      const presentDays = attendances.filter(
        (a) => a.status === "PRESENT" || a.status === "RETARD"
      ).length;
      const lateCount = attendances.filter((a) => a.status === "RETARD").length;
      const unjustifiedAbsences = attendances.filter(
        (a) => a.status === "ABSENT_INJUSTIFIE"
      ).length;

      const standardDays = settings?.standardWorkingDays ?? 26;

      // Calcul salaire de base (mensuel ou journalier)
      let baseSalary = contract.baseSalary;
      let workedDays = standardDays;
      if (contract.contractType === "JOURNALIER") {
        workedDays = presentDays > 0 ? presentDays : 0;
        baseSalary = contract.baseSalary * workedDays;
      } else {
        workedDays = Math.max(0, standardDays - unjustifiedAbsences);
      }

      // Déduction absences injustifiées (pour contrats mensuels)
      const absenceDeduction =
        contract.contractType !== "JOURNALIER" && unjustifiedAbsences > 0
          ? Math.round((contract.baseSalary / standardDays) * unjustifiedAbsences)
          : 0;

      const grossSalary =
        baseSalary +
        contract.transportAllowance +
        contract.housingAllowance +
        contract.mealAllowance +
        overtimeAmount +
        performanceBonus;

      // Avances non encore déduites pour ce mois/année
      const pendingAdvances = await tx.salaryAdvance.findMany({
        where: {
          employeeId,
          targetMonth: month,
          targetYear: year,
          isDeducted: false,
        },
      });
      const advanceDeduction = pendingAdvances.reduce(
        (sum, adv) => sum + adv.amount,
        0
      );

      // Cotisation CNPS salarié (sur base imposable hors transport si CNPS activé)
      const cnpsRate = settings?.cnpsEmployeeRate ?? 6.3;
      const cnpsEmployeeDeduction =
        applyCnps && employee.cnpsNumber
          ? Math.round((baseSalary * cnpsRate) / 100)
          : 0;

      const netPayable = Math.max(
        0,
        grossSalary -
          absenceDeduction -
          advanceDeduction -
          cnpsEmployeeDeduction -
          taxDeduction -
          otherDeduction
      );

      const reference = `BUL-${year}${String(month).padStart(2, "0")}-${employee.matricule}`;

      const created = await tx.payslip.create({
        data: {
          reference,
          employeeId,
          month,
          year,
          workedDays,
          lateCount,
          unjustifiedAbsences,
          baseSalary,
          transportAllowance: contract.transportAllowance,
          housingAllowance: contract.housingAllowance,
          mealAllowance: contract.mealAllowance,
          overtimeAmount,
          performanceBonus,
          grossSalary,
          absenceDeduction,
          advanceDeduction,
          cnpsEmployeeDeduction,
          taxDeduction,
          otherDeduction,
          netPayable,
          status: "EN_ATTENTE",
          notes: notes || null,
          generatedById: auth.user.id,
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

      if (pendingAdvances.length > 0) {
        await tx.salaryAdvance.updateMany({
          where: { id: { in: pendingAdvances.map((a) => a.id) } },
          data: { isDeducted: true, payslipId: created.id },
        });
      }

      return created;
    });

    return NextResponse.json({ payslip }, { status: 201 });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Erreur génération paie.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
