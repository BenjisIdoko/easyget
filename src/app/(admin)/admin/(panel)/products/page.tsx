import Link from "next/link";
import { AlertCircle, ChevronLeft, ChevronRight, Plus, Search } from "lucide-react";
import { createSessionClient } from "@/lib/supabase/server";
import { sanitizeSearchQuery, UUID_RE } from "@/lib/admin-order-format";
import { loadAdminTaxonomy } from "@/lib/admin-category-loader";
import { findCategory } from "@/lib/categories";
import type { ProductCategory } from "@/lib/types";
import { ProductListRow, type AdminProductRowData } from "@/components/admin/product-list-row";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

// The whole admin reads the staff session, so it renders per request instead of from a static shell.
export const instant = false;

const PAGE_SIZE = 30;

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
  page?: number;
}): string {
  const sp = new URLSearchParams();
  if (params.category !== "all") sp.set("category", params.category);
  if (params.vendor !== "all") sp.set("vendor", params.vendor);
  if (params.stock !== "all") sp.set("stock", params.stock);
  if (params.visibility !== "all") sp.set("visibility", params.visibility);
  if (params.q) sp.set("q", params.q);
  if (params.page && params.page > 1) sp.set("page", String(params.page));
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
  const parsedPage = Number.parseInt(firstParam(sp.page), 10);
  const page = Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1;
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  let productQuery = supabase
    .from("products")
    .select(
      "id, name, category, vendor_id, subcategory, price_naira, image_url, image_emoji, in_stock, is_hidden, requires_prescription",
      { count: "exact" }
    )
    .order("name")
    .range(from, to);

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
  const totalCount = productsRes.count ?? rows.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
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

  const rangeStart = totalCount === 0 ? 0 : from + 1;
  const rangeEnd = Math.min(from + products.length, totalCount);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Products</h1>
          <p className="mt-1 text-sm text-muted-foreground tabular-nums">
            {totalCount === 0
              ? "0 items"
              : `Showing ${rangeStart}–${rangeEnd} of ${totalCount} ${totalCount === 1 ? "item" : "items"}`}
          </p>
        </div>
        <Button asChild size="lg" className="min-h-11">
          <Link href="/admin/products/new">
            <Plus className="size-4" aria-hidden /> New product
          </Link>
        </Button>
      </div>

      {/* Search + filter bar */}
      <Card className="py-4">
        <CardContent className="space-y-3 px-4">
          <form action="/admin/products" method="get" className="flex flex-wrap gap-2">
            {categoryFilter !== "all" && <input type="hidden" name="category" value={categoryFilter} />}
            {stockFilter !== "all" && <input type="hidden" name="stock" value={stockFilter} />}
            {visibilityFilter !== "all" && <input type="hidden" name="visibility" value={visibilityFilter} />}

            <div className="relative min-w-[180px] flex-1">
              <label htmlFor="products-search" className="sr-only">
                Search products by name or subcategory
              </label>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                id="products-search"
                type="search"
                name="q"
                defaultValue={rawQuery}
                placeholder="Search products or subcategory…"
                className="h-11 pl-9"
              />
            </div>

            <div className="min-w-[170px]">
              <label htmlFor="products-vendor" className="sr-only">
                Filter by restaurant
              </label>
              <select
                id="products-vendor"
                name="vendor"
                defaultValue={vendorFilter}
                className="h-11 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <option value="all">All restaurants</option>
                {vendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                    {!v.is_active ? " (inactive)" : ""}
                  </option>
                ))}
              </select>
            </div>

            <Button type="submit" className="min-h-11 px-5">
              Apply
            </Button>

            {hasFilters && (
              <Button asChild variant="outline" className="min-h-11">
                <Link href="/admin/products">Reset</Link>
              </Button>
            )}
          </form>

          <Separator />

          {/* Quick filter pills (dynamic categories + stock + visibility) */}
          <div className="flex flex-wrap gap-1.5">
            <Button
              asChild
              size="sm"
              variant={categoryFilter === "all" ? "default" : "outline"}
              className="min-h-11 rounded-full px-3.5 text-xs font-semibold"
            >
              <Link
                href={buildProductsHref({
                  category: "all",
                  vendor: vendorFilter,
                  stock: stockFilter,
                  visibility: visibilityFilter,
                  q: rawQuery,
                })}
              >
                All categories
              </Link>
            </Button>

            {categories.map((c) => (
              <Button
                key={c.slug}
                asChild
                size="sm"
                variant={categoryFilter === c.slug ? "default" : "outline"}
                className="min-h-11 rounded-full px-3.5 text-xs font-semibold"
              >
                <Link
                  href={buildProductsHref({
                    category: c.slug,
                    vendor: c.vendorMode === "none" ? "all" : vendorFilter,
                    stock: stockFilter,
                    visibility: visibilityFilter,
                    q: rawQuery,
                  })}
                >
                  {c.name}
                </Link>
              </Button>
            ))}

            <Button
              asChild
              size="sm"
              variant={stockFilter === "out" ? "destructive" : "outline"}
              className="min-h-11 rounded-full px-3.5 text-xs font-semibold"
            >
              <Link
                href={buildProductsHref({
                  category: categoryFilter,
                  vendor: vendorFilter,
                  stock: stockFilter === "out" ? "all" : "out",
                  visibility: visibilityFilter,
                  q: rawQuery,
                })}
              >
                Out of stock
              </Link>
            </Button>

            <Button
              asChild
              size="sm"
              variant={visibilityFilter === "hidden" ? "default" : "outline"}
              className={cn(
                "min-h-11 rounded-full px-3.5 text-xs font-semibold",
                visibilityFilter === "hidden" && "bg-brand text-white hover:bg-brand/90"
              )}
            >
              <Link
                href={buildProductsHref({
                  category: categoryFilter,
                  vendor: vendorFilter,
                  stock: stockFilter,
                  visibility: visibilityFilter === "hidden" ? "all" : "hidden",
                  q: rawQuery,
                })}
              >
                Hidden
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {loadError && (
        <Alert variant="destructive">
          <AlertCircle className="size-4" aria-hidden />
          <AlertDescription>Could not load products: {loadError}</AlertDescription>
        </Alert>
      )}

      {products.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="font-display text-base font-semibold">No products found</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {hasFilters ? "Try clearing your search or filters." : "Add your first product to get started."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          <ul className="space-y-3">
            {products.map((product) => (
              <ProductListRow key={product.id} product={product} />
            ))}
          </ul>

          {totalPages > 1 && (
            <nav
              aria-label="Products pagination"
              className="flex flex-wrap items-center justify-between gap-3 pt-2"
            >
              <p className="text-xs text-muted-foreground tabular-nums">
                Page {page} of {totalPages}
              </p>
              <div className="flex items-center gap-2">
                {page > 1 ? (
                  <Button asChild variant="outline" className="min-h-11 gap-1">
                    <Link
                      href={buildProductsHref({
                        category: categoryFilter,
                        vendor: vendorFilter,
                        stock: stockFilter,
                        visibility: visibilityFilter,
                        q: rawQuery,
                        page: page - 1,
                      })}
                    >
                      <ChevronLeft className="size-4" aria-hidden /> Previous
                    </Link>
                  </Button>
                ) : (
                  <Button variant="outline" disabled className="min-h-11 gap-1">
                    <ChevronLeft className="size-4" aria-hidden /> Previous
                  </Button>
                )}

                {page < totalPages ? (
                  <Button asChild variant="outline" className="min-h-11 gap-1">
                    <Link
                      href={buildProductsHref({
                        category: categoryFilter,
                        vendor: vendorFilter,
                        stock: stockFilter,
                        visibility: visibilityFilter,
                        q: rawQuery,
                        page: page + 1,
                      })}
                    >
                      Next <ChevronRight className="size-4" aria-hidden />
                    </Link>
                  </Button>
                ) : (
                  <Button variant="outline" disabled className="min-h-11 gap-1">
                    Next <ChevronRight className="size-4" aria-hidden />
                  </Button>
                )}
              </div>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
