import { describe, expect, test } from "vitest";
import { canMoveGroup, canMoveOrder, orderTotal } from "./order-status";

const g = (subtotalNaira: number, status: "pending" | "cancelled" = "pending") => ({
  subtotalNaira,
  status,
});

describe("orderTotal", () => {
  test("adds the delivery fee to the groups that are not cancelled", () => {
    expect(orderTotal([g(4000), g(2500), g(2200, "cancelled")], 1500)).toBe(8000);
  });

  test("is only the delivery fee when every group is cancelled", () => {
    expect(orderTotal([g(4000, "cancelled"), g(2500, "cancelled")], 1500)).toBe(1500);
  });
});

describe("canMoveOrder", () => {
  const base = { uncheckedPrescriptionItems: 0, activeGroups: 2 };

  test("refuses everything except new and cancelled while prescription items are unchecked", () => {
    for (const to of ["confirmed", "out_for_delivery", "delivered"] as const) {
      expect(canMoveOrder({ ...base, uncheckedPrescriptionItems: 1, to }).ok).toBe(false);
    }
    expect(canMoveOrder({ ...base, uncheckedPrescriptionItems: 1, to: "new" }).ok).toBe(true);
    expect(canMoveOrder({ ...base, uncheckedPrescriptionItems: 1, to: "cancelled" }).ok).toBe(true);
  });

  test("refuses out for delivery and delivered when no group is active, but allows cancelling", () => {
    expect(canMoveOrder({ ...base, activeGroups: 0, to: "out_for_delivery" }).ok).toBe(false);
    expect(canMoveOrder({ ...base, activeGroups: 0, to: "delivered" }).ok).toBe(false);
    expect(canMoveOrder({ ...base, activeGroups: 0, to: "cancelled" }).ok).toBe(true);
  });

  test("allows moving backwards to fix a mistake", () => {
    expect(canMoveOrder({ ...base, to: "confirmed" }).ok).toBe(true);
  });

  test("gives a readable reason when refusing", () => {
    const r = canMoveOrder({ ...base, uncheckedPrescriptionItems: 2, to: "confirmed" });
    expect(r).toEqual({ ok: false, reason: expect.stringMatching(/pharmacist/i) });
  });
});

describe("canMoveGroup", () => {
  test("refuses everything except pending and cancelled while prescription items are unchecked", () => {
    for (const to of ["confirmed", "ready", "picked_up"] as const) {
      expect(canMoveGroup({ uncheckedPrescriptionItems: 1, to }).ok).toBe(false);
    }
    expect(canMoveGroup({ uncheckedPrescriptionItems: 1, to: "pending" }).ok).toBe(true);
    expect(canMoveGroup({ uncheckedPrescriptionItems: 1, to: "cancelled" }).ok).toBe(true);
  });

  test("allows any move when nothing is unchecked", () => {
    expect(canMoveGroup({ uncheckedPrescriptionItems: 0, to: "picked_up" }).ok).toBe(true);
  });
});
