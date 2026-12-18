import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MapPin, Phone, StickyNote } from "lucide-react";
import { getAdminSession } from "@/lib/admin-session";
import { createSessionClient } from "@/lib/supabase/server";
import { formatLagosDateTime } from "@/lib/lagos-time";
import { normalizeTelHref, UUID_RE } from "@/lib/admin-order-format";
import type { GroupStatus, OrderStatus } from "@/lib/order-status";
import { OrderStatusPill, PaymentStatusPill, type PaymentStatus } from "@/components/admin/status-pill";
import { OrderGroupCard, type AdminOrderGroupView } from "@/components/admin/order-group-card";
import { OrderControls } from "@/components/admin/order-controls";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

// The whole admin reads the staff session, so it renders per request instead of from a static shell.
export const instant = false;

interface OrderDetailRow {
  id: string;
  reference: string;
  full_name: string;
  phone: string;
  address: string;
  notes: string | null;
  status: OrderStatus;
  payment_status: PaymentStatus;
  delivery_fee_naira: number;
  total_naira: number;
  created_at: string;
  order_groups:
    | {
        id: string;
        vendor_id: string | null;
        label: string;
        subtotal_naira: number;
        status: GroupStatus;
        created_at: string;
        order_items:
          | {
              id: string;
              name: string;
              quantity: number;
              unit_price_naira: number;
              requires_prescription: boolean;
              prescription_checked: boolean;
              checked_by: string | null;
              checked_at: string | null;
            }[]
          | null;
      }[]
    | null;
}

export default async function OrderDetailPage(props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  if (!UUID_RE.test(id)) notFound();

  const [session, supabase] = await Promise.all([getAdminSession(), createSessionClient()]);
  if (session.status !== "admin") notFound();

  const [{ data, error }, { data: notesRow }] = await Promise.all([
    supabase
    .from("orders")
    .select(
      "id, reference, full_name, phone, address, notes, status, payment_status, delivery_fee_naira, total_naira, created_at, order_groups(id, vendor_id, label, subtotal_naira, status, created_at, order_items(id, name, quantity, unit_price_naira, requires_prescription, prescription_checked, checked_by, checked_at))"
    )
    .eq("id", id)
    .maybeSingle(),
    supabase.from("order_staff_notes").select("notes").eq("order_id", id).maybeSingle(),
  ]);

  if (error || !data) notFound();

  const order = data as OrderDetailRow;
  const groups: AdminOrderGroupView[] = [...(order.order_groups ?? [])]
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((g) => ({
      id: g.id,
      vendorId: g.vendor_id,
      label: g.label,
      subtotalNaira: g.subtotal_naira,
      status: g.status,
      items: [...(g.order_items ?? [])]
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((i) => ({
          id: i.id,
          name: i.name,
          quantity: i.quantity,
          unitPriceNaira: i.unit_price_naira,
          requiresPrescription: i.requires_prescription,
          prescriptionChecked: i.prescription_checked,
          checkedBy: i.checked_by,
          checkedAt: i.checked_at,
        })),
    }));

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Button asChild variant="ghost" size="sm" className="-ml-2 min-h-11 text-muted-foreground">
          <Link href="/admin/orders">
            <ArrowLeft className="size-4" aria-hidden /> Back to orders
          </Link>
        </Button>

        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-semibold tracking-tight">
              <code>{order.reference}</code>
            </h1>
            <OrderStatusPill status={order.status} />
            <PaymentStatusPill status={order.payment_status} />
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Placed {formatLagosDateTime(order.created_at)} (Lagos)
          </p>
        </div>
      </div>

      {/* Customer details */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="font-display text-base">Customer</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p className="font-semibold text-foreground">{order.full_name}</p>
          <div>
            <Button
              asChild
              variant="secondary"
              className="min-h-11 gap-2 bg-brand-light font-semibold text-brand-dark hover:bg-brand hover:text-white"
            >
              <a href={normalizeTelHref(order.phone)}>
                <Phone className="size-4" aria-hidden />
                {order.phone}
              </a>
            </Button>
          </div>
          <p className="flex items-start gap-2 text-foreground">
            <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
            <span>{order.address}</span>
          </p>
          {order.notes && (
            <p className="flex items-start gap-2 rounded-lg border border-border bg-muted/40 px-3.5 py-2.5 text-sm">
              <StickyNote className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
              <span>
                <span className="font-semibold">Customer note:</span> {order.notes}
              </span>
            </p>
          )}
        </CardContent>
      </Card>

      {/* Order controls */}
      <OrderControls
        orderId={order.id}
        status={order.status}
        deliveryFeeNaira={order.delivery_fee_naira}
        totalNaira={order.total_naira}
        paymentStatus={order.payment_status}
        staffNotes={notesRow?.notes ?? ""}
      />

      {/* Order parts */}
      <div className="space-y-4">
        <h2 className="font-display text-lg font-semibold">Order parts ({groups.length})</h2>
        {groups.map((group) => (
          <OrderGroupCard
            key={group.id}
            group={group}
            orderReference={order.reference}
            customerFullName={order.full_name}
            address={order.address}
            currentUserId={session.userId}
            isPharmacist={session.isPharmacist}
          />
        ))}
      </div>
    </div>
  );
}
