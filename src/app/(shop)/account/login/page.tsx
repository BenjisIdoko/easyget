import Link from "next/link";
import { redirect } from "next/navigation";
import { getCustomerSession } from "@/lib/customer-session";
import { CustomerLoginForm } from "@/components/account/customer-login-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const instant = false;

export default async function CustomerLoginPage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await getCustomerSession();
  const sp = await props.searchParams;
  const rawNext = Array.isArray(sp.next) ? sp.next[0] : sp.next;
  const nextPath =
    rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//") && !rawNext.startsWith("/admin")
      ? rawNext
      : undefined;

  if (session.status === "authenticated") {
    redirect(nextPath ?? "/account");
  }

  return (
    <section className="container-page mx-auto max-w-md pt-6 pb-10 lg:pt-10 lg:pb-12">
      <Card>
        <CardHeader>
          <CardTitle className="font-display text-2xl">
            <h1>Sign in</h1>
          </CardTitle>
          <CardDescription>
            Save your delivery details and track all your EasyGet orders in one place.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CustomerLoginForm nextPath={nextPath} />
        </CardContent>
      </Card>
      <p className="mt-4 text-center text-xs text-muted">
        Prefer not to sign in?{" "}
        <Link href="/checkout" className="font-semibold text-brand hover:underline">
          Continue as a guest at checkout
        </Link>
        .
      </p>
    </section>
  );
}
