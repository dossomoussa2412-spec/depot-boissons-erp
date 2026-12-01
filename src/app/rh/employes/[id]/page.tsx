import React from "react";
import { prisma } from "@/lib/prisma";
import { requirePageSession } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { EmployeeDetailClient } from "@/components/EmployeeDetailClient";

export const dynamic = "force-dynamic";

export default async function EmployeeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePageSession("canAccessHR");
  const { id } = await params;
  const settings = await prisma.depotSetting.findUnique({
    where: { id: "default" },
  });

  return (
    <AppShell user={user} depotName={settings?.depotName}>
      <EmployeeDetailClient employeeId={id} />
    </AppShell>
  );
}
