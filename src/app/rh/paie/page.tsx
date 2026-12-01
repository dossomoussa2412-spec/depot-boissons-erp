import React from "react";
import { prisma } from "@/lib/prisma";
import { requirePageSession } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { PayrollClient } from "@/components/PayrollClient";

export const dynamic = "force-dynamic";

export default async function PayrollPage() {
  const user = await requirePageSession("canManagePayroll");
  const settings = await prisma.depotSetting.findUnique({
    where: { id: "default" },
  });

  return (
    <AppShell user={user} depotName={settings?.depotName}>
      <PayrollClient
        depotInfo={{
          depotName: settings?.depotName || "Dépôt Ivoire Boissons",
          address: settings?.address || "Abidjan, Côte d'Ivoire",
          phone: settings?.phone || "+225 07 00 00 00 00",
          rccm: settings?.rccm,
          ccNumber: settings?.ccNumber,
        }}
      />
    </AppShell>
  );
}
