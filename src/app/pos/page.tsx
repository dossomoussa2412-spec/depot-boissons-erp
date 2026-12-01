import React from "react";
import { prisma } from "@/lib/prisma";
import { requirePageSession } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { PosClient } from "@/components/PosClient";

export const dynamic = "force-dynamic";

export default async function PosPage() {
  const user = await requirePageSession("canAccessPos");
  const settings = await prisma.depotSetting.findUnique({
    where: { id: "default" },
  });

  return (
    <AppShell user={user} depotName={settings?.depotName}>
      <PosClient
        permissions={user.permissions}
        depotInfo={{
          depotName: settings?.depotName || "Dépôt Ivoire Boissons",
          address: settings?.address || "Abidjan, Côte d'Ivoire",
          phone: settings?.phone || "+225 07 00 00 00 00",
          receiptFooter:
            settings?.receiptFooter || "Merci de votre confiance !",
        }}
      />
    </AppShell>
  );
}
