import Link from "next/link";
import { redirect } from "next/navigation";
import { getCustomerSession } from "@/lib/customer-session";
import { CustomerSignupForm } from "@/components/account/customer-signup-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const instant = false;

export default async function CustomerSignupPage(props: {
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
            <h1>Create account</h1>
          </CardTitle>
          <CardDescription>
            Faster checkout with saved delivery details and order history.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CustomerSignupForm nextPath={nextPath} />
        </CardContent>
      </Card>
      <p className="mt-4 text-center text-xs text-muted">
        Ordering once?{" "}
        <Link href="/checkout" className="font-semibold text-brand hover:underline">
          Guest checkout is always available
        </Link>
        .
      </p>
    </section>
  );
}
