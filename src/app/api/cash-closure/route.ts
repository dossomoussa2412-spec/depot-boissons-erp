import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/auth";
import { toDateKey } from "@/lib/format";

const closeSchema = z.object({
  dateKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  actualCashCounted: z.number().int().min(0),
  notes: z.string().trim().max(300).nullable().optional(),
});

async function computeDaySummary(dateKey: string) {
  const start = new Date(`${dateKey}T00:00:00.000Z`);
  const end = new Date(`${dateKey}T23:59:59.999Z`);

  const [sales, payments] = await Promise.all([
    prisma.sale.findMany({
      where: {
        status: "COMPLETED",
        createdAt: { gte: start, lte: end },
      },
    }),
    prisma.clientPayment.findMany({
      where: {
        createdAt: { gte: start, lte: end },
      },
    }),
  ]);

  let totalLiquid = 0;
  let totalDeposit = 0;
  let totalGrand = 0;
  let cashSales = 0;
  let waveSales = 0;
  let orangeMoneySales = 0;
  let mtnMomoSales = 0;
  let moovMoneySales = 0;
  let creditGranted = 0;

  for (const s of sales) {
    totalLiquid += s.liquidTotal;
    totalDeposit += s.depositTotal;
    totalGrand += s.grandTotal;
    creditGranted += s.creditAmount;

    switch (s.paymentMethod) {
      case "ESPECES":
      case "MIXTE":
        cashSales += s.paidAmount;
        break;
      case "WAVE":
        waveSales += s.paidAmount;
        break;
      case "ORANGE_MONEY":
        orangeMoneySales += s.paidAmount;
        break;
      case "MTN_MOMO":
        mtnMomoSales += s.paidAmount;
        break;
      case "MOOV_MONEY":
        moovMoneySales += s.paidAmount;
        break;
      default:
        break;
    }
  }

  let debtRecoveredCash = 0;
  let debtRecoveredMobile = 0;

  for (const p of payments) {
    if (p.paymentMethod === "ESPECES") {
      debtRecoveredCash += p.amount;
    } else {
      debtRecoveredMobile += p.amount;
    }
  }

  const expectedCashInDrawer = cashSales + debtRecoveredCash;

  return {
    dateKey,
    totalSalesCount: sales.length,
    totalLiquid,
    totalDeposit,
    totalGrand,
    cashSales,
    waveSales,
    orangeMoneySales,
    mtnMomoSales,
    moovMoneySales,
    creditGranted,
    debtRecoveredCash,
    debtRecoveredMobile,
    expectedCashInDrawer,
  };
}

export async function GET(request: Request) {
  const auth = await requireApiSession("canCloseCash");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const dateKey = searchParams.get("date") || toDateKey(new Date());

  const [summary, history] = await Promise.all([
    computeDaySummary(dateKey),
    prisma.cashClosure.findMany({
      take: 20,
      orderBy: { createdAt: "desc" },
      include: { closedBy: { select: { fullName: true } } },
    }),
  ]);

  return NextResponse.json({ summary, history });
}

export async function POST(request: Request) {
  const auth = await requireApiSession("canCloseCash");
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const parsed = closeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Données invalides." },
        { status: 400 }
      );
    }

    const dateKey = parsed.data.dateKey || toDateKey(new Date());
    const summary = await computeDaySummary(dateKey);
    const variance = parsed.data.actualCashCounted - summary.expectedCashInDrawer;

    const closure = await prisma.cashClosure.create({
      data: {
        ...summary,
        actualCashCounted: parsed.data.actualCashCounted,
        variance,
        notes: parsed.data.notes || null,
        closedById: auth.user.id,
      },
      include: { closedBy: { select: { fullName: true } } },
    });

    return NextResponse.json({ closure }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Erreur lors de l'enregistrement de la clôture Z." },
      { status: 400 }
    );
  }
}
