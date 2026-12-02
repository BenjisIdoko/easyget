import Link from "next/link";
import { AlertCircle, Search, ShieldAlert, ShieldCheck } from "lucide-react";
import { createSessionClient } from "@/lib/supabase/server";
import { formatNaira } from "@/lib/format";
import { formatLagosDateTime } from "@/lib/lagos-time";
import { sanitizeSearchQuery } from "@/lib/admin-order-format";
import type { GroupStatus, OrderStatus } from "@/lib/order-status";
import {
  ORDER_STATUS_LABEL,
  OrderStatusPill,
  PaymentStatusPill,
  type PaymentStatus,
} from "@/components/admin/status-pill";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

// The whole admin reads the staff session, so it renders per request instead of from a static shell.
export const instant = false;

type StatusFilter = "all" | "open" | OrderStatus;
type PaymentFilter = "all" | PaymentStatus;

const STATUS_TABS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "open", label: "Open" },
  { value: "new", label: ORDER_STATUS_LABEL.new },
  { value: "confirmed", label: ORDER_STATUS_LABEL.confirmed },
  { value: "out_for_delivery", label: ORDER_STATUS_LABEL.out_for_delivery },
  { value: "delivered", label: ORDER_STATUS_LABEL.delivered },
  { value: "cancelled", label: ORDER_STATUS_LABEL.cancelled },
];

interface OrderListRow {
  id: string;
  reference: string;
  full_name: string;
  phone: string;
  status: OrderStatus;
  payment_status: PaymentStatus;
  total_naira: number;
  created_at: string;
  order_groups: { id: string; label: string; status: GroupStatus }[] | null;
  order_items: { group_id: string; requires_prescription: boolean; prescription_checked: boolean }[] | null;
}

function firstParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

function buildOrdersHref(params: {
  status: StatusFilter;
  payment: PaymentFilter;
  rx: boolean;
  q: string;
}): string {
  const sp = new URLSearchParams();
  if (params.status !== "all") sp.set("status", params.status);
  if (params.payment !== "all") sp.set("payment", params.payment);
  if (params.rx) sp.set("rx", "1");
  if (params.q) sp.set("q", params.q);
  const qs = sp.toString();
  return qs ? `/admin/orders?${qs}` : "/admin/orders";
}

