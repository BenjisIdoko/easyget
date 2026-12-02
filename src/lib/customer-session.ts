import { cache } from "react";
import { createSessionClient } from "./supabase/server";
import type { UserProfile } from "./types";

export type CustomerSession =
  | { status: "anonymous" }
  | { status: "authenticated"; profile: UserProfile };

/**
 * Signed-in customer session & profile. Memoized per request with React `cache()`.
 * Falls back cleanly to Auth user metadata if the `profiles` migration hasn't been run yet.
 */
export const getCustomerSession = cache(async (): Promise<CustomerSession> => {
  const supabase = await createSessionClient();
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) return { status: "anonymous" };

  const { data: row } = await supabase
    .from("profiles")
    .select("full_name, phone, default_address, delivery_notes")
    .eq("user_id", user.id)
    .maybeSingle();

  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const metaName = typeof meta.full_name === "string" ? meta.full_name : "";
  const metaPhone = typeof meta.phone === "string" ? meta.phone : "";

  return {
    status: "authenticated",
    profile: {
      userId: user.id,
      email: user.email ?? "",
      fullName: row?.full_name || metaName,
      phone: row?.phone || metaPhone,
      defaultAddress: row?.default_address ?? "",
      deliveryNotes: row?.delivery_notes ?? "",
    },
  };
});
