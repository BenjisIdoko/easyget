import { cache } from "react";
import { createSessionClient } from "./supabase/server";

export type AdminSession =
  | { status: "anonymous" }
  | { status: "not-admin"; email: string }
  | { status: "admin"; userId: string; email: string; isPharmacist: boolean };

/**
 * Who is looking at the admin. Memoized per request with React `cache()` so
 * PanelLayout and nested admin pages share a single Supabase Auth + admin_users
 * round-trip. Admin rights come from `admin_users`, enforced by RLS.
 */
export const getAdminSession = cache(async (): Promise<AdminSession> => {
  const supabase = await createSessionClient();
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) return { status: "anonymous" };

  const { data: row } = await supabase
    .from("admin_users")
    .select("is_pharmacist")
    .eq("user_id", user.id)
    .maybeSingle();
  if (!row) return { status: "not-admin", email: user.email ?? "" };

  return { status: "admin", userId: user.id, email: user.email ?? "", isPharmacist: row.is_pharmacist };
});