export default async function OrdersPage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await props.searchParams;
  const rawStatus = firstParam(sp.status);
  const statusFilter: StatusFilter = STATUS_TABS.some((t) => t.value === rawStatus)
    ? (rawStatus as StatusFilter)
    : "all";
  const rawPayment = firstParam(sp.payment);
  const paymentFilter: PaymentFilter =
    rawPayment === "unpaid" || rawPayment === "paid" ? rawPayment : "all";
  const rxOnly = firstParam(sp.rx) === "1";
  const rawQuery = firstParam(sp.q);
  const queryText = sanitizeSearchQuery(rawQuery);

  const supabase = await createSessionClient();

  let rxOrderIds: string[] | null = null;
  if (rxOnly) {
    const { data: rxRows } = await supabase
      .from("order_items")
      .select("order_id")
      .eq("requires_prescription", true);
    rxOrderIds = [...new Set((rxRows ?? []).map((r) => r.order_id as string))];
  }

  let orders: OrderListRow[] = [];
  let loadError: string | null = null;

  if (!rxOnly || (rxOrderIds && rxOrderIds.length > 0)) {
    let query = supabase
      .from("orders")
      .select(
        "id, reference, full_name, phone, status, payment_status, total_naira, created_at, order_groups(id, label, status), order_items(group_id, requires_prescription, prescription_checked)"
      )
      .order("created_at", { ascending: false })
      .limit(200);

    if (statusFilter === "open") {
      query = query.in("status", ["new", "confirmed", "out_for_delivery"]);
    } else if (statusFilter !== "all") {
      query = query.eq("status", statusFilter);
    }

    if (paymentFilter !== "all") {
      query = query.eq("payment_status", paymentFilter);
    }

    if (rxOrderIds) {
      query = query.in("id", rxOrderIds);
    }

    if (queryText) {
      query = query.or(
        `reference.ilike."*${queryText}*",full_name.ilike."*${queryText}*",phone.ilike."*${queryText}*"`
      );
    }

    const { data, error } = await query;
    if (error) {
      loadError = error.message;
    } else {
      orders = (data ?? []) as OrderListRow[];
    }
  }

  const hasFilters = Boolean(queryText) || statusFilter !== "all" || paymentFilter !== "all" || rxOnly;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Orders</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {orders.length} {orders.length === 1 ? "order" : "orders"} shown · newest first
        </p>
      </div>

      {/* Search + filter toolbar */}
      <Card className="py-4">
        <CardContent className="space-y-3 px-4">
          <form action="/admin/orders" method="get" className="flex flex-wrap gap-2">
            {statusFilter !== "all" && <input type="hidden" name="status" value={statusFilter} />}
            {paymentFilter !== "all" && <input type="hidden" name="payment" value={paymentFilter} />}
            {rxOnly && <input type="hidden" name="rx" value="1" />}
            <div className="relative min-w-[200px] flex-1">
              <label htmlFor="orders-search" className="sr-only">
                Search by reference, customer name or phone
              </label>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                id="orders-search"
                type="search"
                name="q"
                defaultValue={rawQuery}
                placeholder="Search reference, name or phone…"
                className="h-11 pl-9"
              />
            </div>
            <Button type="submit" className="min-h-11 px-5">
              Search
            </Button>
            {hasFilters && (
              <Button asChild variant="outline" className="min-h-11">
                <Link href="/admin/orders">Reset</Link>
              </Button>
            )}
          </form>

          <Separator />

          {/* Status filters */}
          <div className="flex flex-wrap gap-1.5" role="navigation" aria-label="Filter orders by status">
            {STATUS_TABS.map((tab) => {
              const active = statusFilter === tab.value;
              return (
                <Button
                  key={tab.value}
                  asChild
                  size="sm"
                  variant={active ? "default" : "outline"}
                  className="min-h-11 rounded-full px-3.5 text-xs font-semibold"
                >
                  <Link href={buildOrdersHref({ status: tab.value, payment: paymentFilter, rx: rxOnly, q: rawQuery })}>
                    {tab.label}
                  </Link>
                </Button>
              );
            })}
          </div>

          {/* Prescription + payment toggles */}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              asChild
              size="sm"
              variant={rxOnly ? "default" : "outline"}
              className={cn(
                "min-h-11 rounded-full px-3.5 text-xs font-semibold",
                rxOnly && "bg-pharmacy text-white hover:bg-pharmacy/90"
              )}
            >
              <Link href={buildOrdersHref({ status: statusFilter, payment: paymentFilter, rx: !rxOnly, q: rawQuery })}>
                <ShieldAlert className="size-3.5" aria-hidden />
                Has prescription items
              </Link>
            </Button>

            <Button
              asChild
              size="sm"
              variant={paymentFilter === "unpaid" ? "default" : "outline"}
              className={cn(
                "min-h-11 rounded-full px-3.5 text-xs font-semibold",
                paymentFilter === "unpaid" && "bg-food text-white hover:bg-food/90"
              )}
            >
              <Link
                href={buildOrdersHref({
                  status: statusFilter,
                  payment: paymentFilter === "unpaid" ? "all" : "unpaid",
                  rx: rxOnly,
                  q: rawQuery,
                })}
              >
                Unpaid only
              </Link>
            </Button>

            <Button
              asChild
              size="sm"
              variant={paymentFilter === "paid" ? "default" : "outline"}
              className={cn(
                "min-h-11 rounded-full px-3.5 text-xs font-semibold",
                paymentFilter === "paid" && "bg-pharmacy text-white hover:bg-pharmacy/90"
              )}
            >
              <Link
                href={buildOrdersHref({
                  status: statusFilter,
                  payment: paymentFilter === "paid" ? "all" : "paid",
                  rx: rxOnly,
                  q: rawQuery,
                })}
              >
                Paid only
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {loadError && (
        <Alert variant="destructive">
          <AlertCircle className="size-4" aria-hidden />
          <AlertDescription>Could not load orders: {loadError}</AlertDescription>
        </Alert>
      )}

      {orders.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="font-display text-base font-semibold">No matching orders</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {hasFilters
                ? "Try clearing a filter or search term."
                : "Orders placed on the storefront will show up here."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Mobile cards (< md) */}
          <ul className="space-y-3 md:hidden">
            {orders.map((order) => {
              const groups = order.order_groups ?? [];
              const items = order.order_items ?? [];
              const cancelledGroupIds = new Set(groups.filter((g) => g.status === "cancelled").map((g) => g.id));
              const rxItems = items.filter((i) => i.requires_prescription);
              const uncheckedRx = rxItems.filter(
                (i) => !i.prescription_checked && !cancelledGroupIds.has(i.group_id)
              ).length;

              return (
                <li key={order.id}>
                  <Link href={`/admin/orders/${order.id}`} className="block">
                    <Card className="py-4 transition hover:border-brand/40">
                      <CardContent className="space-y-2.5 px-4">
                        <div className="flex items-start justify-between gap-2">
                          <code className="text-sm font-semibold text-foreground">{order.reference}</code>
                          <span className="font-display text-base font-semibold tabular-nums">
                            {formatNaira(order.total_naira)}
                          </span>
                        </div>

                        <div>
                          <p className="text-sm font-medium text-foreground">{order.full_name}</p>
                          <p className="text-xs text-muted-foreground">
                            {order.phone} · {formatLagosDateTime(order.created_at)}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <OrderStatusPill status={order.status} />
                          <PaymentStatusPill status={order.payment_status} />
                          {rxItems.length > 0 && (
                            <Badge
                              variant="outline"
                              className={
                                uncheckedRx > 0
                                  ? "border-destructive/20 bg-red-50 text-destructive"
                                  : "border-pharmacy/20 bg-pharmacy-light text-pharmacy"
                              }
                            >
                              {uncheckedRx > 0 ? (
                                <>
                                  <ShieldAlert className="size-3" aria-hidden /> Rx unchecked ({uncheckedRx})
                                </>
                              ) : (
                                <>
                                  <ShieldCheck className="size-3" aria-hidden /> Rx checked
                                </>
                              )}
                            </Badge>
                          )}
                        </div>

                        {groups.length > 0 && (
                          <p className="truncate text-xs text-muted-foreground">
                            {groups.map((g) => g.label).join(" · ")}
                          </p>
                        )}
                      </CardContent>
                    </Card>
                  </Link>
                </li>
              );
            })}
          </ul>

          {/* Desktop shadcn Table (>= md) */}
          <Card className="hidden overflow-hidden py-0 md:block">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="pl-4">Order</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Parts</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="pr-4 text-right">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.map((order) => {
                  const groups = order.order_groups ?? [];
                  const items = order.order_items ?? [];
                  const cancelledGroupIds = new Set(groups.filter((g) => g.status === "cancelled").map((g) => g.id));
                  const rxItems = items.filter((i) => i.requires_prescription);
                  const uncheckedRx = rxItems.filter(
                    (i) => !i.prescription_checked && !cancelledGroupIds.has(i.group_id)
                  ).length;

                  return (
                    <TableRow key={order.id}>
                      <TableCell className="pl-4 align-top">
                        <Link
                          href={`/admin/orders/${order.id}`}
                          className="inline-flex min-h-11 flex-col justify-center font-semibold text-brand-dark hover:text-brand"
                        >
                          <code>{order.reference}</code>
                          <span className="text-xs font-normal text-muted-foreground">
                            {formatLagosDateTime(order.created_at)}
                          </span>
                        </Link>
                      </TableCell>
                      <TableCell className="align-top">
                        <p className="font-medium text-foreground">{order.full_name}</p>
                        <p className="text-xs text-muted-foreground">{order.phone}</p>
                      </TableCell>
                      <TableCell className="align-top">
                        <p className="max-w-xs truncate text-xs text-foreground">
                          {groups.map((g) => g.label).join(", ") || "—"}
                        </p>
                        {rxItems.length > 0 && (
                          <Badge
                            variant="outline"
                            className={cn(
                              "mt-1 text-[11px]",
                              uncheckedRx > 0
                                ? "border-destructive/20 bg-red-50 text-destructive"
                                : "border-pharmacy/20 bg-pharmacy-light text-pharmacy"
                            )}
                          >
                            {uncheckedRx > 0 ? `Rx unchecked (${uncheckedRx})` : "Rx checked"}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="align-top">
                        <div className="flex flex-wrap gap-1.5">
                          <OrderStatusPill status={order.status} />
                          <PaymentStatusPill status={order.payment_status} />
                        </div>
                      </TableCell>
                      <TableCell className="pr-4 text-right align-top font-semibold tabular-nums">
                        {formatNaira(order.total_naira)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>
        </>
      )}
    </div>
  );
}
