import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";
import { normalizePermissions } from "@/lib/permissions";

const updateUserSchema = z.object({
  fullName: z.string().trim().min(2).optional(),
  email: z.string().trim().email().nullable().optional().or(z.literal("")),
  password: z.string().min(6).optional().or(z.literal("")),
  role: z.enum(["ADMIN", "HR_MANAGER", "STOCK_MANAGER", "CASHIER"]).optional(),
  isActive: z.boolean().optional(),
  employeeId: z.string().nullable().optional(),
  permissions: z.record(z.boolean()).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiSession("canManageUsersAndSettings");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Données invalides." },
        { status: 400 }
      );
    }

    const data = parsed.data;

    // Empêcher l'admin de se désactiver lui-même par erreur
    if (id === auth.user.id && data.isActive === false) {
      return NextResponse.json(
        { error: "Vous ne pouvez pas désactiver votre propre compte administrateur." },
        { status: 400 }
      );
    }

    const passwordHash =
      data.password && data.password.length >= 6
        ? await bcrypt.hash(data.password, 10)
        : undefined;

    const updated = await prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id },
        data: {
          ...(data.fullName ? { fullName: data.fullName } : {}),
          ...(data.email !== undefined
            ? { email: data.email ? data.email.toLowerCase() : null }
            : {}),
          ...(passwordHash ? { passwordHash } : {}),
          ...(data.role ? { role: data.role } : {}),
          ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
          ...(data.permissions
            ? { permissions: normalizePermissions(data.permissions) as unknown as object }
            : {}),
        },
        select: {
          id: true,
          username: true,
          email: true,
          fullName: true,
          role: true,
          isActive: true,
          permissions: true,
        },
      });

      if (data.employeeId !== undefined) {
        // Détacher l'employé précédent lié à ce user
        await tx.employee.updateMany({
          where: { userId: id },
          data: { userId: null },
        });
        if (data.employeeId) {
          await tx.employee.update({
            where: { id: data.employeeId },
            data: { userId: id },
          });
        }
      }

      return user;
    });

    return NextResponse.json({
      user: {
        ...updated,
        permissions: normalizePermissions(updated.permissions),
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Erreur lors de la mise à jour de l'utilisateur." },
      { status: 400 }
    );
  }
}
