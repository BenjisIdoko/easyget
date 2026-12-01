import type { Category, CategoryTone, Product, Subcategory } from "./types";

export const DEFAULT_CATEGORIES: Category[] = [
  {
    slug: "pharmacy",
    name: "Pharmacy",
    description: "Verified healthcare reviewed by a licensed pharmacist.",
    emoji: "💊",
    tone: "pharmacy",
    vendorMode: "none",
    allowsPrescription: true,
  },
  {
    slug: "food",
    name: "Food Market",
    description: "Fresh and fast meals from partner restaurants.",
    emoji: "🍽️",
    tone: "food",
    vendorMode: "required",
    allowsPrescription: false,
  },
];

export const CATEGORY_TONE_BADGE: Record<CategoryTone, string> = {
  brand: "bg-brand-light text-brand-dark",
  pharmacy: "bg-pharmacy-light text-pharmacy",
  food: "bg-food-light text-food-dark",
};

export const CATEGORY_TONE_BACKDROP: Record<CategoryTone, string> = {
  brand: "bg-brand-light",
  pharmacy: "bg-pharmacy-light",
  food: "bg-food-light",
};

export const CATEGORY_TONE_GRADIENT: Record<CategoryTone, string> = {
  brand: "from-brand-light to-surface",
  pharmacy: "from-pharmacy-light to-surface",
  food: "from-food-light to-surface",
};

export function categoryHref(slug: string): string {
  if (slug === "pharmacy") return "/pharmacy";
  if (slug === "food") return "/food-market";
  return `/category/${encodeURIComponent(slug)}`;
}

/** Resolve category metadata safely, with built-in defaults if not in the list. */
export function findCategory(categories: readonly Category[] | undefined, slug: string): Category {
  const match = categories?.find((c) => c.slug === slug);
  if (match) return match;

  const builtIn = DEFAULT_CATEGORIES.find((c) => c.slug === slug);
  if (builtIn) return builtIn;

  const fallbackName = slug
    .split("-")
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" ");

  return {
    slug,
    name: fallbackName || "Category",
    description: "",
    emoji: "🛍️",
    tone: "brand",
    vendorMode: "optional",
    allowsPrescription: false,
  };
}

/** Derive fallback subcategories from products when the subcategories table is unavailable. */
export function deriveSubcategoriesFromProducts(products: readonly Product[]): Subcategory[] {
  const seen = new Set<string>();
  const result: Subcategory[] = [];
  for (const p of products) {
    const name = p.subcategory.trim();
    if (!name) continue;
    const key = `${p.category}::${name.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "general";
    result.push({
      id: `${p.category}-${slug}`,
      categorySlug: p.category,
      slug,
      name,
    });
  }
  return result;
}
