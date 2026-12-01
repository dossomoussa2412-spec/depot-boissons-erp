import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";

const clientSchema = z.object({
  name: z.string().trim().min(2, "Nom / Établissement requis"),
  phone: z.string().trim().min(6, "Téléphone / WhatsApp requis"),
  commune: z.string().trim().min(2, "Commune requise"),
  address: z.string().trim().nullable().optional(),
  clientType: z.enum([
    "MAQUIS_BAR",
    "REVENDEUR_BOUTIQUE",
    "PARTICULIER_EVENEMENT",
  ]),
  creditLimit: z.number().int().min(0).default(0),
  notes: z.string().trim().nullable().optional(),
});

export async function GET() {
  const auth = await requireApiSession("canManageClients");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const clients = await prisma.client.findMany({
    orderBy: [{ financialBalance: "desc" }, { name: "asc" }],
    include: {
      packagingBalances: {
        where: { quantityOwed: { gt: 0 } },
        include: {
          packagingType: {
            select: { id: true, code: true, name: true, depositPrice: true },
          },
        },
      },
      _count: { select: { sales: true } },
    },
  });

  return NextResponse.json({ clients });
}

export async function POST(request: Request) {
  const auth = await requireApiSession("canManageClients");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const parsed = clientSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Données client invalides." },
        { status: 400 }
      );
    }

    const totalClients = await prisma.client.count();
    const code = `CLI-${String(totalClients + 1).padStart(3, "0")}-${Math.floor(10 + Math.random() * 89)}`;

    const client = await prisma.client.create({
      data: {
        code,
        ...parsed.data,
        address: parsed.data.address || null,
        notes: parsed.data.notes || null,
      },
      include: {
        packagingBalances: {
          include: { packagingType: true },
        },
      },
    });

    return NextResponse.json({ client }, { status: 201 });
  } catch (error) {
    console.error("Create client error:", error);
    return NextResponse.json(
      { error: "Erreur lors de la création du client." },
      { status: 500 }
    );
  }
}
