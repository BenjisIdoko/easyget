"use server";

import { revalidatePath } from "next/cache";
import { getAdminSession } from "@/lib/admin-session";
import { createSessionClient } from "@/lib/supabase/server";
import { canMoveGroup, canMoveOrder, orderTotal, type GroupStatus, type OrderStatus } from "@/lib/order-status";
import { UUID_RE } from "@/lib/admin-order-format";
import type { PaymentStatus } from "@/components/admin/status-pill";

export type ActionResult = { ok: true } | { ok: false; error: string };

const ORDER_STATUSES: readonly OrderStatus[] = ["new", "confirmed", "out_for_delivery", "delivered", "cancelled"];
const GROUP_STATUSES: readonly GroupStatus[] = ["pending", "confirmed", "ready", "picked_up", "cancelled"];

async function requireAdmin() {
  const session = await getAdminSession();
  if (session.status !== "admin") return null;
  return session;
}

function revalidateOrder(orderId: string) {
  revalidatePath("/admin");
  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
}

function friendlyDbError(error: { code?: string; message: string }, fallback: string): string {
  if (error.code === "42501") return error.message || "You do not have permission for this action.";
  if (error.code === "23514") return error.message || fallback;
  return fallback;
}

export async function setOrderStatus(id: string, to: OrderStatus): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "Not authorised." };
  if (!UUID_RE.test(id)) return { ok: false, error: "Invalid order id." };
  if (!ORDER_STATUSES.includes(to)) return { ok: false, error: "Invalid order status." };

  const supabase = await createSessionClient();
  const { data: order, error: loadError } = await supabase
    .from("orders")
    .select(
      "id, delivery_fee_naira, order_groups(id, subtotal_naira, status), order_items(group_id, requires_prescription, prescription_checked)"
    )
    .eq("id", id)
    .maybeSingle();

  if (loadError || !order) return { ok: false, error: "Order not found." };

  const groups = (order.order_groups ?? []) as { id: string; subtotal_naira: number; status: GroupStatus }[];
  const items = (order.order_items ?? []) as {
    group_id: string;
    requires_prescription: boolean;
    prescription_checked: boolean;
  }[];

  const cancelledGroupIds = new Set(groups.filter((g) => g.status === "cancelled").map((g) => g.id));
  const activeGroups = groups.length - cancelledGroupIds.size;
  const uncheckedPrescriptionItems = items.filter(
    (item) => item.requires_prescription && !item.prescription_checked && !cancelledGroupIds.has(item.group_id)
  ).length;

  const check = canMoveOrder({ to, uncheckedPrescriptionItems, activeGroups });
  if (!check.ok) return { ok: false, error: check.reason };

  if (to === "cancelled") {
    const { error: groupsError } = await supabase
      .from("order_groups")
      .update({ status: "cancelled" })
      .eq("order_id", id);
    if (groupsError) {
      return { ok: false, error: friendlyDbError(groupsError, "Could not cancel order parts.") };
    }

    const totalNaira = orderTotal(
      groups.map((g) => ({ subtotalNaira: g.subtotal_naira, status: "cancelled" as GroupStatus })),
      order.delivery_fee_naira
    );
    const { error: orderError } = await supabase
      .from("orders")
      .update({ status: "cancelled", total_naira: totalNaira })
      .eq("id", id);
    if (orderError) {
      return { ok: false, error: friendlyDbError(orderError, "Could not cancel order.") };
    }
  } else {
    const { error: orderError } = await supabase.from("orders").update({ status: to }).eq("id", id);
    if (orderError) {
      return { ok: false, error: friendlyDbError(orderError, "Could not update order status.") };
    }
  }

  revalidateOrder(id);
  return { ok: true };
}

