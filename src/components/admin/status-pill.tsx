import type { GroupStatus, OrderStatus } from "@/lib/order-status";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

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
  new: "border-brand/20 bg-brand-light text-brand-dark",
  confirmed: "border-food/25 bg-food-light text-food-dark",
  out_for_delivery: "border-sky-200 bg-sky-50 text-sky-900",
  delivered: "border-pharmacy/20 bg-pharmacy-light text-pharmacy",
  cancelled: "border-destructive/20 bg-red-50 text-destructive",
};

const GROUP_STATUS_STYLE: Record<GroupStatus, string> = {
  pending: "border-brand/20 bg-brand-light text-brand-dark",
  confirmed: "border-food/25 bg-food-light text-food-dark",
  ready: "border-sky-200 bg-sky-50 text-sky-900",
  picked_up: "border-pharmacy/20 bg-pharmacy-light text-pharmacy",
  cancelled: "border-destructive/20 bg-red-50 text-destructive",
};

const PAYMENT_STATUS_STYLE: Record<PaymentStatus, string> = {
  unpaid: "border-food/25 bg-food-light text-food-dark",
  paid: "border-pharmacy/20 bg-pharmacy-light text-pharmacy",
};

export function OrderStatusPill({ status }: { status: OrderStatus }) {
  return (
    <Badge variant="outline" className={cn("font-semibold", ORDER_STATUS_STYLE[status])}>
      {ORDER_STATUS_LABEL[status]}
    </Badge>
  );
}

export function GroupStatusPill({ status }: { status: GroupStatus }) {
  return (
    <Badge variant="outline" className={cn("font-semibold", GROUP_STATUS_STYLE[status])}>
      {GROUP_STATUS_LABEL[status]}
    </Badge>
  );
}

export function PaymentStatusPill({ status }: { status: PaymentStatus }) {
  return (
    <Badge variant="outline" className={cn("font-semibold", PAYMENT_STATUS_STYLE[status])}>
      {status === "paid" ? "Paid" : "Unpaid"}
    </Badge>
  );
}
