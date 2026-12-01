import React from "react";
import { prisma } from "@/lib/prisma";
import { requirePageSession } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { HrDashboardClient } from "@/components/HrDashboardClient";

export const dynamic = "force-dynamic";

export default async function HrPage() {
  const user = await requirePageSession("canAccessHR");
  const settings = await prisma.depotSetting.findUnique({
    where: { id: "default" },
  });

  return (
    <AppShell user={user} depotName={settings?.depotName}>
      <HrDashboardClient />
    </AppShell>
  );
}
