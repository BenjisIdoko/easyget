"use server";

import { revalidatePath, updateTag } from "next/cache";
import { getAdminSession } from "@/lib/admin-session";
import { createSessionClient } from "@/lib/supabase/server";
import { UUID_RE } from "@/lib/admin-order-format";
import { slugify, validateVendorName } from "@/lib/admin-catalog";

export type VendorActionResult = { ok: true; id?: string } | { ok: false; error: string };

async function requireAdmin() {
  const session = await getAdminSession();
  return session.status === "admin" ? session : null;
}

function refreshCatalogAndRestaurants() {
  updateTag("catalog");
  revalidatePath("/admin");
  revalidatePath("/admin/restaurants");
  revalidatePath("/admin/products");
}

export async function createRestaurant(rawName: string): Promise<VendorActionResult> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "Not authorised." };

  const validated = validateVendorName(rawName);
  if (!validated.ok) return { ok: false, error: validated.error };

  const supabase = await createSessionClient();
  const baseSlug = slugify(validated.name);
  const { data: existing } = await supabase
    .from("vendors")
    .select("slug")
    .like("slug", `${baseSlug}%`);

  const taken = new Set((existing ?? []).map((r) => r.slug as string));
  let slug = baseSlug;
  let suffix = 2;
  while (taken.has(slug)) {
    slug = `${baseSlug}-${suffix}`;
    suffix += 1;
  }

  const { data, error } = await supabase
    .from("vendors")
    .insert({ name: validated.name, slug, is_active: true })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: `Could not add restaurant: ${error?.message ?? "Unknown error"}` };
  }

  refreshCatalogAndRestaurants();
  return { ok: true, id: data.id };
}

export async function renameRestaurant(id: string, rawName: string): Promise<VendorActionResult> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "Not authorised." };
  if (!UUID_RE.test(id)) return { ok: false, error: "Invalid restaurant id." };

  const validated = validateVendorName(rawName);
  if (!validated.ok) return { ok: false, error: validated.error };

  const supabase = await createSessionClient();
  const { error } = await supabase
    .from("vendors")
    .update({ name: validated.name })
    .eq("id", id);

  if (error) return { ok: false, error: `Could not rename restaurant: ${error.message}` };

  refreshCatalogAndRestaurants();
  return { ok: true, id };
}

export async function setRestaurantActive(id: string, isActive: boolean): Promise<VendorActionResult> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "Not authorised." };
  if (!UUID_RE.test(id)) return { ok: false, error: "Invalid restaurant id." };

  const supabase = await createSessionClient();
  const { error } = await supabase
    .from("vendors")
    .update({ is_active: Boolean(isActive) })
    .eq("id", id);

  if (error) return { ok: false, error: `Could not update restaurant status: ${error.message}` };

  refreshCatalogAndRestaurants();
  return { ok: true, id };
}
