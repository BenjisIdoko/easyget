import type { Catalog } from "./catalog";
import { findCategory } from "./categories";
import { FLAT_DELIVERY_FEE_NAIRA } from "./delivery";

export interface BuiltOrder {
  reference: string;
  customer: { fullName: string; phone: string; address: string; notes?: string };
  deliveryFeeNaira: number;
  totalNaira: number;
  groups: {
    /** Restaurant id, or null for non-vendor items (e.g. pharmacy). */
    vendorId: string | null;
    label: string;
    subtotalNaira: number;
    items: {
      productId: string;
      name: string;
      quantity: number;
      unitPriceNaira: number;
      requiresPrescription: boolean;
    }[];
  }[];
}

export type BuildResult =
  | { ok: true; order: BuiltOrder }
  | { ok: false; error: string; status: 400 | 422 };

// 32 characters, so a random byte maps onto it without bias; no I, O, 0 or 1.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const randomBytes = (n: number) => crypto.getRandomValues(new Uint8Array(n));

export function generateReference(bytes: (n: number) => Uint8Array = randomBytes): string {
  return "EG-" + Array.from(bytes(12), (b) => ALPHABET[b & 31]).join("");
}

const bad = (error: string): BuildResult => ({ ok: false, error, status: 400 });

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * Validates a checkout request and prices it from the catalogue. Prices always
 * come from the catalogue, never from the request. Text is kept as given:
 * escaping is the renderer's job.
 */
export function buildOrder(
  input: unknown,
  catalog: Catalog,
  deliveryFeeNaira: number = FLAT_DELIVERY_FEE_NAIRA
): BuildResult {
  if (!isRecord(input)) return bad("Invalid order.");

  // Honeypot: real customers never see or fill this field.
  if (typeof input.website === "string" && input.website.trim() !== "") return bad("Invalid order.");

  const rawLines = input.lines;
  if (!Array.isArray(rawLines) || rawLines.length === 0) return bad("Your cart is empty.");
  if (rawLines.length > 50) return bad("Too many items in one order.");

  const c = isRecord(input.customer) ? input.customer : {};
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const fullName = str(c.fullName);
  const phone = str(c.phone);
  const address = str(c.address);
  const notes = str(c.notes);

  if (!fullName || fullName.length > 100) return bad("Please enter your name (up to 100 characters).");
  if (phone.replace(/\D/g, "").length < 7 || phone.length > 30) return bad("Please enter a valid phone number.");
  if (!address || address.length > 300) return bad("Please enter your delivery address (up to 300 characters).");
  if (notes.length > 500) return bad("Notes can be up to 500 characters.");

  const quantities = new Map<string, number>();
  for (const line of rawLines) {
    if (!isRecord(line) || typeof line.productId !== "string") return bad("Invalid order.");
    const q = line.quantity;
    if (typeof q !== "number" || !Number.isInteger(q) || q < 1 || q > 99) {
      return bad("Each item needs a quantity from 1 to 99.");
    }
    const total = (quantities.get(line.productId) ?? 0) + q;
    if (total > 99) return bad("Each item needs a quantity from 1 to 99.");
    quantities.set(line.productId, total);
  }

  const groups = new Map<string, BuiltOrder["groups"][number]>();
  for (const [productId, quantity] of quantities) {
    const product = catalog.products.find((p) => p.id === productId);
    const category = product ? findCategory(catalog.categories, product.category) : undefined;
    const vendor = product?.vendorId ? catalog.vendors.find((v) => v.id === product.vendorId) : undefined;
    const vendorMissing =
      Boolean(product && category?.vendorMode === "required" && !vendor) ||
      Boolean(product?.vendorId && !vendor);
    if (!product || !product.inStock || vendorMissing || !category) {
      return {
        ok: false,
        status: 422,
        error: "Some items in your cart are no longer available. Please review your cart.",
      };
    }
    const key = vendor ? `vendor:${vendor.id}` : `category:${product.category}`;
    const group = groups.get(key) ?? {
      vendorId: vendor?.id ?? null,
      label: vendor?.name ?? category.name,
      subtotalNaira: 0,
      items: [],
    };
    group.items.push({
      productId,
      name: product.name,
      quantity,
      unitPriceNaira: product.priceNaira,
      requiresPrescription: product.requiresPrescription ?? false,
    });
    group.subtotalNaira += product.priceNaira * quantity;
    groups.set(key, group);
  }

  const orderGroups = [...groups.values()];
  const itemsSubtotal = orderGroups.reduce((sum, g) => sum + g.subtotalNaira, 0);
  return {
    ok: true,
    order: {
      reference: generateReference(),
      customer: { fullName, phone, address, notes: notes || undefined },
      deliveryFeeNaira,
      totalNaira: itemsSubtotal + deliveryFeeNaira,
      groups: orderGroups,
    },
  };
}
