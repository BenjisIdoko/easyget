import Link from "next/link";
import { CheckCircle2, XCircle } from "lucide-react";
import { formatNaira } from "@/lib/format";
import type { PublicOrder } from "@/lib/public-order";
import type { OrderStatus } from "@/lib/order-status";

const HEADLINE: Record<OrderStatus, string> = {
  new: "Order received",
  confirmed: "Order confirmed",
  out_for_delivery: "On its way",
  delivered: "Delivered",
  cancelled: "Order cancelled",
};

/** The customer's view of their order: status, items by restaurant and the amount to pay on delivery. */
export function OrderStatusView({ order }: { order: PublicOrder }) {
  const cancelled = order.status === "cancelled";
  const feeKnown = order.deliveryFeeNaira > 0;
  const Icon = cancelled ? XCircle : CheckCircle2;

  return (
    <section className="container-page flex flex-col items-center py-12 text-center sm:py-20">
      <span
        className={`pop-in grid h-14 w-14 place-items-center rounded-full ${
          cancelled ? "bg-red-50 text-danger" : "bg-pharmacy-light text-pharmacy"
        }`}
      >
        <Icon className="h-7 w-7" />
      </span>
      <h1 className="rise-in mt-5 font-display text-2xl font-semibold">{HEADLINE[order.status]}</h1>
      <p className="mt-2 max-w-md text-sm text-muted">
        Order <code>{order.reference}</code>.{" "}
        {order.status === "new" &&
          (feeKnown
            ? "Our team will contact you shortly to confirm your delivery time."
            : "Our team will contact you to confirm the delivery fee and time.")}
        {order.status === "confirmed" && "We're preparing it now."}
        {order.status === "out_for_delivery" && "Your rider is on the way. Have your payment ready."}
        {order.status === "delivered" && "Thank you for ordering with EasyGet."}
        {cancelled && "If you didn't expect this, please contact us."}
      </p>

      <div className="mt-6 w-full max-w-md space-y-4 rounded-3xl bg-surface p-5 text-left shadow-sm shadow-brand/5">
        {order.groups.map((g) => (
          <div key={g.label} className={g.status === "cancelled" ? "opacity-50" : ""}>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">
              {g.label}
              {g.status === "cancelled" && " (cancelled)"}
            </p>
            <ul className="mt-1.5 space-y-1 text-sm">
              {g.items.map((i) => (
                <li key={i.name} className="flex justify-between gap-3">
                  <span className="text-muted">
                    {i.name} × {i.quantity}
                  </span>
                  <span className="font-medium">{formatNaira(i.unitPriceNaira * i.quantity)}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div className="space-y-1 border-t border-border pt-3 text-sm">
          <div className="flex justify-between">
            <span className="text-muted">Delivery fee</span>
            <span className="font-medium">{feeKnown ? formatNaira(order.deliveryFeeNaira) : "Confirmed by our team"}</span>
          </div>
          <div className="flex justify-between font-semibold">
            <span>{order.paymentStatus === "paid" ? "Total paid" : "Total to pay on delivery"}</span>
            <span>{formatNaira(order.totalNaira)}</span>
          </div>
        </div>
      </div>

      <Link href="/" className="pill-btn mt-6">
        Back to EasyGet
      </Link>
    </section>
  );
}
