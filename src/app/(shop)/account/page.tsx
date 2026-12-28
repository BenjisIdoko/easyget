import { redirect } from "next/navigation";
import { getCustomerSession } from "@/lib/customer-session";
import { createSessionClient } from "@/lib/supabase/server";
import type { GroupStatus, OrderStatus } from "@/lib/order-status";
import type { PaymentStatus } from "@/components/admin/status-pill";
import {
  AccountDashboard,
  type CustomerOrderSummary,
} from "@/components/account/account-dashboard";

export const instant = false;

interface CustomerOrderRow {
  id: string;
  reference: string;
  status: OrderStatus;
  payment_status: PaymentStatus;
  delivery_fee_naira: number;
  total_naira: number;
  address: string;
  created_at: string;
  order_groups:
    | {
        label: string;
        status: GroupStatus;
        subtotal_naira: number;
        order_items: { name: string; quantity: number; unit_price_naira: number }[] | null;
      }[]
    | null;
}

export default async function AccountPage() {
  const session = await getCustomerSession();
  if (session.status === "anonymous") redirect("/account/login");

  const supabase = await createSessionClient();
  // Explicitly select only customer-safe fields (never staff_notes).
  const { data } = await supabase
    .from("orders")
    .select(
      "id, reference, status, payment_status, delivery_fee_naira, total_naira, address, created_at, order_groups(label, status, subtotal_naira, order_items(name, quantity, unit_price_naira))"
    )
    .eq("user_id", session.profile.userId)
    .order("created_at", { ascending: false })
    .limit(50);

  const orders: CustomerOrderSummary[] = ((data ?? []) as CustomerOrderRow[]).map((o) => ({
    id: o.id,
    reference: o.reference,
    status: o.status,
    paymentStatus: o.payment_status,
    deliveryFeeNaira: o.delivery_fee_naira,
    totalNaira: o.total_naira,
    address: o.address,
    createdAt: o.created_at,
    groups: (o.order_groups ?? []).map((g) => ({
      label: g.label,
      status: g.status,
      subtotalNaira: g.subtotal_naira,
      items: (g.order_items ?? []).map((i) => ({
        name: i.name,
        quantity: i.quantity,
        unitPriceNaira: i.unit_price_naira,
      })),
    })),
  }));

  return (
    <section className="container-page mx-auto max-w-3xl pt-6 pb-10 lg:pt-10 lg:pb-12">
      <AccountDashboard profile={session.profile} orders={orders} />
    </section>
  );
}
