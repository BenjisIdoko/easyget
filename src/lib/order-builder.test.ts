import { describe, expect, test } from "vitest";
import { buildOrder, generateReference } from "./order-builder";
import type { Catalog } from "./catalog";
import type { Product } from "./types";

const product = (over: Partial<Product> & Pick<Product, "id" | "priceNaira">): Product => ({
  slug: over.id,
  name: `Item ${over.id}`,
  category: "food",
  subcategory: "Rice & Pasta",
  description: "",
  unit: "per serving",
  imageEmoji: "🍽️",
  tags: [],
  inStock: true,
  ...over,
});

const catalog: Catalog = {
  vendors: [
    { id: "v1", name: "Night Orchard" },
    { id: "v2", name: "Kennek" },
  ],
  products: [
    product({ id: "a", priceNaira: 2000, vendorId: "v1" }),
    product({ id: "b", priceNaira: 2500, vendorId: "v1" }),
    product({ id: "c", priceNaira: 3000, vendorId: "v2" }),
    product({ id: "ph", priceNaira: 2200, category: "pharmacy", requiresPrescription: true }),
    product({ id: "out", priceNaira: 1000, vendorId: "v1", inStock: false }),
    product({ id: "orphan", priceNaira: 1000, vendorId: "gone" }),
  ],
};

const customer = { fullName: "Ada Obi", phone: "0801 234 5678", address: "1 Test St, Ushafa" };
const body = (lines: { productId: string; quantity: number }[], extra = {}) => ({
  lines,
  customer,
  ...extra,
});

describe("buildOrder", () => {
  test("splits into one group per restaurant plus pharmacy, with subtotals and total", () => {
    const r = buildOrder(
      body([
        { productId: "a", quantity: 2 },
        { productId: "b", quantity: 1 },
        { productId: "c", quantity: 1 },
        { productId: "ph", quantity: 1 },
      ]),
      catalog
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.order.deliveryFeeNaira).toBe(1200);
    expect(r.order.totalNaira).toBe(2000 * 2 + 2500 + 3000 + 2200 + 1200);
    expect(r.order.groups.map((g) => [g.label, g.vendorId, g.subtotalNaira])).toEqual([
      ["Night Orchard", "v1", 6500],
      ["Kennek", "v2", 3000],
      ["Pharmacy", null, 2200],
    ]);
    expect(r.order.groups[2].items[0]).toMatchObject({
      productId: "ph",
      name: "Item ph",
      quantity: 1,
      unitPriceNaira: 2200,
      requiresPrescription: true,
    });
  });

  test.each(["nope", "out", "orphan"])("refuses %s as no longer available (422)", (id) => {
    const r = buildOrder(body([{ productId: id, quantity: 1 }]), catalog);
    expect(r).toMatchObject({ ok: false, status: 422, error: expect.stringMatching(/no longer available/i) });
  });

  test.each([0, 100, 1.5, -1])("refuses quantity %s (400)", (quantity) => {
    expect(buildOrder(body([{ productId: "a", quantity }]), catalog)).toMatchObject({ ok: false, status: 400 });
  });

  test("refuses an empty cart (400)", () => {
    expect(buildOrder(body([]), catalog)).toMatchObject({ ok: false, status: 400 });
  });

  test.each([
    ["name over 100", { fullName: "x".repeat(101) }],
    ["address over 300", { address: "x".repeat(301) }],
    ["notes over 500", { notes: "x".repeat(501) }],
    ["phone with fewer than 7 digits", { phone: "12-34" }],
    ["blank name", { fullName: "   " }],
  ])("refuses %s (400)", (_label, over) => {
    const r = buildOrder({ lines: [{ productId: "a", quantity: 1 }], customer: { ...customer, ...over } }, catalog);
    expect(r).toMatchObject({ ok: false, status: 400 });
  });

  test("refuses a filled honeypot field (400)", () => {
    const r = buildOrder(body([{ productId: "a", quantity: 1 }], { website: "http://spam" }), catalog);
    expect(r).toMatchObject({ ok: false, status: 400 });
  });

  test("keeps HTML in text as plain text, unchanged", () => {
    const r = buildOrder(
      { lines: [{ productId: "a", quantity: 1 }], customer: { ...customer, fullName: "<b>x</b>" } },
      catalog
    );
    expect(r.ok && r.order.customer.fullName).toBe("<b>x</b>");
  });

  test("groups custom non-vendor categories separately from pharmacy", () => {
    const customCatalog: Catalog = {
      ...catalog,
      categories: [
        {
          slug: "pharmacy",
          name: "Pharmacy",
          description: "",
          emoji: "💊",
          tone: "pharmacy",
          vendorMode: "none",
          allowsPrescription: true,
        },
        {
          slug: "drinks",
          name: "Drinks",
          description: "",
          emoji: "🥤",
          tone: "brand",
          vendorMode: "optional",
          allowsPrescription: false,
        },
      ],
      products: [
        ...catalog.products,
        product({ id: "dr", priceNaira: 1500, category: "drinks", vendorId: undefined }),
      ],
    };
    const r = buildOrder(
      body([
        { productId: "ph", quantity: 1 },
        { productId: "dr", quantity: 2 },
      ]),
      customCatalog
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.order.groups.map((g) => [g.label, g.vendorId, g.subtotalNaira])).toEqual([
      ["Pharmacy", null, 2200],
      ["Drinks", null, 3000],
    ]);
  });

  test("refuses input that is not an object (400)", () => {
    expect(buildOrder(null, catalog)).toMatchObject({ ok: false, status: 400 });
    expect(buildOrder("hi", catalog)).toMatchObject({ ok: false, status: 400 });
  });
});

describe("generateReference", () => {
  test("matches EG- plus 12 characters without look-alikes", () => {
    expect(generateReference()).toMatch(/^EG-[A-HJ-NP-Z2-9]{12}$/);
  });

  test("two references differ", () => {
    expect(generateReference()).not.toBe(generateReference());
  });
});
