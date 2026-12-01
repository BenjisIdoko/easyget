import { createSessionClient } from "./supabase/server";
import { DEFAULT_CATEGORIES } from "./categories";
import type { CategoryTone, CategoryVendorMode } from "./types";

export interface AdminCategoryOption {
  slug: string;
  name: string;
  emoji: string;
  tone: CategoryTone;
  vendorMode: CategoryVendorMode;
  allowsPrescription: boolean;
  isActive: boolean;
}

export interface AdminSubcategoryOption {
  id: string;
  categorySlug: string;
  name: string;
  isActive: boolean;
}

/**
 * Loads all categories and subcategories for admin screens. Falls back cleanly
 * to built-in categories + distinct product subcategories if the new tables
 * haven't been migrated yet.
 */
export async function loadAdminTaxonomy(): Promise<{
  categories: AdminCategoryOption[];
  subcategories: AdminSubcategoryOption[];
}> {
  const supabase = await createSessionClient();
  const [catRes, subRes] = await Promise.all([
    supabase
      .from("categories")
      .select("slug, name, emoji, tone, vendor_mode, allows_prescription, is_active")
      .order("sort_order")
      .order("name"),
    supabase
      .from("subcategories")
      .select("id, category_slug, name, is_active")
      .order("sort_order")
      .order("name"),
  ]);

  const categories: AdminCategoryOption[] = catRes.error
    ? DEFAULT_CATEGORIES.map((c) => ({ ...c, isActive: true }))
    : (catRes.data ?? []).map((c) => ({
        slug: c.slug,
        name: c.name,
        emoji: c.emoji,
        tone: c.tone as CategoryTone,
        vendorMode: c.vendor_mode as CategoryVendorMode,
        allowsPrescription: c.allows_prescription,
        isActive: c.is_active,
      }));

  if (!subRes.error) {
    return {
      categories,
      subcategories: (subRes.data ?? []).map((s) => ({
        id: s.id,
        categorySlug: s.category_slug,
        name: s.name,
        isActive: s.is_active,
      })),
    };
  }

  // Fallback: derive subcategories from existing products.
  const { data: prodRows } = await supabase.from("products").select("category, subcategory");
  const seen = new Set<string>();
  const subcategories: AdminSubcategoryOption[] = [];
  for (const row of prodRows ?? []) {
    const categorySlug = row.category as string;
    const name = String(row.subcategory ?? "").trim();
    if (!name) continue;
    const key = `${categorySlug}::${name.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    subcategories.push({ id: key, categorySlug, name, isActive: true });
  }
  subcategories.sort((a, b) => a.name.localeCompare(b.name));

  return { categories, subcategories };
}
