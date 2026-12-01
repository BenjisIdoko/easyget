import { createSessionClient } from "./supabase/server";

export type AdminSession =
  | { status: "anonymous" }
  | { status: "not-admin"; email: string }
  | { status: "admin"; userId: string; email: string; isPharmacist: boolean };

/**
 * Who is looking at the admin. The user comes from Supabase Auth (verified
 * with the server, not just read from the cookie); admin rights come from the
 * admin_users table, which row-level security only lets admins read.
 */
export async function getAdminSession(): Promise<AdminSession> {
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
}
