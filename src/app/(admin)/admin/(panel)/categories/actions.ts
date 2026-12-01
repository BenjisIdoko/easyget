"use server";

import { revalidatePath, updateTag } from "next/cache";
import { getAdminSession } from "@/lib/admin-session";
import { createSessionClient } from "@/lib/supabase/server";
import { UUID_RE } from "@/lib/admin-order-format";
import {
  SLUG_RE,
  slugify,
  validateCategoryInput,
  validateSubcategoryName,
  type CategorySaveInput,
} from "@/lib/admin-catalog";

export type CategoryActionResult =
  | { ok: true; id?: string; slug?: string }
  | { ok: false; error: string };

export type SubcategoryActionResult =
  | {
      ok: true;
      subcategory?: { id: string; categorySlug: string; slug: string; name: string };
    }
  | { ok: false; error: string };

async function requireAdmin() {
  const session = await getAdminSession();
  return session.status === "admin" ? session : null;
}

function refreshCatalogAndCategories() {
  updateTag("catalog");
  revalidatePath("/admin");
  revalidatePath("/admin/categories");
  revalidatePath("/admin/products");
  revalidatePath("/admin/products/new");
}

export async function createCategory(input: CategorySaveInput): Promise<CategoryActionResult> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "Not authorised." };

  const validated = validateCategoryInput(input);
  if (!validated.ok) return { ok: false, error: validated.error };
  const data = validated.data;

  const supabase = await createSessionClient();
  const baseSlug = slugify(data.name);

  const [slugRes, orderRes] = await Promise.all([
    supabase.from("categories").select("slug").like("slug", `${baseSlug}%`),
    supabase.from("categories").select("sort_order").order("sort_order", { ascending: false }).limit(1),
  ]);

  if (slugRes.error) {
    return { ok: false, error: `Could not create category: ${slugRes.error.message}` };
  }

  const taken = new Set((slugRes.data ?? []).map((r) => r.slug as string));
  let slug = baseSlug;
  let suffix = 2;
  while (taken.has(slug)) {
    slug = `${baseSlug}-${suffix}`;
    suffix += 1;
  }

  const nextSortOrder = ((orderRes.data?.[0]?.sort_order as number | undefined) ?? 0) + 1;

  const { data: created, error } = await supabase
    .from("categories")
    .insert({
      slug,
      name: data.name,
      description: data.description,
      emoji: data.emoji,
      tone: data.tone,
      vendor_mode: data.vendorMode,
      allows_prescription: data.allowsPrescription,
      is_active: true,
      sort_order: nextSortOrder,
    })
    .select("id, slug")
    .single();

  if (error || !created) {
    return { ok: false, error: `Could not create category: ${error?.message ?? "Unknown error"}` };
  }

  refreshCatalogAndCategories();
  return { ok: true, id: created.id, slug: created.slug };
}

export async function updateCategory(id: string, input: CategorySaveInput): Promise<CategoryActionResult> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "Not authorised." };
  if (!UUID_RE.test(id)) return { ok: false, error: "Invalid category id." };

  const validated = validateCategoryInput(input);
  if (!validated.ok) return { ok: false, error: validated.error };
  const data = validated.data;

  const supabase = await createSessionClient();
  const { error } = await supabase
    .from("categories")
    .update({
      name: data.name,
      description: data.description,
      emoji: data.emoji,
      tone: data.tone,
      vendor_mode: data.vendorMode,
      allows_prescription: data.allowsPrescription,
    })
    .eq("id", id);

  if (error) return { ok: false, error: `Could not update category: ${error.message}` };

  refreshCatalogAndCategories();
  return { ok: true, id };
}

export async function setCategoryActive(id: string, isActive: boolean): Promise<CategoryActionResult> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "Not authorised." };
  if (!UUID_RE.test(id)) return { ok: false, error: "Invalid category id." };

  const supabase = await createSessionClient();
  const { error } = await supabase
    .from("categories")
    .update({ is_active: Boolean(isActive) })
    .eq("id", id);

  if (error) return { ok: false, error: `Could not update category status: ${error.message}` };

  refreshCatalogAndCategories();
  return { ok: true, id };
}

