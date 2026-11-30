import { describe, expect, test } from "vitest";
import { isValidReference, toPublicOrder } from "./public-order";

const row = {
  reference: "EG-ABCDEFGHJKLM",
  status: "confirmed",
  payment_status: "unpaid",
  delivery_fee_naira: 1500,
  total_naira: 9500,
  // fields that must never reach a customer's page
  full_name: "Ada Obi",
  phone: "08012345678",
  address: "1 Test St",
  staff_notes: "regular, tip well",
  order_groups: [
    {
      label: "Kennek",
      status: "ready",
      subtotal_naira: 3000,
      order_items: [{ name: "Jollof Rice", quantity: 1, unit_price_naira: 3000 }],
    },
  ],
};

describe("toPublicOrder", () => {
  test("keeps only status, payment, totals, groups and items", () => {
    expect(toPublicOrder(row)).toEqual({
      reference: "EG-ABCDEFGHJKLM",
      status: "confirmed",
      paymentStatus: "unpaid",
      deliveryFeeNaira: 1500,
      totalNaira: 9500,
      groups: [
        {
          label: "Kennek",
          status: "ready",
          items: [{ name: "Jollof Rice", quantity: 1, unitPriceNaira: 3000 }],
        },
      ],
    });
  });

  test("never contains the customer's name, phone, address or staff notes", () => {
    const text = JSON.stringify(toPublicOrder(row));
    for (const secret of ["Ada Obi", "08012345678", "1 Test St", "tip well"]) {
      expect(text).not.toContain(secret);
    }
  });
});

describe("isValidReference", () => {
  test("accepts the generated format only", () => {
    expect(isValidReference("EG-ABCDEFGHJKLM")).toBe(true);
    for (const bad of ["", "eg-abcdefghjklm", "EG-SHORT", "EG-ABCDEFGHJKLM1", "EG-ABCDEFGHJKL0", "' or 1=1 --"]) {
      expect(isValidReference(bad)).toBe(false);
    }
  });
});
