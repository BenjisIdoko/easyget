import { AlertCircle, Database } from "lucide-react";
import { createSessionClient } from "@/lib/supabase/server";
import type { CategoryTone, CategoryVendorMode } from "@/lib/types";
import {
  CategoryManager,
  type AdminCategoryView,
  type AdminSubcategoryView,
} from "@/components/admin/category-manager";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

// The whole admin reads the staff session, so it renders per request instead of from a static shell.
export const instant = false;

interface CategoryRow {
  id: string;
  slug: string;
  name: string;
  description: string;
  emoji: string;
  tone: CategoryTone;
  vendor_mode: CategoryVendorMode;
  allows_prescription: boolean;
  is_active: boolean;
}

interface SubcategoryRow {
  id: string;
  category_slug: string;
  slug: string;
  name: string;
  is_active: boolean;
}

export default async function CategoriesPage() {
  const supabase = await createSessionClient();
  const [categoriesRes, subcategoriesRes, productsRes] = await Promise.all([
    supabase
      .from("categories")
      .select("id, slug, name, description, emoji, tone, vendor_mode, allows_prescription, is_active")
      .order("sort_order")
      .order("name"),
    supabase
      .from("subcategories")
      .select("id, category_slug, slug, name, is_active")
      .order("sort_order")
      .order("name"),
    supabase.from("products").select("category, subcategory"),
  ]);

  const missingMigration =
    categoriesRes.error?.code === "42P01" ||
    categoriesRes.error?.code === "PGRST205" ||
    Boolean(
      categoriesRes.error?.message &&
        /could not find the table|does not exist/i.test(categoriesRes.error.message)
    );

  if (missingMigration) {
    return (
      <div className="space-y-4">
        <h1 className="font-display text-2xl font-semibold tracking-tight">
          Categories &amp; Subcategories
        </h1>
        <Alert className="border-food/30 bg-food-light/70 text-food-dark">
          <Database className="size-4" aria-hidden />
          <AlertTitle>One-time database update required</AlertTitle>
          <AlertDescription className="text-food-dark/90">
            Run <code>supabase/migrations/20261201000000_categories_and_subcategories.sql</code> in your
            Supabase SQL Editor to enable creating and editing categories and subcategories.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  const loadError =
    categoriesRes.error?.message || subcategoriesRes.error?.message || productsRes.error?.message || null;

  const productCountByCategory = new Map<string, number>();
  const productCountBySub = new Map<string, number>();
  for (const row of productsRes.data ?? []) {
    const cat = row.category as string;
    const sub = (row.subcategory as string).trim().toLowerCase();
    productCountByCategory.set(cat, (productCountByCategory.get(cat) ?? 0) + 1);
    const key = `${cat}::${sub}`;
    productCountBySub.set(key, (productCountBySub.get(key) ?? 0) + 1);
  }

  const subsByCategory = new Map<string, AdminSubcategoryView[]>();
  for (const s of (subcategoriesRes.data ?? []) as SubcategoryRow[]) {
    const list = subsByCategory.get(s.category_slug) ?? [];
    list.push({
      id: s.id,
      categorySlug: s.category_slug,
      slug: s.slug,
      name: s.name,
      isActive: s.is_active,
      productCount: productCountBySub.get(`${s.category_slug}::${s.name.trim().toLowerCase()}`) ?? 0,
    });
    subsByCategory.set(s.category_slug, list);
  }

  const categories: AdminCategoryView[] = ((categoriesRes.data ?? []) as CategoryRow[]).map((c) => ({
    id: c.id,
    slug: c.slug,
    name: c.name,
    description: c.description,
    emoji: c.emoji,
    tone: c.tone,
    vendorMode: c.vendor_mode,
    allowsPrescription: c.allows_prescription,
    isActive: c.is_active,
    productCount: productCountByCategory.get(c.slug) ?? 0,
    subcategories: subsByCategory.get(c.slug) ?? [],
  }));

  const totalSubs = categories.reduce((sum, c) => sum + c.subcategories.length, 0);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">
          Categories &amp; Subcategories
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {categories.length} {categories.length === 1 ? "category" : "categories"} · {totalSubs}{" "}
          {totalSubs === 1 ? "subcategory" : "subcategories"}
        </p>
      </div>

      {loadError && (
        <Alert variant="destructive">
          <AlertCircle className="size-4" aria-hidden />
          <AlertDescription>Could not load categories: {loadError}</AlertDescription>
        </Alert>
      )}

      <CategoryManager categories={categories} />
    </div>
  );
}
