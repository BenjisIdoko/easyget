"use server";

import { revalidatePath, updateTag } from "next/cache";
import { getAdminSession } from "@/lib/admin-session";
import { createSessionClient } from "@/lib/supabase/server";
import { UUID_RE } from "@/lib/admin-order-format";
import { slugify, validateProductInput, type ProductSaveInput } from "@/lib/admin-catalog";

export type ProductActionResult = { ok: true; id?: string } | { ok: false; error: string };

async function requireAdmin() {
  const session = await getAdminSession();
  return session.status === "admin" ? session : null;
}

function refreshCatalogAndAdmin(productId?: string) {
  updateTag("catalog");
  revalidatePath("/admin");
  revalidatePath("/admin/products");
  revalidatePath("/admin/restaurants");
  if (productId) revalidatePath(`/admin/products/${productId}`);
}

export async function saveProduct(input: ProductSaveInput): Promise<ProductActionResult> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "Not authorised." };

  const validated = validateProductInput(input);
  if (!validated.ok) return { ok: false, error: validated.error };
  const data = validated.data;

  const supabase = await createSessionClient();

  if (data.id) {
    const { error } = await supabase
      .from("products")
      .update({
        name: data.name,
        category: data.category,
        vendor_id: data.vendorId,
        subcategory: data.subcategory,
        price_naira: data.priceNaira,
        compare_at_naira: data.compareAtNaira,
        description: data.description,
        unit: data.unit,
        requires_prescription: data.requiresPrescription,
        image_url: data.imageUrl,
        image_emoji: data.imageEmoji,
        tags: data.tags,
        in_stock: data.inStock,
        is_hidden: data.isHidden,
      })
      .eq("id", data.id);

    if (error) {
      return { ok: false, error: `Could not update product: ${error.message}` };
    }

    refreshCatalogAndAdmin(data.id);
    return { ok: true, id: data.id };
  }

  // Generate a unique slug from the product name.
  const baseSlug = slugify(data.name);
  const { data: existing } = await supabase
    .from("products")
    .select("slug")
    .like("slug", `${baseSlug}%`);

  const taken = new Set((existing ?? []).map((r) => r.slug as string));
  let slug = baseSlug;
  let suffix = 2;
  while (taken.has(slug)) {
    slug = `${baseSlug}-${suffix}`;
    suffix += 1;
  }

  const { data: created, error } = await supabase
    .from("products")
    .insert({
      slug,
      name: data.name,
      category: data.category,
      vendor_id: data.vendorId,
      subcategory: data.subcategory,
      price_naira: data.priceNaira,
      compare_at_naira: data.compareAtNaira,
      description: data.description,
      unit: data.unit,
      requires_prescription: data.requiresPrescription,
      image_url: data.imageUrl,
      image_emoji: data.imageEmoji,
      tags: data.tags,
      in_stock: data.inStock,
      is_hidden: data.isHidden,
    })
    .select("id")
    .single();

  if (error || !created) {
    return { ok: false, error: `Could not create product: ${error?.message ?? "Unknown error"}` };
  }

  refreshCatalogAndAdmin(created.id);
  return { ok: true, id: created.id };
}

export async function setInStock(id: string, inStock: boolean): Promise<ProductActionResult> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "Not authorised." };
  if (!UUID_RE.test(id)) return { ok: false, error: "Invalid product id." };

  const supabase = await createSessionClient();
  const { error } = await supabase
    .from("products")
    .update({ in_stock: Boolean(inStock) })
    .eq("id", id);

  if (error) return { ok: false, error: "Could not update stock status." };

  refreshCatalogAndAdmin(id);
  return { ok: true, id };
}

export async function setHidden(id: string, isHidden: boolean): Promise<ProductActionResult> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "Not authorised." };
  if (!UUID_RE.test(id)) return { ok: false, error: "Invalid product id." };

  const supabase = await createSessionClient();
  const { error } = await supabase
    .from("products")
    .update({ is_hidden: Boolean(isHidden) })
    .eq("id", id);

  if (error) return { ok: false, error: "Could not update product visibility." };

  refreshCatalogAndAdmin(id);
  return { ok: true, id };
}

export async function setPrice(id: string, naira: number): Promise<ProductActionResult> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "Not authorised." };
  if (!UUID_RE.test(id)) return { ok: false, error: "Invalid product id." };
  if (typeof naira !== "number" || !Number.isInteger(naira) || naira < 0 || naira > 10_000_000) {
    return { ok: false, error: "Enter a whole Naira price from 0 to 10,000,000." };
  }

  const supabase = await createSessionClient();
  const { error } = await supabase
    .from("products")
    .update({ price_naira: naira })
    .eq("id", id);

  if (error) return { ok: false, error: "Could not update price." };

  refreshCatalogAndAdmin(id);
  return { ok: true, id };
}
