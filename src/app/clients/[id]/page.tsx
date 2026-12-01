import React from "react";
import { prisma } from "@/lib/prisma";
import { requirePageSession } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { ClientDetailClient } from "@/components/ClientDetailClient";

export const dynamic = "force-dynamic";

export default async function ClientDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePageSession("canManageClients");
  const { id } = await params;
  const settings = await prisma.depotSetting.findUnique({
    where: { id: "default" },
  });

  return (
    <AppShell user={user} depotName={settings?.depotName}>
      <ClientDetailClient
        clientId={id}
        depotName={settings?.depotName || "Dépôt Ivoire Boissons"}
      />
    </AppShell>
  );
}
