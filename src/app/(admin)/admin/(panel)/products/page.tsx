import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { createSessionClient } from "@/lib/supabase/server";
import { sanitizeSearchQuery, UUID_RE } from "@/lib/admin-order-format";
import { loadAdminTaxonomy } from "@/lib/admin-category-loader";
import { findCategory } from "@/lib/categories";
import type { ProductCategory } from "@/lib/types";
import { ProductListRow, type AdminProductRowData } from "@/components/admin/product-list-row";

// The whole admin reads the staff session, so it renders per request instead of from a static shell.
export const instant = false;

interface VendorRow {
  id: string;
  name: string;
  is_active: boolean;
}

interface ProductRow {
  id: string;
  name: string;
  category: ProductCategory;
  vendor_id: string | null;
  subcategory: string;
  price_naira: number;
  image_url: string | null;
  image_emoji: string;
  in_stock: boolean;
  is_hidden: boolean;
  requires_prescription: boolean;
}

function firstParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

function buildProductsHref(params: {
  category: string;
  vendor: string;
  stock: string;
  visibility: string;
  q: string;
}): string {
  const sp = new URLSearchParams();
  if (params.category !== "all") sp.set("category", params.category);
  if (params.vendor !== "all") sp.set("vendor", params.vendor);
  if (params.stock !== "all") sp.set("stock", params.stock);
  if (params.visibility !== "all") sp.set("visibility", params.visibility);
  if (params.q) sp.set("q", params.q);
  const qs = sp.toString();
  return qs ? `/admin/products?${qs}` : "/admin/products";
}

