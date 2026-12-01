import { describe, expect, it } from "vitest";
import {
  parseTags,
  slugify,
  validateCategoryInput,
  validateImageFile,
  validateProductInput,
  validateSubcategoryName,
  validateVendorName,
} from "./admin-catalog";

describe("slugify", () => {
  it("converts names into clean lowercase hyphenated slugs", () => {
    expect(slugify("Jollof Rice & Grilled Chicken!")).toBe("jollof-rice-grilled-chicken");
    expect(slugify("  Amoxicillin 500mg (Capsules)  ")).toBe("amoxicillin-500mg-capsules");
  });

  it("falls back to 'item' when no alphanumeric characters remain", () => {
    expect(slugify("!!!")).toBe("item");
  });
});

describe("parseTags", () => {
  it("splits comma-separated tags, trims, lowercases, deduplicates, and caps at 12", () => {
    expect(parseTags(" Spicy, Popular, spicy ,  ")).toEqual(["spicy", "popular"]);
    expect(parseTags("a,b,c,d,e,f,g,h,i,j,k,l,m,n")).toHaveLength(12);
  });
});

describe("validateImageFile", () => {
  it("accepts jpeg, png, and webp up to 2 MB", () => {
    expect(validateImageFile({ type: "image/jpeg", size: 500_000 })).toEqual({ ok: true, ext: "jpg" });
    expect(validateImageFile({ type: "image/png", size: 2 * 1024 * 1024 })).toEqual({ ok: true, ext: "png" });
    expect(validateImageFile({ type: "image/webp", size: 1024 })).toEqual({ ok: true, ext: "webp" });
  });

  it("rejects unsupported types and oversized files", () => {
    expect(validateImageFile({ type: "image/gif", size: 1000 }).ok).toBe(false);
    expect(validateImageFile({ type: "image/svg+xml", size: 1000 }).ok).toBe(false);
    expect(validateImageFile({ type: "image/jpeg", size: 2 * 1024 * 1024 + 1 }).ok).toBe(false);
    expect(validateImageFile({ type: "image/jpeg", size: 0 }).ok).toBe(false);
  });
});

describe("validateProductInput", () => {
  const validFood = {
    name: "Smoky Jollof Rice",
    category: "food" as const,
    vendorId: "11111111-1111-1111-1111-111111111111",
    subcategory: "Rice Dishes",
    priceNaira: 3500,
    compareAtNaira: 4000,
    description: "Party-style jollof rice.",
    unit: "per plate",
    requiresPrescription: false,
    imageUrl: "https://tfuomncjkounclgkdpaz.supabase.co/storage/v1/object/public/product-images/a.jpg",
    imageEmoji: "🍛",
    tags: ["popular", "rice"],
    inStock: true,
    isHidden: false,
  };

  it("accepts a valid food product with a restaurant", () => {
    const res = validateProductInput(validFood);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.vendorId).toBe(validFood.vendorId);
      expect(res.data.priceNaira).toBe(3500);
    }
  });

  it("refuses a food product without a restaurant", () => {
    const res = validateProductInput({ ...validFood, vendorId: "" });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.toLowerCase()).toContain("restaurant");
  });

  it("refuses a pharmacy product with a restaurant assigned", () => {
    const res = validateProductInput({ ...validFood, category: "pharmacy" });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error.toLowerCase()).toContain("pharmacy");
  });

  it("accepts a valid pharmacy product without a restaurant", () => {
    const res = validateProductInput({
      ...validFood,
      category: "pharmacy",
      vendorId: null,
      requiresPrescription: true,
      imageEmoji: "💊",
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.vendorId).toBeNull();
      expect(res.data.requiresPrescription).toBe(true);
    }
  });

  it("supports custom categories with optional vendor mode", () => {
    const noVendor = validateProductInput(
      { ...validFood, category: "drinks", vendorId: null },
      { vendorMode: "optional", allowsPrescription: false, emoji: "🥤" }
    );
    expect(noVendor.ok).toBe(true);
    if (noVendor.ok) expect(noVendor.data.vendorId).toBeNull();

    const withVendor = validateProductInput(
      { ...validFood, category: "drinks", vendorId: validFood.vendorId },
      { vendorMode: "optional", allowsPrescription: false, emoji: "🥤" }
    );
    expect(withVendor.ok).toBe(true);
    if (withVendor.ok) expect(withVendor.data.vendorId).toBe(validFood.vendorId);
  });

  it("rejects negative or non-integer prices and non-https image URLs", () => {
    expect(validateProductInput({ ...validFood, priceNaira: -100 }).ok).toBe(false);
    expect(validateProductInput({ ...validFood, priceNaira: 12.5 }).ok).toBe(false);
    expect(validateProductInput({ ...validFood, imageUrl: "javascript:alert(1)" }).ok).toBe(false);
  });
});

describe("validateCategoryInput", () => {
  it("validates and defaults category fields", () => {
    const res = validateCategoryInput({ name: "  Drinks & Smoothies  ", tone: "brand", vendorMode: "optional" });
    expect(res).toEqual({
      ok: true,
      data: {
        name: "Drinks & Smoothies",
        description: "",
        emoji: "🛍️",
        tone: "brand",
        vendorMode: "optional",
        allowsPrescription: false,
      },
    });
  });

  it("rejects blank or overly long category names", () => {
    expect(validateCategoryInput({ name: "   " }).ok).toBe(false);
    expect(validateCategoryInput({ name: "a".repeat(81) }).ok).toBe(false);
  });
});

describe("validateSubcategoryName", () => {
  it("trims valid names and rejects empty or overly long names", () => {
    expect(validateSubcategoryName("  Fresh Juices  ")).toEqual({ ok: true, name: "Fresh Juices" });
    expect(validateSubcategoryName("  ").ok).toBe(false);
    expect(validateSubcategoryName("x".repeat(81)).ok).toBe(false);
  });
});

describe("validateVendorName", () => {
  it("trims valid restaurant names and rejects empty or overly long names", () => {
    expect(validateVendorName("  Maximfood  ")).toEqual({ ok: true, name: "Maximfood" });
    expect(validateVendorName("   ").ok).toBe(false);
    expect(validateVendorName("a".repeat(101)).ok).toBe(false);
  });
});
