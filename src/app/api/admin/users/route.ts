import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";
import {
  getDefaultPermissionsForRole,
  normalizePermissions,
} from "@/lib/permissions";

const createUserSchema = z.object({
  fullName: z.string().trim().min(2, "Nom complet requis"),
  username: z.string().trim().min(3, "Identifiant requis (min 3 car.)"),
  email: z.string().trim().email("Email invalide").nullable().optional().or(z.literal("")),
  password: z.string().min(6, "Mot de passe requis (min 6 caractères)"),
  role: z.enum(["ADMIN", "HR_MANAGER", "STOCK_MANAGER", "CASHIER"]),
  isActive: z.boolean().default(true),
  employeeId: z.string().nullable().optional(),
  permissions: z.record(z.boolean()).optional(),
});

export async function GET() {
  const auth = await requireApiSession("canManageUsersAndSettings");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const [users, employees] = await Promise.all([
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        username: true,
        email: true,
        fullName: true,
        role: true,
        isActive: true,
        permissions: true,
        createdAt: true,
        employee: {
          select: { id: true, matricule: true, firstName: true, lastName: true },
        },
      },
    }),
    prisma.employee.findMany({
      orderBy: { lastName: "asc" },
      select: {
        id: true,
        matricule: true,
        firstName: true,
        lastName: true,
        position: true,
        userId: true,
      },
    }),
  ]);

  return NextResponse.json({
    users: users.map((u) => ({
      ...u,
      permissions: normalizePermissions(u.permissions),
    })),
    employees,
  });
}

export async function POST(request: Request) {
  const auth = await requireApiSession("canManageUsersAndSettings");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Données invalides." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const passwordHash = await bcrypt.hash(data.password, 10);
    const permissions = data.permissions
      ? normalizePermissions(data.permissions)
      : getDefaultPermissionsForRole(data.role);

    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          fullName: data.fullName,
          username: data.username.toLowerCase(),
          email: data.email ? data.email.toLowerCase() : null,
          passwordHash,
          role: data.role,
          isActive: data.isActive,
          permissions: permissions as unknown as object,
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

      if (data.employeeId) {
        await tx.employee.update({
          where: { id: data.employeeId },
          data: { userId: created.id },
        });
      }

      return created;
    });

    return NextResponse.json({ user }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Identifiant ou email déjà utilisé." },
      { status: 400 }
    );
  }
}
