"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Banknote, Loader2, User } from "lucide-react";
import { useCart } from "@/context/cart-context";
import { useCatalog } from "@/context/catalog-context";
import { createBrowserClient } from "@/lib/supabase/browser";
import { formatNaira } from "@/lib/format";

export default function CheckoutPage() {
  const { lines, subtotalNaira } = useCart();
  const router = useRouter();
  const { getProduct, storeSettings } = useCatalog();
  const deliveryFee = storeSettings.deliveryFeeNaira;
  const deliveryArea = storeSettings.deliveryArea;

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [signedInEmail, setSignedInEmail] = useState<string | null>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (error) errorRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [error]);

  const [form, setForm] = useState({
    fullName: "",
    phone: "",
    address: "",
    notes: "",
  });
  // Honeypot: hidden from people, filled by bots; the server refuses orders that fill it.
  const [website, setWebsite] = useState("");

  // Optional convenience: if the customer is signed in, pre-fill empty fields from their saved profile.
  useEffect(() => {
    let active = true;
    async function loadProfile() {
      let supabase: ReturnType<typeof createBrowserClient>;
      try {
        supabase = createBrowserClient();
      } catch {
        return;
      }
      const { data } = await supabase.auth.getUser();
      const user = data.user;
      if (!active || !user) return;

      setSignedInEmail(user.email ?? null);
      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, phone, default_address, delivery_notes")
        .eq("user_id", user.id)
        .maybeSingle();

      if (!active) return;
      const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
      const savedName = profile?.full_name || (typeof meta.full_name === "string" ? meta.full_name : "");
      const savedPhone = profile?.phone || (typeof meta.phone === "string" ? meta.phone : "");
      const savedAddress = profile?.default_address ?? "";
      const savedNotes = profile?.delivery_notes ?? "";

      setForm((prev) => ({
        fullName: prev.fullName || savedName,
        phone: prev.phone || savedPhone,
        address: prev.address || savedAddress,
        notes: prev.notes || savedNotes,
      }));
    }
    void loadProfile();
    return () => {
      active = false;
    };
  }, []);

  const items = lines
    .map((line) => ({ line, product: getProduct(line.productId) }))
    .filter((x) => x.product);

  if (items.length === 0) {
    return (
      <section className="container-page flex flex-col items-center py-16 text-center">
        <h1 className="font-display text-2xl font-semibold">Nothing to check out</h1>
        <p className="mt-2 text-sm text-muted">Add items to your cart first.</p>
        <Link href="/pharmacy" className="pill-btn mt-6">
          Browse the pharmacy
        </Link>
      </section>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lines, customer: form, website }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "Something went wrong. Please try again.");
        setSubmitting(false);
        return;
      }

      router.push(`/checkout/success?ref=${data.reference}`);
    } catch {
      setError("Could not place your order. Please check your connection and try again.");
      setSubmitting(false);
    }
  }

  return (
    <section className="container-page grid gap-8 pb-10 pt-6 lg:grid-cols-3 lg:gap-10 lg:pb-12 lg:pt-10">
      <form onSubmit={handleSubmit} className="space-y-5 lg:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="font-display text-2xl font-semibold">Checkout</h1>
          {signedInEmail ? (
            <Link
              href="/account"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-brand-light px-3.5 text-xs font-semibold text-brand-dark hover:bg-brand hover:text-white"
            >
              <User className="h-3.5 w-3.5" aria-hidden />
              {signedInEmail}
            </Link>
          ) : (
            <Link
              href="/account/login?next=/checkout"
              className="inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold text-brand hover:underline"
            >
              <User className="h-3.5 w-3.5" aria-hidden />
              Sign in to pre-fill &amp; track orders
            </Link>
          )}
        </div>

        {error && (
          <p ref={errorRef} role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-danger">
            {error}
          </p>
        )}

        <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
          <label>
            Website
            <input
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </label>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name">
            <input
              required
              autoComplete="name"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              className="input"
            />
          </Field>
          <Field label="Phone number">
            <input
              required
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="input"
            />
          </Field>
        </div>

        <Field label="Delivery address">
          <textarea
            required
            rows={3}
            autoComplete="street-address"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            className="input"
          />
        </Field>

        <Field label="Notes for the rider or pharmacist (optional)">
          <textarea
            rows={2}
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            className="input"
          />
        </Field>

        <div className="flex items-start gap-3 rounded-2xl bg-pharmacy-light px-4 py-3 text-sm text-pharmacy">
          <Banknote className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          <p>
            <span className="font-semibold">Pay on delivery.</span> Nothing to
            pay now. Pay the rider in cash or by transfer when your order
            arrives.
          </p>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="pill-btn h-14 w-full"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Placing order…
            </>
          ) : (
            `Place order · ${formatNaira(subtotalNaira + deliveryFee)}`
          )}
        </button>
      </form>

      <div className="h-fit rounded-3xl bg-surface p-6 shadow-sm shadow-brand/5">
        <h2 className="font-display text-lg font-semibold">Order summary</h2>
        <ul className="mt-4 space-y-3 text-sm">
          {items.map(({ line, product }) => (
            <li key={line.productId} className="flex justify-between gap-4">
              <span className="text-muted">
                {product!.name} × {line.quantity}
              </span>
              <span className="shrink-0 font-medium">
                {formatNaira(product!.priceNaira * line.quantity)}
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-4 space-y-1.5 border-t border-border pt-4 text-sm">
          <div className="flex justify-between">
            <span className="text-muted">Subtotal</span>
            <span className="font-medium">{formatNaira(subtotalNaira)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted">Delivery ({deliveryArea})</span>
            <span className="font-medium">{formatNaira(deliveryFee)}</span>
          </div>
          <div className="flex justify-between pt-2 text-base font-semibold">
            <span>Total</span>
            <span>{formatNaira(subtotalNaira + deliveryFee)}</span>
          </div>
        </div>
        <p className="mt-3 text-xs text-muted">
          Flat {formatNaira(deliveryFee)} delivery within {deliveryArea}, paid on delivery with your order.
        </p>
      </div>
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <div className="mt-1.5">{children}</div>
    </label>
  );
}
