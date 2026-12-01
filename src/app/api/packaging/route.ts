import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";

const packagingSchema = z.object({
  code: z.string().trim().min(2),
  name: z.string().trim().min(2),
  supplier: z.string().trim().min(2),
  isReturnable: z.boolean().default(true),
  unitsPerCrate: z.number().int().positive(),
  depositPrice: z.number().int().min(0),
  bottleDepositPrice: z.number().int().min(0).default(0),
  emptyInStock: z.number().int().min(0).default(0),
});

export async function GET() {
  const auth = await requireApiSession("canManageStock");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const [packagingTypes, recentMovements, products] = await Promise.all([
    prisma.packagingType.findMany({
      orderBy: { name: "asc" },
      include: {
        products: {
          select: { id: true, name: true, fullStock: true },
        },
      },
    }),
    prisma.packagingMovement.findMany({
      take: 40,
      orderBy: { createdAt: "desc" },
      include: {
        packagingType: { select: { name: true, code: true } },
        client: { select: { name: true } },
        user: { select: { fullName: true } },
      },
    }),
    prisma.product.findMany({
      where: { isActive: true },
      select: { id: true, name: true, fullStock: true, packagingTypeId: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return NextResponse.json({ packagingTypes, recentMovements, products });
}

export async function POST(request: Request) {
  const auth = await requireApiSession("canManageStock");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const parsed = packagingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Données invalides." },
        { status: 400 }
      );
    }

    const pkg = await prisma.packagingType.create({ data: parsed.data });
    return NextResponse.json({ packagingType: pkg }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Impossible de créer ce type d'emballage (code déjà utilisé ?)." },
      { status: 400 }
    );
  }
}
