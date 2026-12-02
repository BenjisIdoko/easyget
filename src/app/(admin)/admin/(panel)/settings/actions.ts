"use server";

import { revalidatePath, updateTag } from "next/cache";
import { getAdminSession } from "@/lib/admin-session";
import { createSessionClient } from "@/lib/supabase/server";
import { UUID_RE } from "@/lib/admin-order-format";
import {
  validatePasswordChange,
  validateProfileInput,
  validateStoreSettingsInput,
  type StoreSettingsInput,
} from "@/lib/profile-validation";

export type SettingsActionResult = { ok: true; message?: string } | { ok: false; error: string };

async function requireAdmin() {
  const session = await getAdminSession();
  return session.status === "admin" ? session : null;
}

export async function updateAdminProfile(input: {
  fullName: string;
  phone: string;
}): Promise<SettingsActionResult> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "Not authorised." };

  const validated = validateProfileInput({
    fullName: input.fullName,
    phone: input.phone,
    defaultAddress: "",
    deliveryNotes: "",
  });
  if (!validated.ok) return { ok: false, error: validated.error };

  const supabase = await createSessionClient();
  const { error: authError } = await supabase.auth.updateUser({
    data: {
      full_name: validated.data.fullName,
      phone: validated.data.phone,
    },
  });
  if (authError) {
    return { ok: false, error: authError.message || "Could not update profile." };
  }

  // Best-effort sync to profiles & admin_users (graceful if migration hasn't run yet).
  await Promise.all([
    supabase.from("profiles").upsert({
      user_id: session.userId,
      full_name: validated.data.fullName,
      phone: validated.data.phone,
    }),
    supabase
      .from("admin_users")
      .update({ display_name: validated.data.fullName, email: session.email })
      .eq("user_id", session.userId),
  ]);

  revalidatePath("/admin");
  revalidatePath("/admin/settings");
  return { ok: true, message: "Profile updated." };
}

export async function updateAdminPassword(
  password: string,
  confirmPassword: string
): Promise<SettingsActionResult> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "Not authorised." };

  const validated = validatePasswordChange(password, confirmPassword);
  if (!validated.ok) return { ok: false, error: validated.error };

  const supabase = await createSessionClient();
  const { error } = await supabase.auth.updateUser({ password: validated.password });
  if (error) return { ok: false, error: error.message || "Could not update password." };

  return { ok: true, message: "Password updated." };
}

export async function updateStoreSettings(input: StoreSettingsInput): Promise<SettingsActionResult> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "Not authorised." };

  const validated = validateStoreSettingsInput(input);
  if (!validated.ok) return { ok: false, error: validated.error };
  const d = validated.data;

  const supabase = await createSessionClient();
  const { error } = await supabase.from("store_settings").upsert({
    id: 1,
    store_name: d.storeName,
    delivery_area: d.deliveryArea,
    delivery_fee_naira: d.deliveryFeeNaira,
    support_phone: d.supportPhone,
    support_whatsapp: d.supportWhatsapp,
    business_hours: d.businessHours,
  });

  if (error) {
    return { ok: false, error: `Could not save store settings: ${error.message}` };
  }

  updateTag("catalog");
  revalidatePath("/admin");
  revalidatePath("/admin/settings");
  return { ok: true, message: "Store settings saved and storefront updated." };
}

export async function setStaffPharmacist(
  targetUserId: string,
  isPharmacist: boolean
): Promise<SettingsActionResult> {
  const session = await requireAdmin();
  if (!session) return { ok: false, error: "Not authorised." };
  if (!UUID_RE.test(targetUserId)) return { ok: false, error: "Invalid staff user id." };

  const supabase = await createSessionClient();
  const { error } = await supabase
    .from("admin_users")
    .update({ is_pharmacist: Boolean(isPharmacist) })
    .eq("user_id", targetUserId);

  if (error) {
    return { ok: false, error: `Could not update pharmacist role: ${error.message}` };
  }

  revalidatePath("/admin/settings");
  revalidatePath("/admin/orders");
  return { ok: true };
}