export default async function ProductsPage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await props.searchParams;
  const [{ categories }, supabase] = await Promise.all([loadAdminTaxonomy(), createSessionClient()]);

  const rawCategory = firstParam(sp.category);
  const categoryFilter = categories.some((c) => c.slug === rawCategory) ? rawCategory : "all";
  const rawVendor = firstParam(sp.vendor);
  const vendorFilter = UUID_RE.test(rawVendor) ? rawVendor : "all";
  const rawStock = firstParam(sp.stock);
  const stockFilter = rawStock === "in" || rawStock === "out" ? rawStock : "all";
  const rawVisibility = firstParam(sp.visibility);
  const visibilityFilter = rawVisibility === "visible" || rawVisibility === "hidden" ? rawVisibility : "all";
  const rawQuery = firstParam(sp.q);
  const queryText = sanitizeSearchQuery(rawQuery);

  let productQuery = supabase
    .from("products")
    .select(
      "id, name, category, vendor_id, subcategory, price_naira, image_url, image_emoji, in_stock, is_hidden, requires_prescription"
    )
    .order("name")
    .limit(500);

  if (categoryFilter !== "all") productQuery = productQuery.eq("category", categoryFilter);
  if (vendorFilter !== "all") productQuery = productQuery.eq("vendor_id", vendorFilter);
  if (stockFilter === "in") productQuery = productQuery.eq("in_stock", true);
  if (stockFilter === "out") productQuery = productQuery.eq("in_stock", false);
  if (visibilityFilter === "visible") productQuery = productQuery.eq("is_hidden", false);
  if (visibilityFilter === "hidden") productQuery = productQuery.eq("is_hidden", true);
  if (queryText) {
    productQuery = productQuery.or(
      `name.ilike."*${queryText}*",subcategory.ilike."*${queryText}*",slug.ilike."*${queryText}*"`
    );
  }

  const [vendorsRes, productsRes] = await Promise.all([
    supabase.from("vendors").select("id, name, is_active").order("name"),
    productQuery,
  ]);

  const vendors = (vendorsRes.data ?? []) as VendorRow[];
  const vendorById = new Map(vendors.map((v) => [v.id, v]));
  const categoryBySlug = new Map(categories.map((c) => [c.slug, c]));
  const rows = (productsRes.data ?? []) as ProductRow[];
  const loadError = vendorsRes.error?.message || productsRes.error?.message || null;

  const products: AdminProductRowData[] = rows.map((p) => {
    const vendor = p.vendor_id ? vendorById.get(p.vendor_id) : undefined;
    const cat = categoryBySlug.get(p.category) ?? findCategory(undefined, p.category);
    return {
      id: p.id,
      name: p.name,
      category: p.category,
      categoryName: cat.name,
      categoryTone: cat.tone,
      vendorName: vendor ? (vendor.is_active ? vendor.name : `${vendor.name} (inactive)`) : null,
      subcategory: p.subcategory,
      priceNaira: p.price_naira,
      imageUrl: p.image_url,
      imageEmoji: p.image_emoji,
      inStock: p.in_stock,
      isHidden: p.is_hidden,
      requiresPrescription: p.requires_prescription,
    };
  });

  const hasFilters =
    Boolean(queryText) ||
    categoryFilter !== "all" ||
    vendorFilter !== "all" ||
    stockFilter !== "all" ||
    visibilityFilter !== "all";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold">Products</h1>
          <p className="mt-1 text-sm text-muted">
            {products.length} {products.length === 1 ? "item" : "items"} shown
          </p>
        </div>
        <Link href="/admin/products/new" className="pill-btn">
          <Plus className="h-4 w-4" aria-hidden /> New product
        </Link>
      </div>

      {/* Search + filter bar */}
      <div className="space-y-3 rounded-3xl bg-surface p-4 ring-1 ring-border">
        <form action="/admin/products" method="get" className="flex flex-wrap gap-2">
          {categoryFilter !== "all" && <input type="hidden" name="category" value={categoryFilter} />}
          {stockFilter !== "all" && <input type="hidden" name="stock" value={stockFilter} />}
          {visibilityFilter !== "all" && <input type="hidden" name="visibility" value={visibilityFilter} />}

          <label className="relative min-w-[180px] flex-1">
            <span className="sr-only">Search products by name or subcategory</span>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden
            />
            <input
              type="search"
              name="q"
              defaultValue={rawQuery}
              placeholder="Search products or subcategory…"
              className="input pl-10"
            />
          </label>

          <label className="min-w-[160px]">
            <span className="sr-only">Filter by restaurant</span>
            <select name="vendor" defaultValue={vendorFilter} className="input">
              <option value="all">All restaurants</option>
              {vendors.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                  {!v.is_active ? " (inactive)" : ""}
                </option>
              ))}
            </select>
          </label>

          <button type="submit" className="pill-btn">
            Apply
          </button>

          {hasFilters && (
            <Link
              href="/admin/products"
              className="press inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold text-muted ring-1 ring-border hover:text-brand"
            >
              Reset
            </Link>
          )}
        </form>

        {/* Quick filter pills (dynamic categories + stock + visibility) */}
        <div className="flex flex-wrap gap-1.5">
          <Link
            href={buildProductsHref({
              category: "all",
              vendor: vendorFilter,
              stock: stockFilter,
              visibility: visibilityFilter,
              q: rawQuery,
            })}
            className={`press inline-flex min-h-11 items-center rounded-full px-3.5 text-xs font-semibold transition ${
              categoryFilter === "all"
                ? "bg-ink text-white"
                : "bg-background text-muted ring-1 ring-border hover:text-brand"
            }`}
          >
            All categories
          </Link>

          {categories.map((c) => (
            <Link
              key={c.slug}
              href={buildProductsHref({
                category: c.slug,
                vendor: c.vendorMode === "none" ? "all" : vendorFilter,
                stock: stockFilter,
                visibility: visibilityFilter,
                q: rawQuery,
              })}
              className={`press inline-flex min-h-11 items-center rounded-full px-3.5 text-xs font-semibold transition ${
                categoryFilter === c.slug
                  ? "bg-ink text-white"
                  : "bg-background text-muted ring-1 ring-border hover:text-brand"
              }`}
            >
              {c.name}
            </Link>
          ))}

          <Link
            href={buildProductsHref({
              category: categoryFilter,
              vendor: vendorFilter,
              stock: stockFilter === "out" ? "all" : "out",
              visibility: visibilityFilter,
              q: rawQuery,
            })}
            className={`press inline-flex min-h-11 items-center rounded-full px-3.5 text-xs font-semibold transition ${
              stockFilter === "out"
                ? "bg-danger text-white"
                : "bg-background text-foreground ring-1 ring-border hover:ring-danger"
            }`}
          >
            Out of stock
          </Link>

          <Link
            href={buildProductsHref({
              category: categoryFilter,
              vendor: vendorFilter,
              stock: stockFilter,
              visibility: visibilityFilter === "hidden" ? "all" : "hidden",
              q: rawQuery,
            })}
            className={`press inline-flex min-h-11 items-center rounded-full px-3.5 text-xs font-semibold transition ${
              visibilityFilter === "hidden"
                ? "bg-brand text-white"
                : "bg-background text-foreground ring-1 ring-border hover:ring-brand"
            }`}
          >
            Hidden
          </Link>
        </div>
      </div>

      {loadError && (
        <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-danger">
          Could not load products: {loadError}
        </p>
      )}

      {products.length === 0 ? (
        <div className="rounded-3xl bg-surface px-5 py-12 text-center ring-1 ring-border">
          <p className="font-display text-base font-semibold">No products found</p>
          <p className="mt-1 text-sm text-muted">
            {hasFilters ? "Try clearing your search or filters." : "Add your first product to get started."}
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {products.map((product) => (
            <ProductListRow key={product.id} product={product} />
          ))}
        </ul>
      )}
    </div>
  );
}
