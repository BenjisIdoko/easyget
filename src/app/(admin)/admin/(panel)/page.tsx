import Link from "next/link";
import { AlertCircle, ArrowRight, Banknote, Bell, Calendar, ClipboardList, PackageX } from "lucide-react";
import { createSessionClient } from "@/lib/supabase/server";
import { formatNaira } from "@/lib/format";
import { formatLagosDateTime, formatLagosDayLabel, lagosDayStartIso } from "@/lib/lagos-time";
import type { OrderStatus } from "@/lib/order-status";
import { OrderStatusPill, PaymentStatusPill, type PaymentStatus } from "@/components/admin/status-pill";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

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
      hint: "Waiting to be reviewed",
      href: "/admin/orders?status=new",
      icon: Bell,
      tone: newCount > 0 ? "bg-brand-light text-brand-dark" : "bg-muted text-muted-foreground",
    },
    {
      label: "Open orders",
      value: openCount,
      hint: "In progress today",
      href: "/admin/orders?status=open",
      icon: ClipboardList,
      tone: "bg-food-light text-food-dark",
    },
    {
      label: "Delivered, unpaid",
      value: unpaidDeliveredCount,
      hint: "Cash collection pending",
      href: "/admin/orders?status=delivered&payment=unpaid",
      icon: Banknote,
      tone: unpaidDeliveredCount > 0 ? "bg-red-50 text-destructive" : "bg-pharmacy-light text-pharmacy",
    },
    {
      label: "Sold-out items",
      value: soldOutCount,
      hint: "Marked out of stock",
      href: "/admin/products?stock=out",
      icon: PackageX,
      tone: "bg-muted text-muted-foreground",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Dashboard</h1>
          <div className="mt-1 flex items-center gap-2">
            <Badge variant="secondary" className="gap-1 font-medium text-muted-foreground">
              <Calendar className="size-3" aria-hidden />
              Lagos day · {formatLagosDayLabel(now)}
            </Badge>
          </div>
        </div>
        <Button asChild size="lg" className="min-h-11">
          <Link href="/admin/orders">
            View all orders
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </Button>
      </div>

      {queryError && (
        <Alert variant="destructive">
          <AlertCircle className="size-4" aria-hidden />
          <AlertDescription>
            Some dashboard figures could not be loaded: {queryError.message}
          </AlertDescription>
        </Alert>
      )}

      {/* Today's order total */}
      <Card>
        <CardHeader className="pb-2">
          <CardDescription className="text-xs font-semibold uppercase tracking-wide">
            Today&apos;s order total
          </CardDescription>
          <CardTitle className="font-display text-3xl font-semibold tabular-nums sm:text-4xl">
            {formatNaira(todayTotal)}
          </CardTitle>
          <CardAction>
            <Badge variant="outline" className="text-muted-foreground">
              {todayCount === 0
                ? "0 orders today"
                : `${todayCount} ${todayCount === 1 ? "order" : "orders"}`}
            </Badge>
          </CardAction>
        </CardHeader>
        <CardContent>
          <p className="text-xs text-muted-foreground">
            Sum of non-cancelled orders placed since 00:00 WAT (Africa/Lagos).
          </p>
        </CardContent>
      </Card>

      {/* Actionable KPI cards */}
      <section aria-label="Summary counts" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {cards.map(({ label, value, hint, href, icon: Icon, tone }) => (
          <Link key={label} href={href} className="group block focus-visible:outline-none">
            <Card className="h-full gap-4 py-5 transition hover:border-brand/40 hover:shadow-md group-focus-visible:ring-2 group-focus-visible:ring-ring">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 px-5 pb-0">
                <span className={`grid size-9 place-items-center rounded-lg ${tone}`}>
                  <Icon className="size-4" aria-hidden />
                </span>
                <ArrowRight
                  className="size-4 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-brand"
                  aria-hidden
                />
              </CardHeader>
              <CardContent className="px-5">
                <p className="font-display text-2xl font-semibold tabular-nums">{value}</p>
                <p className="mt-1 text-sm font-semibold text-foreground">{label}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </section>

      {/* Recent orders */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <div>
            <CardTitle className="font-display text-lg">Recent orders</CardTitle>
            <CardDescription>Latest 5 orders placed on the storefront.</CardDescription>
          </div>
          <Button asChild variant="ghost" size="sm" className="min-h-11 gap-1 text-brand">
            <Link href="/admin/orders">
              All orders <ArrowRight className="size-4" aria-hidden />
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          {recentOrders.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border bg-muted/40 px-4 py-8 text-center text-sm text-muted-foreground">
              No orders yet. New orders placed on the storefront will appear here automatically.
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {recentOrders.map((order) => (
                <li key={order.id}>
                  <Link
                    href={`/admin/orders/${order.id}`}
                    className="flex min-h-14 flex-wrap items-center justify-between gap-3 rounded-lg px-2 py-3 transition hover:bg-muted/60"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <code className="text-sm font-semibold text-foreground">{order.reference}</code>
                        <OrderStatusPill status={order.status} />
                        <PaymentStatusPill status={order.payment_status} />
                      </div>
                      <p className="mt-1 truncate text-xs text-muted-foreground">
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
        </CardContent>
      </Card>
    </div>
  );
}
