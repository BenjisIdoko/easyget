import { redirect } from "next/navigation";
import { ShieldOff } from "lucide-react";
import { getAdminSession } from "@/lib/admin-session";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { signOut } from "../actions";

// The whole admin reads the staff session, so it renders per request instead of from a static shell.
export const instant = false;

export default async function NoAccessPage() {
  const session = await getAdminSession();
  if (session.status === "anonymous") redirect("/admin/login");
  if (session.status === "admin") redirect("/admin");

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 py-12">
      <Card>
        <CardHeader className="space-y-3">
          <span className="grid size-11 place-items-center rounded-xl bg-red-50 text-destructive">
            <ShieldOff className="size-5" aria-hidden />
          </span>
          <div>
            <CardTitle className="font-display text-2xl">No access</CardTitle>
            <CardDescription className="mt-1.5 leading-relaxed">
              {session.email} is signed in, but isn&apos;t on the EasyGet staff list. Ask the owner to add you, or
              sign in with a different account.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <form action={signOut}>
            <Button type="submit" size="lg" className="h-11 w-full">
              Sign out
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
