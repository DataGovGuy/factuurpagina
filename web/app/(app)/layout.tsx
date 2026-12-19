import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { ACTIVE_ORG_COOKIE } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { canWrite, getOrgContext, listOrganizations } from "@/lib/organization";

export const dynamic = "force-dynamic";

export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const preferredOrganizationId = (await cookies()).get(ACTIVE_ORG_COOKIE)?.value;
  const [context, organizations] = await Promise.all([
    getOrgContext(user.id, preferredOrganizationId),
    listOrganizations(user.id),
  ]);
  return (
    <AppShell
      user={{ name: user.name, email: user.email }}
      activeOrganization={context ? { id: context.organizationId, name: context.organizationName } : null}
      organizations={organizations}
      canCreate={context ? canWrite(context.role) : false}
    >
      {children}
    </AppShell>
  );
}
