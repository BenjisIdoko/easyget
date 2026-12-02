import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin-session";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LoginForm } from "./login-form";

// The whole admin reads the staff session, so it renders per request instead of from a static shell.
export const instant = false;

export default async function AdminLoginPage() {
  const session = await getAdminSession();
  if (session.status === "admin") redirect("/admin");
  if (session.status === "not-admin") redirect("/admin/no-access");

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 py-12">
      <Card className="shadow-sm">
        <CardHeader className="space-y-3">
          <span className="grid size-11 place-items-center rounded-xl bg-brand font-display text-sm font-semibold text-white">
            EG
          </span>
          <div>
            <CardTitle className="font-display text-2xl">EasyGet Admin</CardTitle>
            <CardDescription className="mt-1">Sign in with your staff account.</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <LoginForm />
        </CardContent>
      </Card>
    </main>
  );
}
