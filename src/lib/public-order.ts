import type { GroupStatus, OrderStatus } from "./order-status";

/** What a customer may see about their own order. Never name, phone, address or staff notes. */
export interface PublicOrder {
  reference: string;
  status: OrderStatus;
  paymentStatus: "unpaid" | "paid";
  deliveryFeeNaira: number;
  totalNaira: number;
  groups: {
    label: string;
    status: GroupStatus;
    items: { name: string; quantity: number; unitPriceNaira: number }[];
  }[];
}

export const REFERENCE_PATTERN = /^EG-[A-HJ-NP-Z2-9]{12}$/;

export const isValidReference = (value: string) => REFERENCE_PATTERN.test(value);

interface OrderRow {
  reference: string;
  status: string;
  payment_status: string;
  delivery_fee_naira: number;
  total_naira: number;
  order_groups: {
    label: string;
    status: string;
    order_items: { name: string; quantity: number; unit_price_naira: number }[];
  }[];
}

/** Copies only the allowed fields, so extra columns in the row can never leak. */
export function toPublicOrder(row: OrderRow): PublicOrder {
  return {
    reference: row.reference,
    status: row.status as OrderStatus,
    paymentStatus: row.payment_status as PublicOrder["paymentStatus"],
    deliveryFeeNaira: row.delivery_fee_naira,
    totalNaira: row.total_naira,
    groups: row.order_groups.map((g) => ({
      label: g.label,
      status: g.status as GroupStatus,
      items: g.order_items.map((i) => ({
        name: i.name,
        quantity: i.quantity,
        unitPriceNaira: i.unit_price_naira,
      })),
    })),
  };
}
