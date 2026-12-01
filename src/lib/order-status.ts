export type OrderStatus = "new" | "confirmed" | "out_for_delivery" | "delivered" | "cancelled";
export type GroupStatus = "pending" | "confirmed" | "ready" | "picked_up" | "cancelled";

export type MoveResult = { ok: true } | { ok: false; reason: string };

/** Total owed: the groups that are not cancelled, plus the delivery fee. */
export function orderTotal(
  groups: { subtotalNaira: number; status: GroupStatus }[],
  deliveryFeeNaira: number
): number {
  return (
    groups.filter((g) => g.status !== "cancelled").reduce((sum, g) => sum + g.subtotalNaira, 0) +
    deliveryFeeNaira
  );
}

const NEEDS_PHARMACIST = "A pharmacist must check the prescription items first.";

/** Staff can step backwards to fix mistakes; only the prescription and empty-order guards apply. */
export function canMoveOrder(i: {
  to: OrderStatus;
  uncheckedPrescriptionItems: number;
  activeGroups: number;
}): MoveResult {
  if (i.to === "new" || i.to === "cancelled") return { ok: true };
  if (i.uncheckedPrescriptionItems > 0) return { ok: false, reason: NEEDS_PHARMACIST };
  if (i.activeGroups === 0 && (i.to === "out_for_delivery" || i.to === "delivered")) {
    return { ok: false, reason: "Every part of this order is cancelled." };
  }
  return { ok: true };
}

export function canMoveGroup(i: { to: GroupStatus; uncheckedPrescriptionItems: number }): MoveResult {
  if (i.to === "pending" || i.to === "cancelled") return { ok: true };
  if (i.uncheckedPrescriptionItems > 0) return { ok: false, reason: NEEDS_PHARMACIST };
  return { ok: true };
}
