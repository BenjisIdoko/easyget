import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin-session";
import { signOut } from "../actions";

// The whole admin reads the staff session, so it renders per request instead of from a static shell.
export const instant = false;

export default async function NoAccessPage() {
  const session = await getAdminSession();
  if (session.status === "anonymous") redirect("/admin/login");
  if (session.status === "admin") redirect("/admin");

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-5 py-12">
      <h1 className="font-display text-2xl font-semibold">No access</h1>
      <p className="mt-2 text-sm text-muted">
        {session.email} is signed in, but isn&apos;t on the EasyGet staff list. Ask the owner to add you, or sign in
        with a different account.
      </p>
      <form action={signOut} className="mt-6">
        <button type="submit" className="pill-btn h-12 w-full">
          Sign out
        </button>
      </form>
    </main>
  );
}
