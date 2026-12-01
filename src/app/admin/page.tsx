import React from "react";
import { prisma } from "@/lib/prisma";
import { requirePageSession } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { AdminUsersClient } from "@/components/AdminUsersClient";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await requirePageSession("canManageUsersAndSettings");
  const settings = await prisma.depotSetting.findUnique({
    where: { id: "default" },
  });

  return (
    <AppShell user={user} depotName={settings?.depotName}>
      <AdminUsersClient />
    </AppShell>
  );
}
