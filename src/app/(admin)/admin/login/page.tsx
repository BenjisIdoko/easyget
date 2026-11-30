import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin-session";
import { LoginForm } from "./login-form";

// The whole admin reads the staff session, so it renders per request instead of from a static shell.
export const instant = false;

export default async function AdminLoginPage() {
  const session = await getAdminSession();
  if (session.status === "admin") redirect("/admin");
  if (session.status === "not-admin") redirect("/admin/no-access");

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-5 py-12">
      <span className="grid h-11 w-11 place-items-center rounded-2xl bg-brand text-sm font-semibold text-white">EG</span>
      <h1 className="mt-4 font-display text-2xl font-semibold">EasyGet admin</h1>
      <p className="mt-1 text-sm text-muted">Sign in with your staff account.</p>
      <LoginForm />
    </main>
  );
}
