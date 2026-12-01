import React from "react";
import { prisma } from "@/lib/prisma";
import { requirePageSession } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { CatalogueClient } from "@/components/CatalogueClient";

export const dynamic = "force-dynamic";

export default async function CataloguePage() {
  const user = await requirePageSession("canManageStock");
  const settings = await prisma.depotSetting.findUnique({
    where: { id: "default" },
  });

  return (
    <AppShell user={user} depotName={settings?.depotName}>
      <CatalogueClient
        canSeePurchasePrice={user.permissions.canViewPurchasesAndMargins}
        depotInfo={{
          depotName: settings?.depotName || "Dépôt Ivoire Boissons",
          address: settings?.address || "Abidjan, Côte d'Ivoire",
          phone: settings?.phone || "+225 07 00 00 00 00",
        }}
      />
    </AppShell>
  );
}
