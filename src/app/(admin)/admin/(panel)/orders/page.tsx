import Link from "next/link";
import { Search, ShieldAlert, ShieldCheck } from "lucide-react";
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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-semibold">Orders</h1>
          <p className="mt-1 text-sm text-muted">
            {orders.length} {orders.length === 1 ? "order" : "orders"} shown · newest first
          </p>
        </div>
      </div>

      {/* Search + filter controls */}
      <div className="space-y-3 rounded-3xl bg-surface p-4 ring-1 ring-border">
        <form action="/admin/orders" method="get" className="flex flex-wrap gap-2">
          {statusFilter !== "all" && <input type="hidden" name="status" value={statusFilter} />}
          {paymentFilter !== "all" && <input type="hidden" name="payment" value={paymentFilter} />}
          {rxOnly && <input type="hidden" name="rx" value="1" />}
          <label className="relative flex-1 min-w-[200px]">
            <span className="sr-only">Search by reference, customer name or phone</span>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden
            />
            <input
              type="search"
              name="q"
              defaultValue={rawQuery}
              placeholder="Search reference, name or phone…"
              className="input pl-10"
            />
          </label>
          <button type="submit" className="pill-btn">
            Search
          </button>
          {(queryText || statusFilter !== "all" || paymentFilter !== "all" || rxOnly) && (
            <Link
              href="/admin/orders"
              className="press inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold text-muted ring-1 ring-border hover:text-brand"
            >
              Reset
            </Link>
          )}
        </form>

        {/* Status pills */}
        <div className="flex flex-wrap gap-1.5" role="navigation" aria-label="Filter orders by status">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.value;
            return (
              <Link
                key={tab.value}
                href={buildOrdersHref({ status: tab.value, payment: paymentFilter, rx: rxOnly, q: rawQuery })}
                className={`press inline-flex min-h-11 items-center rounded-full px-3.5 text-xs font-semibold transition ${
                  active
                    ? "bg-ink text-white"
                    : "bg-background text-muted ring-1 ring-border hover:text-brand"
                }`}
              >
                {tab.label}
              </Link>
            );
          })}
        </div>

        {/* Prescription + payment toggles */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Link
            href={buildOrdersHref({ status: statusFilter, payment: paymentFilter, rx: !rxOnly, q: rawQuery })}
            className={`press inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition ${
              rxOnly
                ? "bg-pharmacy text-white"
                : "bg-background text-foreground ring-1 ring-border hover:ring-pharmacy"
            }`}
          >
            <ShieldAlert className="h-3.5 w-3.5" aria-hidden />
            Has prescription items
          </Link>

          <Link
            href={buildOrdersHref({
              status: statusFilter,
              payment: paymentFilter === "unpaid" ? "all" : "unpaid",
              rx: rxOnly,
              q: rawQuery,
            })}
            className={`press inline-flex min-h-11 items-center rounded-full px-3.5 text-xs font-semibold transition ${
              paymentFilter === "unpaid"
                ? "bg-food text-white"
                : "bg-background text-foreground ring-1 ring-border hover:ring-food"
            }`}
          >
            Unpaid only
          </Link>

          <Link
            href={buildOrdersHref({
              status: statusFilter,
              payment: paymentFilter === "paid" ? "all" : "paid",
              rx: rxOnly,
              q: rawQuery,
            })}
            className={`press inline-flex min-h-11 items-center rounded-full px-3.5 text-xs font-semibold transition ${
              paymentFilter === "paid"
                ? "bg-pharmacy text-white"
                : "bg-background text-foreground ring-1 ring-border hover:ring-pharmacy"
            }`}
          >
            Paid only
          </Link>
        </div>
      </div>

      {loadError && (
        <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-danger">
          Could not load orders: {loadError}
        </p>
      )}

      {orders.length === 0 ? (
        <div className="rounded-3xl bg-surface px-5 py-12 text-center ring-1 ring-border">
          <p className="font-display text-base font-semibold">No matching orders</p>
          <p className="mt-1 text-sm text-muted">
            {queryText || statusFilter !== "all" || paymentFilter !== "all" || rxOnly
              ? "Try clearing a filter or search term."
              : "Orders placed on the storefront will show up here."}
          </p>
        </div>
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
                  <Link
                    href={`/admin/orders/${order.id}`}
                    className="press block rounded-3xl bg-surface p-4 ring-1 ring-border transition hover:ring-brand/50"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <code className="text-sm font-semibold text-foreground">{order.reference}</code>
                      <span className="font-display text-base font-semibold tabular-nums">
                        {formatNaira(order.total_naira)}
                      </span>
                    </div>

                    <p className="mt-1 text-sm font-medium text-foreground">{order.full_name}</p>
                    <p className="text-xs text-muted">
                      {order.phone} · {formatLagosDateTime(order.created_at)}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      <OrderStatusPill status={order.status} />
                      <PaymentStatusPill status={order.payment_status} />
                      {rxItems.length > 0 && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
                            uncheckedRx > 0
                              ? "bg-red-50 text-danger"
                              : "bg-pharmacy-light text-pharmacy"
                          }`}
                        >
                          {uncheckedRx > 0 ? (
                            <>
                              <ShieldAlert className="h-3.5 w-3.5" aria-hidden /> Rx unchecked ({uncheckedRx})
                            </>
                          ) : (
                            <>
                              <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> Rx checked
                            </>
                          )}
                        </span>
                      )}
                    </div>

                    {groups.length > 0 && (
                      <p className="mt-2.5 truncate text-xs text-muted">
                        {groups.map((g) => g.label).join(" · ")}
                      </p>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>

          {/* Desktop table (>= md) */}
          <div className="hidden overflow-hidden rounded-3xl bg-surface ring-1 ring-border md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-background/70 text-xs font-semibold uppercase tracking-wide text-muted">
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Parts</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {orders.map((order) => {
                  const groups = order.order_groups ?? [];
                  const items = order.order_items ?? [];
                  const cancelledGroupIds = new Set(groups.filter((g) => g.status === "cancelled").map((g) => g.id));
                  const rxItems = items.filter((i) => i.requires_prescription);
                  const uncheckedRx = rxItems.filter(
                    (i) => !i.prescription_checked && !cancelledGroupIds.has(i.group_id)
                  ).length;

                  return (
                    <tr key={order.id} className="transition hover:bg-background/60">
                      <td className="px-4 py-3 align-top">
                        <Link
                          href={`/admin/orders/${order.id}`}
                          className="inline-flex min-h-11 flex-col justify-center font-semibold text-brand-dark hover:text-brand"
                        >
                          <code>{order.reference}</code>
                          <span className="text-xs font-normal text-muted">
                            {formatLagosDateTime(order.created_at)}
                          </span>
                        </Link>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <p className="font-medium text-foreground">{order.full_name}</p>
                        <p className="text-xs text-muted">{order.phone}</p>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <p className="max-w-xs truncate text-xs text-foreground">
                          {groups.map((g) => g.label).join(", ") || "—"}
                        </p>
                        {rxItems.length > 0 && (
                          <span
                            className={`mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              uncheckedRx > 0
                                ? "bg-red-50 text-danger"
                                : "bg-pharmacy-light text-pharmacy"
                            }`}
                          >
                            {uncheckedRx > 0 ? `Rx unchecked (${uncheckedRx})` : "Rx checked"}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className="flex flex-wrap gap-1.5">
                          <OrderStatusPill status={order.status} />
                          <PaymentStatusPill status={order.payment_status} />
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right align-top font-semibold tabular-nums">
                        {formatNaira(order.total_naira)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
