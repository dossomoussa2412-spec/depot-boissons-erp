import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";
import { toDateKey } from "@/lib/format";

const decisionSchema = z.object({
  status: z.enum(["APPROUVE", "REFUSE"]),
  reviewNote: z.string().trim().nullable().optional(),
});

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
    const parsed = decisionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Décision invalide." },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const leave = await tx.leaveOrPermission.findUnique({
        where: { id },
        include: { employee: true },
      });

      if (!leave) throw new Error("Demande introuvable.");
      if (leave.status !== "EN_ATTENTE") {
        throw new Error("Cette demande a déjà été traitée.");
      }

      const result = await tx.leaveOrPermission.update({
        where: { id },
        data: {
          status: parsed.data.status,
          reviewedById: auth.user.id,
          reviewedAt: new Date(),
          reviewNote: parsed.data.reviewNote || null,
        },
      });

      if (parsed.data.status === "APPROUVE") {
        // Déduction du solde de congés annuels si CONGE_ANNUEL
        if (leave.category === "CONGE_ANNUEL") {
          await tx.employee.update({
            where: { id: leave.employeeId },
            data: {
              annualLeaveBalance: Math.max(
                0,
                leave.employee.annualLeaveBalance - leave.daysCount
              ),
            },
          });
        }

        // Mise à jour automatique du planning des présences sur toute la période
        const cursor = new Date(leave.startDate);
        cursor.setUTCHours(0, 0, 0, 0);
        const end = new Date(leave.endDate);
        end.setUTCHours(0, 0, 0, 0);

        while (cursor <= end) {
          const dk = toDateKey(cursor);
          await tx.attendance.upsert({
            where: {
              employeeId_dateKey: {
                employeeId: leave.employeeId,
                dateKey: dk,
              },
            },
            update: {
              status: "CONGE_PERMISSION",
              notes: `${leave.category} approuvé : ${leave.reason}`,
              recordedById: auth.user.id,
            },
            create: {
              employeeId: leave.employeeId,
              date: new Date(dk + "T00:00:00.000Z"),
              dateKey: dk,
              status: "CONGE_PERMISSION",
              notes: `${leave.category} approuvé : ${leave.reason}`,
              recordedById: auth.user.id,
            },
          });
          cursor.setUTCDate(cursor.getUTCDate() + 1);
        }
      }

      return result;
    });

    return NextResponse.json({ leave: updated });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Erreur de validation.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
