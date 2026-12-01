import React from "react";
import { prisma } from "@/lib/prisma";
import { requirePageSession } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { CashClosureClient } from "@/components/CashClosureClient";

export const dynamic = "force-dynamic";

export default async function CashClosurePage() {
  const user = await requirePageSession("canCloseCash");
  const settings = await prisma.depotSetting.findUnique({
    where: { id: "default" },
  });

  return (
    <AppShell user={user} depotName={settings?.depotName}>
      <CashClosureClient
        depotName={settings?.depotName || "Dépôt Ivoire Boissons"}
      />
    </AppShell>
  );
}
