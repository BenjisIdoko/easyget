import type { GroupStatus, OrderStatus } from "@/lib/order-status";

export type PaymentStatus = "unpaid" | "paid";

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  new: "New",
  confirmed: "Confirmed",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export const GROUP_STATUS_LABEL: Record<GroupStatus, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  ready: "Ready",
  picked_up: "Picked up",
  cancelled: "Cancelled",
};

const ORDER_STATUS_STYLE: Record<OrderStatus, string> = {
  new: "bg-brand-light text-brand-dark",
  confirmed: "bg-food-light text-food-dark",
  out_for_delivery: "bg-sky-100 text-sky-900",
  delivered: "bg-pharmacy-light text-pharmacy",
  cancelled: "bg-red-50 text-danger",
};

const GROUP_STATUS_STYLE: Record<GroupStatus, string> = {
  pending: "bg-brand-light text-brand-dark",
  confirmed: "bg-food-light text-food-dark",
  ready: "bg-sky-100 text-sky-900",
  picked_up: "bg-pharmacy-light text-pharmacy",
  cancelled: "bg-red-50 text-danger",
};

const PAYMENT_STATUS_STYLE: Record<PaymentStatus, string> = {
  unpaid: "bg-food-light text-food-dark",
  paid: "bg-pharmacy-light text-pharmacy",
};

export function OrderStatusPill({ status }: { status: OrderStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${ORDER_STATUS_STYLE[status]}`}
    >
      {ORDER_STATUS_LABEL[status]}
    </span>
  );
}

export function GroupStatusPill({ status }: { status: GroupStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${GROUP_STATUS_STYLE[status]}`}
    >
      {GROUP_STATUS_LABEL[status]}
    </span>
  );
}

export function PaymentStatusPill({ status }: { status: PaymentStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${PAYMENT_STATUS_STYLE[status]}`}
    >
      {status === "paid" ? "Paid" : "Unpaid"}
    </span>
  );
}
