import { describe, expect, it } from "vitest";
import { formatRestaurantOrderText, normalizeTelHref, sanitizeSearchQuery } from "./admin-order-format";

describe("formatRestaurantOrderText", () => {
  it("formats restaurant, reference, items with quantities, customer first name and address", () => {
    const text = formatRestaurantOrderText({
      reference: "EG-ABCD1234EFGH",
      groupLabel: "Maximfood",
      items: [
        { name: "Jollof Rice", quantity: 2 },
        { name: "Grilled Chicken", quantity: 1 },
      ],
      customerFullName: "Ada Lovelace",
      address: "14 Adeola Odeku St, Victoria Island",
    });

    expect(text).toBe(
      [
        "EasyGet Order EG-ABCD1234EFGH",
        "Restaurant: Maximfood",
        "",
        "Items:",
        "- 2x Jollof Rice",
        "- 1x Grilled Chicken",
        "",
        "Customer: Ada",
        "Address: 14 Adeola Odeku St, Victoria Island",
      ].join("\n")
    );
  });

  it("handles single-word customer names cleanly", () => {
    const text = formatRestaurantOrderText({
      reference: "EG-ZZZZ9999AAAA",
      groupLabel: "Pharmacy",
      items: [{ name: "Paracetamol", quantity: 1 }],
      customerFullName: "  Chidi  ",
      address: "5 Broad St",
    });

    expect(text).toContain("Customer: Chidi");
  });
});

describe("normalizeTelHref", () => {
  it("keeps leading + and digits only", () => {
    expect(normalizeTelHref("+234 (803) 123-4567")).toBe("tel:+2348031234567");
    expect(normalizeTelHref("0803 123 4567")).toBe("tel:08031234567");
  });
});

describe("sanitizeSearchQuery", () => {
  it("strips characters that could break PostgREST filter syntax and limits length", () => {
    expect(sanitizeSearchQuery('  "Ada", (test)*\\  ')).toBe("Ada, (test)");
    expect(sanitizeSearchQuery("a".repeat(200)).length).toBe(100);
  });
});
