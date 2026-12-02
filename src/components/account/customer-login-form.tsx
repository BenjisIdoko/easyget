"use client";

import { useActionState } from "react";
import Link from "next/link";
import { AlertCircle, Loader2 } from "lucide-react";
import { signInCustomer, type AuthFormState } from "@/app/(shop)/account/actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function CustomerLoginForm({ nextPath }: { nextPath?: string }) {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(signInCustomer, {
    error: null,
  });

  return (
    <form action={action} className="space-y-4">
      {nextPath && <input type="hidden" name="next" value={nextPath} />}

      {state.error && (
        <Alert variant="destructive">
          <AlertCircle className="size-4" aria-hidden />
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}

      <div className="space-y-2">
        <Label htmlFor="cust-login-email">Email</Label>
        <Input
          id="cust-login-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          defaultValue={state.email}
          className="h-11"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="cust-login-password">Password</Label>
        <Input
          id="cust-login-password"
          name="password"
          type="password"
          required
          autoComplete="current-password"
          className="h-11"
        />
      </div>

      <Button type="submit" disabled={pending} size="lg" className="h-11 w-full">
        {pending ? (
          <>
            <Loader2 className="size-4 animate-spin" aria-hidden /> Signing in…
          </>
        ) : (
          "Sign in"
        )}
      </Button>

      <p className="pt-1 text-center text-sm text-muted-foreground">
        New to EasyGet?{" "}
        <Link
          href={nextPath ? `/account/signup?next=${encodeURIComponent(nextPath)}` : "/account/signup"}
          className="font-semibold text-brand hover:underline"
        >
          Create an account
        </Link>
      </p>
    </form>
  );
}
