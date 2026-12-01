import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";
import { toDateKey } from "@/lib/format";

const batchAttendanceSchema = z.object({
  dateKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  entries: z.array(
    z.object({
      employeeId: z.string().min(1),
      status: z.enum([
        "PRESENT",
        "RETARD",
        "ABSENT_INJUSTIFIE",
        "ABSENT_JUSTIFIE",
        "CONGE_PERMISSION",
      ]),
      checkInTime: z.string().nullable().optional(),
      checkOutTime: z.string().nullable().optional(),
      notes: z.string().nullable().optional(),
    })
  ),
});

export async function GET(request: Request) {
  const auth = await requireApiSession("canAccessHR");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const dateKey = searchParams.get("date") || toDateKey(new Date());
  const monthPrefix = dateKey.slice(0, 7); // YYYY-MM

  const [employees, dailyRecords, monthlyRecords] = await Promise.all([
    prisma.employee.findMany({
      where: { status: "ACTIF" },
      orderBy: { lastName: "asc" },
      select: { id: true, matricule: true, firstName: true, lastName: true, position: true },
    }),
    prisma.attendance.findMany({
      where: { dateKey },
    }),
    prisma.attendance.findMany({
      where: { dateKey: { startsWith: monthPrefix } },
    }),
  ]);

  const summaryMap: Record<
    string,
    {
      present: number;
      late: number;
      unjustified: number;
      justified: number;
      leave: number;
    }
  > = {};

  for (const emp of employees) {
    summaryMap[emp.id] = {
      present: 0,
      late: 0,
      unjustified: 0,
      justified: 0,
      leave: 0,
    };
  }

  for (const rec of monthlyRecords) {
    const s = summaryMap[rec.employeeId];
    if (!s) continue;
    switch (rec.status) {
      case "PRESENT":
        s.present += 1;
        break;
      case "RETARD":
        s.late += 1;
        break;
      case "ABSENT_INJUSTIFIE":
        s.unjustified += 1;
        break;
      case "ABSENT_JUSTIFIE":
        s.justified += 1;
        break;
      case "CONGE_PERMISSION":
        s.leave += 1;
        break;
    }
  }

  return NextResponse.json({
    dateKey,
    monthPrefix,
    employees,
    dailyRecords,
    monthlySummary: summaryMap,
  });
}

export async function POST(request: Request) {
  const auth = await requireApiSession("canAccessHR");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const parsed = batchAttendanceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Pointage invalide." },
        { status: 400 }
      );
    }

    const { dateKey, entries } = parsed.data;
    const dateObj = new Date(`${dateKey}T00:00:00.000Z`);

    await prisma.$transaction(
      entries.map((entry) =>
        prisma.attendance.upsert({
          where: {
            employeeId_dateKey: {
              employeeId: entry.employeeId,
              dateKey,
            },
          },
          update: {
            status: entry.status,
            checkInTime: entry.checkInTime || null,
            checkOutTime: entry.checkOutTime || null,
            notes: entry.notes || null,
            recordedById: auth.user.id,
          },
          create: {
            employeeId: entry.employeeId,
            date: dateObj,
            dateKey,
            status: entry.status,
            checkInTime: entry.checkInTime || null,
            checkOutTime: entry.checkOutTime || null,
            notes: entry.notes || null,
            recordedById: auth.user.id,
          },
        })
      )
    );

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Erreur lors de l'enregistrement du pointage." },
      { status: 400 }
    );
  }
}
