import { Suspense } from "react";
import Link from "next/link";
import { XCircle } from "lucide-react";
import { ClearCartOnMount } from "@/components/clear-cart-on-mount";
import { OrderStatusView } from "@/components/order-status-view";
import { getOrderByReference } from "@/lib/order-lookup";

// searchParams is runtime-only data, so the part of the page that reads it
// has to sit inside a Suspense boundary for the route to prerender at all.
async function SuccessContent(props: PageProps<"/checkout/success">) {
  const { ref } = (await props.searchParams) as { ref?: string };
  const order = ref ? await getOrderByReference(ref) : null;

  if (!order) {
    return (
      <section className="container-page flex flex-col items-center py-24 text-center">
        <span className="grid h-14 w-14 place-items-center rounded-full bg-red-50 text-danger">
          <XCircle className="h-7 w-7" />
        </span>
        <h1 className="mt-5 font-display text-2xl font-semibold">We couldn&apos;t find this order</h1>
        <p className="mt-2 max-w-md text-sm text-muted">
          Check the link you were given, or place your order again.
        </p>
        <Link href="/" className="pill-btn mt-6">
          Back to EasyGet
        </Link>
      </section>
    );
  }

  return (
    <>
      <ClearCartOnMount />
      <OrderStatusView order={order} />
    </>
  );
}

export default function CheckoutSuccessPage(props: PageProps<"/checkout/success">) {
  return (
    <Suspense fallback={null}>
      <SuccessContent {...props} />
    </Suspense>
  );
}
