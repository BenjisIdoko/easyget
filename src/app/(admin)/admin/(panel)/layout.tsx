import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/admin-shell";
import { getAdminSession } from "@/lib/admin-session";

/** Everything inside the panel needs a signed-in admin. */
// The whole admin reads the staff session, so it renders per request instead of from a static shell.
export const instant = false;

export default async function PanelLayout({ children }: LayoutProps<"/admin">) {
  const session = await getAdminSession();
  if (session.status === "anonymous") redirect("/admin/login");
  if (session.status === "not-admin") redirect("/admin/no-access");

  return (
    <AdminShell email={session.email} isPharmacist={session.isPharmacist}>
      {children}
    </AdminShell>
  );
}
