import React from "react";
import { prisma } from "@/lib/prisma";
import { requirePageSession } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { ClientsListClient } from "@/components/ClientsListClient";

export const dynamic = "force-dynamic";

export default async function ClientsPage() {
  const user = await requirePageSession("canManageClients");
  const settings = await prisma.depotSetting.findUnique({
    where: { id: "default" },
  });

  return (
    <AppShell user={user} depotName={settings?.depotName}>
      <ClientsListClient />
    </AppShell>
  );
}