export async function createSubcategory(
  categorySlug: string,
  rawName: string
): Promise<SubcategoryActionResult> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "Not authorised." };

  const cleanCategory = categorySlug.trim().toLowerCase();
  if (!SLUG_RE.test(cleanCategory)) return { ok: false, error: "Invalid category." };

  const validated = validateSubcategoryName(rawName);
  if (!validated.ok) return { ok: false, error: validated.error };

  const supabase = await createSessionClient();
  const { data: existing, error: loadError } = await supabase
    .from("subcategories")
    .select("slug, name, sort_order")
    .eq("category_slug", cleanCategory);

  if (loadError) {
    return { ok: false, error: `Could not add subcategory: ${loadError.message}` };
  }

  const dup = (existing ?? []).find(
    (s) => (s.name as string).toLowerCase() === validated.name.toLowerCase()
  );
  if (dup) {
    return { ok: false, error: `"${validated.name}" already exists in this category.` };
  }

  const baseSlug = slugify(validated.name);
  const takenSlugs = new Set((existing ?? []).map((s) => s.slug as string));
  let slug = baseSlug;
  let suffix = 2;
  while (takenSlugs.has(slug)) {
    slug = `${baseSlug}-${suffix}`;
    suffix += 1;
  }

  const maxSort = (existing ?? []).reduce(
    (max, s) => Math.max(max, (s.sort_order as number | null) ?? 0),
    0
  );

  const { data: created, error } = await supabase
    .from("subcategories")
    .insert({
      category_slug: cleanCategory,
      slug,
      name: validated.name,
      is_active: true,
      sort_order: maxSort + 1,
    })
    .select("id, category_slug, slug, name")
    .single();

  if (error || !created) {
    return { ok: false, error: `Could not add subcategory: ${error?.message ?? "Unknown error"}` };
  }

  refreshCatalogAndCategories();
  return {
    ok: true,
    subcategory: {
      id: created.id,
      categorySlug: created.category_slug,
      slug: created.slug,
      name: created.name,
    },
  };
}

export async function renameSubcategory(id: string, rawName: string): Promise<SubcategoryActionResult> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "Not authorised." };
  if (!UUID_RE.test(id)) return { ok: false, error: "Invalid subcategory id." };

  const validated = validateSubcategoryName(rawName);
  if (!validated.ok) return { ok: false, error: validated.error };

  const supabase = await createSessionClient();
  const { data: existing, error: loadError } = await supabase
    .from("subcategories")
    .select("id, category_slug, name")
    .eq("id", id)
    .maybeSingle();

  if (loadError || !existing) return { ok: false, error: "Subcategory not found." };

  const { error: updateSubError } = await supabase
    .from("subcategories")
    .update({ name: validated.name })
    .eq("id", id);

  if (updateSubError) {
    return { ok: false, error: `Could not rename subcategory: ${updateSubError.message}` };
  }

  // Keep existing products in sync when a subcategory is renamed.
  if (existing.name !== validated.name) {
    await supabase
      .from("products")
      .update({ subcategory: validated.name })
      .eq("category", existing.category_slug)
      .eq("subcategory", existing.name);
  }

  refreshCatalogAndCategories();
  return { ok: true };
}

export async function setSubcategoryActive(
  id: string,
  isActive: boolean
): Promise<SubcategoryActionResult> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "Not authorised." };
  if (!UUID_RE.test(id)) return { ok: false, error: "Invalid subcategory id." };

  const supabase = await createSessionClient();
  const { error } = await supabase
    .from("subcategories")
    .update({ is_active: Boolean(isActive) })
    .eq("id", id);

  if (error) return { ok: false, error: `Could not update subcategory: ${error.message}` };

  refreshCatalogAndCategories();
  return { ok: true };
}
