import Link from "next/link";
import { ArrowRight, Banknote, Bell, ClipboardList, PackageX } from "lucide-react";
import { createSessionClient } from "@/lib/supabase/server";
import { formatNaira } from "@/lib/format";
import { formatLagosDateTime, formatLagosDayLabel, lagosDayStartIso } from "@/lib/lagos-time";
import type { OrderStatus } from "@/lib/order-status";
import { OrderStatusPill, PaymentStatusPill, type PaymentStatus } from "@/components/admin/status-pill";

// The whole admin reads the staff session, so it renders per request instead of from a static shell.
export const instant = false;

interface RecentOrderRow {
  id: string;
  reference: string;
  full_name: string;
  status: OrderStatus;
  payment_status: PaymentStatus;
  total_naira: number;
  created_at: string;
}

export default async function DashboardPage() {
  const supabase = await createSessionClient();
  const now = new Date();
  const dayStart = lagosDayStartIso(now);

  const [newOrdersRes, openOrdersRes, unpaidDeliveredRes, soldOutRes, todayOrdersRes, recentOrdersRes] =
    await Promise.all([
      supabase.from("orders").select("id", { count: "exact", head: true }).eq("status", "new"),
      supabase
        .from("orders")
        .select("id", { count: "exact", head: true })
        .in("status", ["new", "confirmed", "out_for_delivery"]),
      supabase
        .from("orders")
        .select("id", { count: "exact", head: true })
        .eq("status", "delivered")
        .eq("payment_status", "unpaid"),
      supabase.from("products").select("id", { count: "exact", head: true }).eq("in_stock", false),
      supabase
        .from("orders")
        .select("total_naira")
        .gte("created_at", dayStart)
        .neq("status", "cancelled"),
      supabase
        .from("orders")
        .select("id, reference, full_name, status, payment_status, total_naira, created_at")
        .order("created_at", { ascending: false })
        .limit(5),
    ]);

  const queryError =
    newOrdersRes.error ||
    openOrdersRes.error ||
    unpaidDeliveredRes.error ||
    soldOutRes.error ||
    todayOrdersRes.error ||
    recentOrdersRes.error;

  const newCount = newOrdersRes.count ?? 0;
  const openCount = openOrdersRes.count ?? 0;
  const unpaidDeliveredCount = unpaidDeliveredRes.count ?? 0;
  const soldOutCount = soldOutRes.count ?? 0;

  const todayRows = todayOrdersRes.data ?? [];
  const todayTotal = todayRows.reduce((sum, row) => sum + (row.total_naira ?? 0), 0);
  const todayCount = todayRows.length;

  const recentOrders = (recentOrdersRes.data ?? []) as RecentOrderRow[];

  const cards = [
    {
      label: "New orders",
      value: newCount,
      hint: newCount === 1 ? "Waiting to be reviewed" : "Waiting to be reviewed",
      href: "/admin/orders?status=new",
      icon: Bell,
      tone: newCount > 0 ? "bg-brand-light text-brand-dark" : "bg-background text-muted",
    },
    {
      label: "Open orders",
      value: openCount,
      hint: "Not yet delivered or cancelled",
      href: "/admin/orders?status=open",
      icon: ClipboardList,
      tone: "bg-food-light text-food-dark",
    },
    {
      label: "Delivered, unpaid",
      value: unpaidDeliveredCount,
      hint: "Cash collection to confirm",
      href: "/admin/orders?status=delivered&payment=unpaid",
      icon: Banknote,
      tone: unpaidDeliveredCount > 0 ? "bg-red-50 text-danger" : "bg-pharmacy-light text-pharmacy",
    },
    {
      label: "Sold-out items",
      value: soldOutCount,
      hint: "Marked out of stock",
      href: "/admin/products?stock=out",
      icon: PackageX,
      tone: "bg-background text-muted",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-semibold">Dashboard</h1>
          <p className="mt-1 text-sm text-muted">Lagos day · {formatLagosDayLabel(now)}</p>
        </div>
        <Link href="/admin/orders" className="pill-btn">
          View all orders
        </Link>
      </div>

      {queryError && (
        <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-danger">
          Some dashboard figures could not be loaded: {queryError.message}
        </p>
      )}

      {/* Today's order total */}
      <section className="rounded-3xl bg-surface p-5 ring-1 ring-border sm:p-6">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Today&apos;s order total</p>
        <div className="mt-2 flex flex-wrap items-baseline justify-between gap-3">
          <p className="font-display text-3xl font-semibold tabular-nums sm:text-4xl">
            {formatNaira(todayTotal)}
          </p>
          <p className="text-sm text-muted">
            {todayCount === 0
              ? "No non-cancelled orders yet today"
              : `${todayCount} ${todayCount === 1 ? "order" : "orders"} placed today (excluding cancelled)`}
          </p>
        </div>
      </section>

      {/* Actionable summary counts */}
      <section aria-label="Summary counts" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {cards.map(({ label, value, hint, href, icon: Icon, tone }) => (
          <Link
            key={label}
            href={href}
            className="press group flex min-h-32 flex-col justify-between rounded-3xl bg-surface p-4 ring-1 ring-border transition hover:ring-brand/40 sm:p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className={`grid h-9 w-9 place-items-center rounded-2xl ${tone}`}>
                <Icon className="h-4 w-4" aria-hidden />
              </span>
              <ArrowRight
                className="h-4 w-4 text-muted transition group-hover:translate-x-0.5 group-hover:text-brand"
                aria-hidden
              />
            </div>
            <div className="mt-4">
              <p className="font-display text-2xl font-semibold tabular-nums">{value}</p>
              <p className="mt-0.5 text-sm font-semibold text-foreground">{label}</p>
              <p className="mt-0.5 text-xs text-muted">{hint}</p>
            </div>
          </Link>
        ))}
      </section>

      {/* Recent orders */}
      <section className="rounded-3xl bg-surface p-5 ring-1 ring-border">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-lg font-semibold">Recent orders</h2>
          <Link
            href="/admin/orders"
            className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brand hover:text-brand-dark"
          >
            All orders <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>

        {recentOrders.length === 0 ? (
          <p className="mt-4 rounded-2xl bg-background px-4 py-6 text-center text-sm text-muted">
            No orders yet. New orders placed on the storefront will appear here automatically.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-border">
            {recentOrders.map((order) => (
              <li key={order.id}>
                <Link
                  href={`/admin/orders/${order.id}`}
                  className="press flex min-h-14 flex-wrap items-center justify-between gap-3 py-3 hover:text-brand"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <code className="text-sm font-semibold text-foreground">{order.reference}</code>
                      <OrderStatusPill status={order.status} />
                      <PaymentStatusPill status={order.payment_status} />
                    </div>
                    <p className="mt-1 truncate text-xs text-muted">
                      {order.full_name} · {formatLagosDateTime(order.created_at)}
                    </p>
                  </div>
                  <span className="text-sm font-semibold tabular-nums text-foreground">
                    {formatNaira(order.total_naira)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
