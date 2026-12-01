import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";

const updateClientSchema = z.object({
  name: z.string().trim().min(2).optional(),
  phone: z.string().trim().min(6).optional(),
  commune: z.string().trim().min(2).optional(),
  address: z.string().trim().nullable().optional(),
  clientType: z
    .enum(["MAQUIS_BAR", "REVENDEUR_BOUTIQUE", "PARTICULIER_EVENEMENT"])
    .optional(),
  creditLimit: z.number().int().min(0).optional(),
  notes: z.string().trim().nullable().optional(),
  isActive: z.boolean().optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiSession("canManageClients");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;

  const client = await prisma.client.findUnique({
    where: { id },
    include: {
      packagingBalances: {
        where: { quantityOwed: { gt: 0 } },
        include: { packagingType: true },
      },
      sales: {
        orderBy: { createdAt: "desc" },
        take: 40,
        include: {
          items: true,
          cashier: { select: { fullName: true } },
        },
      },
      payments: {
        orderBy: { createdAt: "desc" },
        take: 40,
        include: {
          receivedBy: { select: { fullName: true } },
        },
      },
      packagingMovements: {
        orderBy: { createdAt: "desc" },
        take: 30,
        include: { packagingType: { select: { name: true, code: true } } },
      },
    },
  });

  if (!client) {
    return NextResponse.json({ error: "Client introuvable." }, { status: 404 });
  }

  const packagingTypes = await prisma.packagingType.findMany({
    where: { isReturnable: true },
    orderBy: { name: "asc" },
  });

  return NextResponse.json({ client, packagingTypes });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiSession("canManageClients");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateClientSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Données invalides." },
        { status: 400 }
      );
    }

    const client = await prisma.client.update({
      where: { id },
      data: parsed.data,
    });

    return NextResponse.json({ client });
  } catch {
    return NextResponse.json(
      { error: "Erreur lors de la mise à jour du client." },
      { status: 400 }
    );
  }
}
