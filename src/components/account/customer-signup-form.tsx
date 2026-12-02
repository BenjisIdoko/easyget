"use client";

import { useActionState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { signUpCustomer, type AuthFormState } from "@/app/(shop)/account/actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function CustomerSignupForm({ nextPath }: { nextPath?: string }) {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(signUpCustomer, {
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

      {state.notice && (
        <Alert className="border-pharmacy/30 bg-pharmacy-light/70 text-pharmacy">
          <CheckCircle2 className="size-4" aria-hidden />
          <AlertDescription className="text-pharmacy">{state.notice}</AlertDescription>
        </Alert>
      )}

      <div className="space-y-2">
        <Label htmlFor="cust-signup-name">Full name</Label>
        <Input
          id="cust-signup-name"
          name="fullName"
          type="text"
          required
          maxLength={100}
          autoComplete="name"
          defaultValue={state.fullName}
          placeholder="e.g. Ada Obi"
          className="h-11"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="cust-signup-phone">Phone number</Label>
        <Input
          id="cust-signup-phone"
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          defaultValue={state.phone}
          placeholder="0801 234 5678"
          className="h-11"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="cust-signup-email">Email</Label>
        <Input
          id="cust-signup-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          defaultValue={state.email}
          className="h-11"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="cust-signup-password">Password (at least 8 characters)</Label>
        <Input
          id="cust-signup-password"
          name="password"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          className="h-11"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="cust-signup-address">Default delivery address (optional)</Label>
        <Textarea
          id="cust-signup-address"
          name="defaultAddress"
          rows={2}
          maxLength={300}
          placeholder="House number, street, landmark in Ushafa…"
        />
      </div>

      <Button type="submit" disabled={pending} size="lg" className="h-11 w-full">
        {pending ? (
          <>
            <Loader2 className="size-4 animate-spin" aria-hidden /> Creating account…
          </>
        ) : (
          "Create account"
        )}
      </Button>

      <p className="pt-1 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link
          href={nextPath ? `/account/login?next=${encodeURIComponent(nextPath)}` : "/account/login"}
          className="font-semibold text-brand hover:underline"
        >
          Sign in
        </Link>
      </p>
    </form>
  );
}
