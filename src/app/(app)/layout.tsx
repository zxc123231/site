import { AppShell } from "@/components/app/app-shell";
import { getSidebarInvestigations } from "@/lib/data";
import { requireUser } from "@/lib/auth";
import { getAccessInfo } from "@/lib/subscription";

export default async function AppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const user = await requireUser();
  const access = getAccessInfo(user.id);
  const investigations = getSidebarInvestigations(user.id);

  return (
    <AppShell user={user} access={access} investigations={investigations}>
      {children}
    </AppShell>
  );
}
