import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";

const updatePackagingSchema = z.object({
  name: z.string().trim().min(2).optional(),
  supplier: z.string().trim().min(2).optional(),
  isReturnable: z.boolean().optional(),
  unitsPerCrate: z.number().int().positive().optional(),
  depositPrice: z.number().int().min(0).optional(),
  bottleDepositPrice: z.number().int().min(0).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiSession("canManageStock");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updatePackagingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Données invalides." },
        { status: 400 }
      );
    }

    const packagingType = await prisma.packagingType.update({
      where: { id },
      data: parsed.data,
    });

    return NextResponse.json({ packagingType });
  } catch {
    return NextResponse.json(
      { error: "Erreur lors de la modification de l'emballage." },
      { status: 400 }
    );
  }
}
