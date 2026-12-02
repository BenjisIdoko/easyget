import { cacheLife, cacheTag } from "next/cache";
import { isSupabaseConfigured, supabase } from "./supabase";
import { products as mockProducts } from "./products";
import { vendors as mockVendors } from "./menus";
import { DEFAULT_CATEGORIES, deriveSubcategoriesFromProducts } from "./categories";
import { DEFAULT_STORE_SETTINGS } from "./delivery";
import type {
  Category,
  CategoryTone,
  CategoryVendorMode,
  Product,
  StoreSettings,
  Subcategory,
  Vendor,
} from "./types";

export interface Catalog {
  products: Product[];
  vendors: Vendor[];
  categories?: Category[];
  subcategories?: Subcategory[];
  storeSettings?: StoreSettings;
}

function isMissingRelationError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    Boolean(error.message && /could not find the table|does not exist/i.test(error.message))
  );
}

/**
 * Reads the live catalog from Supabase (anon key; row-level security only
 * exposes active vendors, active categories, and non-hidden products). With no
 * Supabase configured (e.g. a fresh clone without .env.local) it falls back to
 * the built-in menu data. A configured-but-failing database throws instead of
 * silently showing stale prices.
 *
 * Use this where prices decide money (the orders API). For pages, use
 * getCatalog(), which caches it.
 */
export async function fetchCatalog(): Promise<Catalog> {
  if (!supabase || !isSupabaseConfigured) {
    return {
      products: mockProducts,
      vendors: mockVendors,
      categories: DEFAULT_CATEGORIES,
      subcategories: deriveSubcategoriesFromProducts(mockProducts),
      storeSettings: DEFAULT_STORE_SETTINGS,
    };
  }

  const [vendorRes, productRes, categoryRes, subcategoryRes, settingsRes] = await Promise.all([
    supabase.from("vendors").select("id, name").order("name"),
    supabase
      .from("products")
      .select(
        "id, slug, name, category, vendor_id, subcategory, price_naira, compare_at_naira, description, requires_prescription, unit, image_url, image_emoji, tags, in_stock"
      )
      .order("sort_order"),
    supabase
      .from("categories")
      .select("slug, name, description, emoji, tone, vendor_mode, allows_prescription")
      .order("sort_order")
      .order("name"),
    supabase
      .from("subcategories")
      .select("id, category_slug, slug, name")
      .order("sort_order")
      .order("name"),
    supabase
      .from("store_settings")
      .select("store_name, delivery_area, delivery_fee_naira, support_phone, support_whatsapp, business_hours")
      .eq("id", 1)
      .maybeSingle(),
  ]);

  if (vendorRes.error) throw new Error(`Could not load vendors: ${vendorRes.error.message}`);
  if (productRes.error) throw new Error(`Could not load products: ${productRes.error.message}`);

  const products: Product[] = productRes.data.map(
    (r): Product => ({
      id: r.id,
      slug: r.slug,
      name: r.name,
      category: r.category,
      vendorId: r.vendor_id ?? undefined,
      subcategory: r.subcategory,
      priceNaira: r.price_naira,
      compareAtNaira: r.compare_at_naira ?? undefined,
      description: r.description,
      requiresPrescription: r.requires_prescription,
      unit: r.unit,
      imageEmoji: r.image_emoji,
      imageUrl: r.image_url ?? undefined,
      tags: r.tags,
      inStock: r.in_stock,
    })
  );

  // Gracefully fall back if the categories/subcategories migration has not been applied yet.
  let categories: Category[];
  if (categoryRes.error) {
    if (!isMissingRelationError(categoryRes.error)) {
      throw new Error(`Could not load categories: ${categoryRes.error.message}`);
    }
    categories = DEFAULT_CATEGORIES;
  } else {
    categories = (categoryRes.data ?? []).map((c) => ({
      slug: c.slug,
      name: c.name,
      description: c.description,
      emoji: c.emoji,
      tone: c.tone as CategoryTone,
      vendorMode: c.vendor_mode as CategoryVendorMode,
      allowsPrescription: c.allows_prescription,
    }));
  }

  let subcategories: Subcategory[];
  if (subcategoryRes.error) {
    if (!isMissingRelationError(subcategoryRes.error)) {
      throw new Error(`Could not load subcategories: ${subcategoryRes.error.message}`);
    }
    subcategories = deriveSubcategoriesFromProducts(products);
  } else {
    subcategories = (subcategoryRes.data ?? []).map((s) => ({
      id: s.id,
      categorySlug: s.category_slug,
      slug: s.slug,
      name: s.name,
    }));
  }

  let storeSettings: StoreSettings = DEFAULT_STORE_SETTINGS;
  if (!settingsRes.error && settingsRes.data) {
    storeSettings = {
      storeName: settingsRes.data.store_name || DEFAULT_STORE_SETTINGS.storeName,
      deliveryArea: settingsRes.data.delivery_area || DEFAULT_STORE_SETTINGS.deliveryArea,
      deliveryFeeNaira:
        typeof settingsRes.data.delivery_fee_naira === "number"
          ? settingsRes.data.delivery_fee_naira
          : DEFAULT_STORE_SETTINGS.deliveryFeeNaira,
      supportPhone: settingsRes.data.support_phone ?? "",
      supportWhatsapp: settingsRes.data.support_whatsapp || DEFAULT_STORE_SETTINGS.supportWhatsapp,
      businessHours: settingsRes.data.business_hours || DEFAULT_STORE_SETTINGS.businessHours,
    };
  } else if (settingsRes.error && !isMissingRelationError(settingsRes.error)) {
    throw new Error(`Could not load store settings: ${settingsRes.error.message}`);
  }

  return {
    vendors: vendorRes.data,
    products,
    categories,
    subcategories,
    storeSettings,
  };
}

/** Cached for pages. Tagged "catalog" so admin edits revalidate immediately via updateTag("catalog"). */
export async function getCatalog(): Promise<Catalog> {
  "use cache";
  cacheLife("hours");
  cacheTag("catalog");
  return fetchCatalog();
}
