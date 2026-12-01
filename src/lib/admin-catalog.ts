import type { ProductCategory } from "./types";
import { UUID_RE } from "./admin-order-format";

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB

const ALLOWED_IMAGE_TYPES: Record<string, "jpg" | "png" | "webp"> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export function slugify(input: string): string {
  const clean = input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return clean || "item";
}

export function parseTags(input: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of input.split(",")) {
    const tag = part.trim().toLowerCase().slice(0, 40);
    if (!tag || seen.has(tag)) continue;
    seen.add(tag);
    result.push(tag);
    if (result.length >= 12) break;
  }
  return result;
}

export function validateImageFile(file: {
  type: string;
  size: number;
}): { ok: true; ext: "jpg" | "png" | "webp" } | { ok: false; error: string } {
  const ext = ALLOWED_IMAGE_TYPES[file.type];
  if (!ext) {
    return { ok: false, error: "Choose a JPEG, PNG, or WebP image." };
  }
  if (file.size <= 0) {
    return { ok: false, error: "The selected file is empty." };
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return { ok: false, error: "Image must be 2 MB or smaller." };
  }
  return { ok: true, ext };
}

export interface ProductSaveInput {
  id?: string;
  name: string;
  category: ProductCategory;
  vendorId: string | null;
  subcategory: string;
  priceNaira: number;
  compareAtNaira: number | null;
  description: string;
  unit: string;
  requiresPrescription: boolean;
  imageUrl: string | null;
  imageEmoji: string;
  tags: string[];
  inStock: boolean;
  isHidden: boolean;
}

export interface ValidatedProduct {
  id?: string;
  name: string;
  category: ProductCategory;
  vendorId: string | null;
  subcategory: string;
  priceNaira: number;
  compareAtNaira: number | null;
  description: string;
  unit: string;
  requiresPrescription: boolean;
  imageUrl: string | null;
  imageEmoji: string;
  tags: string[];
  inStock: boolean;
  isHidden: boolean;
}

export function validateProductInput(
  raw: ProductSaveInput
): { ok: true; data: ValidatedProduct } | { ok: false; error: string } {
  if (raw.id !== undefined && raw.id !== "" && !UUID_RE.test(raw.id)) {
    return { ok: false, error: "Invalid product id." };
  }

  const name = raw.name.trim();
  if (!name || name.length > 150) {
    return { ok: false, error: "Enter a product name (up to 150 characters)." };
  }

  if (raw.category !== "food" && raw.category !== "pharmacy") {
    return { ok: false, error: "Choose Food or Pharmacy." };
  }

  const vendorId = raw.vendorId?.trim() || null;
  if (raw.category === "food") {
    if (!vendorId || !UUID_RE.test(vendorId)) {
      return { ok: false, error: "Food products must belong to a restaurant." };
    }
  } else if (vendorId !== null) {
    return { ok: false, error: "Pharmacy products cannot have a restaurant." };
  }

  const subcategory = raw.subcategory.trim();
  if (!subcategory || subcategory.length > 80) {
    return { ok: false, error: "Enter a subcategory (up to 80 characters)." };
  }

  if (
    typeof raw.priceNaira !== "number" ||
    !Number.isInteger(raw.priceNaira) ||
    raw.priceNaira < 0 ||
    raw.priceNaira > 10_000_000
  ) {
    return { ok: false, error: "Enter a whole Naira price from 0 to 10,000,000." };
  }

  let compareAtNaira: number | null = null;
  if (raw.compareAtNaira !== null && raw.compareAtNaira !== undefined) {
    if (
      typeof raw.compareAtNaira !== "number" ||
      !Number.isInteger(raw.compareAtNaira) ||
      raw.compareAtNaira < 0 ||
      raw.compareAtNaira > 10_000_000
    ) {
      return { ok: false, error: "Compare-at price must be a whole Naira amount." };
    }
    compareAtNaira = raw.compareAtNaira;
  }

  const description = raw.description.trim();
  if (description.length > 2000) {
    return { ok: false, error: "Description can be up to 2,000 characters." };
  }

  const unit = raw.unit.trim() || (raw.category === "pharmacy" ? "per pack" : "per serving");
  if (unit.length > 60) {
    return { ok: false, error: "Unit can be up to 60 characters." };
  }

  let imageUrl: string | null = null;
  const rawUrl = raw.imageUrl?.trim() || "";
  if (rawUrl) {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== "https:") {
        return { ok: false, error: "Photo URL must use https." };
      }
      imageUrl = parsed.toString();
    } catch {
      return { ok: false, error: "Photo URL is not valid." };
    }
  }

  const imageEmoji = raw.imageEmoji.trim().slice(0, 16) || (raw.category === "pharmacy" ? "💊" : "🍽️");

  const tags = Array.isArray(raw.tags)
    ? [...new Set(raw.tags.map((t) => String(t).trim().toLowerCase().slice(0, 40)).filter(Boolean))].slice(
        0,
        12
      )
    : [];

  return {
    ok: true,
    data: {
      id: raw.id || undefined,
      name,
      category: raw.category,
      vendorId,
      subcategory,
      priceNaira: raw.priceNaira,
      compareAtNaira,
      description,
      unit,
      requiresPrescription: raw.category === "pharmacy" ? Boolean(raw.requiresPrescription) : false,
      imageUrl,
      imageEmoji,
      tags,
      inStock: Boolean(raw.inStock),
      isHidden: Boolean(raw.isHidden),
    },
  };
}

export function validateVendorName(
  raw: string
): { ok: true; name: string } | { ok: false; error: string } {
  const name = raw.trim();
  if (!name || name.length > 100) {
    return { ok: false, error: "Enter a restaurant name (up to 100 characters)." };
  }
  return { ok: true, name };
}
