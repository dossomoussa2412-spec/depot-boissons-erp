import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";

const settingsSchema = z.object({
  depotName: z.string().trim().min(2),
  address: z.string().trim().min(2),
  phone: z.string().trim().min(4),
  rccm: z.string().trim().nullable().optional(),
  ccNumber: z.string().trim().nullable().optional(),
  receiptFooter: z.string().trim().min(2),
  cnpsEmployeeRate: z.number().min(0).max(30),
  standardWorkingDays: z.number().int().min(1).max(31),
});

export async function GET() {
  const auth = await requireApiSession("canManageUsersAndSettings");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const settings = await prisma.depotSetting.findUnique({
    where: { id: "default" },
  });
  return NextResponse.json({ settings });
}

export async function PATCH(request: Request) {
  const auth = await requireApiSession("canManageUsersAndSettings");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const parsed = settingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Paramètres invalides." },
        { status: 400 }
      );
    }

    const settings = await prisma.depotSetting.upsert({
      where: { id: "default" },
      update: parsed.data,
      create: { id: "default", ...parsed.data },
    });

    return NextResponse.json({ settings });
  } catch {
    return NextResponse.json(
      { error: "Erreur lors de la sauvegarde des paramètres." },
      { status: 400 }
    );
  }
}