export async function setGroupStatus(groupId: string, to: GroupStatus): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "Not authorised." };
  if (!UUID_RE.test(groupId)) return { ok: false, error: "Invalid group id." };
  if (!GROUP_STATUSES.includes(to)) return { ok: false, error: "Invalid group status." };

  const supabase = await createSessionClient();
  const { data: group, error: groupLoadError } = await supabase
    .from("order_groups")
    .select("id, order_id, status, subtotal_naira, order_items(requires_prescription, prescription_checked)")
    .eq("id", groupId)
    .maybeSingle();

  if (groupLoadError || !group) return { ok: false, error: "Order part not found." };

  const items = (group.order_items ?? []) as {
    requires_prescription: boolean;
    prescription_checked: boolean;
  }[];
  const uncheckedPrescriptionItems = items.filter(
    (item) => item.requires_prescription && !item.prescription_checked
  ).length;

  const check = canMoveGroup({ to, uncheckedPrescriptionItems });
  if (!check.ok) return { ok: false, error: check.reason };

  const { error: updateGroupError } = await supabase
    .from("order_groups")
    .update({ status: to })
    .eq("id", groupId);
  if (updateGroupError) {
    return { ok: false, error: friendlyDbError(updateGroupError, "Could not update part status.") };
  }

  // Recompute order total from all groups and the current delivery fee.
  const [orderRes, siblingGroupsRes] = await Promise.all([
    supabase.from("orders").select("delivery_fee_naira").eq("id", group.order_id).maybeSingle(),
    supabase.from("order_groups").select("subtotal_naira, status").eq("order_id", group.order_id),
  ]);

  if (!orderRes.error && orderRes.data && !siblingGroupsRes.error && siblingGroupsRes.data) {
    const newTotal = orderTotal(
      siblingGroupsRes.data.map((g) => ({
        subtotalNaira: g.subtotal_naira,
        status: g.status as GroupStatus,
      })),
      orderRes.data.delivery_fee_naira
    );
    await supabase.from("orders").update({ total_naira: newTotal }).eq("id", group.order_id);
  }

  revalidateOrder(group.order_id);
  return { ok: true };
}

export async function setDeliveryFee(id: string, naira: number): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "Not authorised." };
  if (!UUID_RE.test(id)) return { ok: false, error: "Invalid order id." };
  if (typeof naira !== "number" || !Number.isInteger(naira) || naira < 0 || naira > 1_000_000) {
    return { ok: false, error: "Enter a whole Naira amount between 0 and 1,000,000." };
  }

  const supabase = await createSessionClient();
  const { data: groups, error: groupsError } = await supabase
    .from("order_groups")
    .select("subtotal_naira, status")
    .eq("order_id", id);

  if (groupsError || !groups) return { ok: false, error: "Order not found." };

  const totalNaira = orderTotal(
    groups.map((g) => ({ subtotalNaira: g.subtotal_naira, status: g.status as GroupStatus })),
    naira
  );

  const { error } = await supabase
    .from("orders")
    .update({ delivery_fee_naira: naira, total_naira: totalNaira })
    .eq("id", id);
  if (error) return { ok: false, error: friendlyDbError(error, "Could not save delivery fee.") };

  revalidateOrder(id);
  return { ok: true };
}

export async function setPaymentStatus(id: string, to: PaymentStatus): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "Not authorised." };
  if (!UUID_RE.test(id)) return { ok: false, error: "Invalid order id." };
  if (to !== "unpaid" && to !== "paid") return { ok: false, error: "Invalid payment status." };

  const supabase = await createSessionClient();
  const { error } = await supabase.from("orders").update({ payment_status: to }).eq("id", id);
  if (error) return { ok: false, error: friendlyDbError(error, "Could not update payment status.") };

  revalidateOrder(id);
  return { ok: true };
}

export async function setStaffNotes(id: string, text: string): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "Not authorised." };
  if (!UUID_RE.test(id)) return { ok: false, error: "Invalid order id." };
  if (typeof text !== "string") return { ok: false, error: "Invalid notes." };

  const trimmed = text.trim();
  if (trimmed.length > 1000) return { ok: false, error: "Staff notes can be up to 1,000 characters." };

  const supabase = await createSessionClient();
  const { error } = trimmed
    ? await supabase.from("order_staff_notes").upsert({ order_id: id, notes: trimmed })
    : await supabase.from("order_staff_notes").delete().eq("order_id", id);
  if (error) return { ok: false, error: friendlyDbError(error, "Could not save staff notes.") };

  revalidateOrder(id);
  return { ok: true };
}

export async function setPrescriptionChecked(itemId: string, checked: boolean): Promise<ActionResult> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "Not authorised." };
  if (!session.isPharmacist) return { ok: false, error: "Only a pharmacist can check prescriptions." };
  if (!UUID_RE.test(itemId)) return { ok: false, error: "Invalid item id." };

  const supabase = await createSessionClient();
  const { data: item, error: loadError } = await supabase
    .from("order_items")
    .select("id, order_id, requires_prescription")
    .eq("id", itemId)
    .maybeSingle();

  if (loadError || !item) return { ok: false, error: "Order item not found." };
  if (!item.requires_prescription) return { ok: false, error: "This item does not require a prescription." };

  const { error } = await supabase
    .from("order_items")
    .update({ prescription_checked: Boolean(checked) })
    .eq("id", itemId);
  if (error) {
    return { ok: false, error: friendlyDbError(error, "Could not update prescription check.") };
  }

  revalidateOrder(item.order_id);
  return { ok: true };
}
