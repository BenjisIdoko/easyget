import { notFound } from "next/navigation";
import { getAdminSession } from "@/lib/admin-session";
import { createSessionClient } from "@/lib/supabase/server";
import { DEFAULT_STORE_SETTINGS } from "@/lib/delivery";
import type { StoreSettings } from "@/lib/types";
import { SettingsManager, type AdminTeamMember } from "@/components/admin/settings-manager";

// The whole admin reads the staff session, so it renders per request instead of from a static shell.
export const instant = false;

export default async function AdminSettingsPage() {
  const [session, supabase] = await Promise.all([getAdminSession(), createSessionClient()]);
  if (session.status !== "admin") notFound();

  const [userRes, profileRes, settingsRes, teamRes] = await Promise.all([
    supabase.auth.getUser(),
    supabase
      .from("profiles")
      .select("full_name, phone")
      .eq("user_id", session.userId)
      .maybeSingle(),
    supabase
      .from("store_settings")
      .select("store_name, delivery_area, delivery_fee_naira, support_phone, support_whatsapp, business_hours")
      .eq("id", 1)
      .maybeSingle(),
    supabase.from("admin_users").select("user_id, is_pharmacist, email, display_name").order("created_at"),
  ]);

  const meta = (userRes.data.user?.user_metadata ?? {}) as Record<string, unknown>;
  const initialFullName =
    profileRes.data?.full_name || (typeof meta.full_name === "string" ? meta.full_name : "");
  const initialPhone =
    profileRes.data?.phone || (typeof meta.phone === "string" ? meta.phone : "");

  const storeSettingsMigrated = !settingsRes.error;
  const storeSettings: StoreSettings =
    !settingsRes.error && settingsRes.data
      ? {
          storeName: settingsRes.data.store_name || DEFAULT_STORE_SETTINGS.storeName,
          deliveryArea: settingsRes.data.delivery_area || DEFAULT_STORE_SETTINGS.deliveryArea,
          deliveryFeeNaira:
            typeof settingsRes.data.delivery_fee_naira === "number"
              ? settingsRes.data.delivery_fee_naira
              : DEFAULT_STORE_SETTINGS.deliveryFeeNaira,
          supportPhone: settingsRes.data.support_phone ?? "",
          supportWhatsapp: settingsRes.data.support_whatsapp || DEFAULT_STORE_SETTINGS.supportWhatsapp,
          businessHours: settingsRes.data.business_hours || DEFAULT_STORE_SETTINGS.businessHours,
        }
      : DEFAULT_STORE_SETTINGS;

  // Fallback query if display_name / email columns haven't been added to admin_users yet.
  let team: AdminTeamMember[] = [];
  if (!teamRes.error && teamRes.data) {
    team = teamRes.data.map((m) => ({
      userId: m.user_id as string,
      email: (m.email as string) || (m.user_id === session.userId ? session.email : ""),
      displayName: (m.display_name as string) || "",
      isPharmacist: Boolean(m.is_pharmacist),
    }));
  } else {
    const fallbackTeam = await supabase
      .from("admin_users")
      .select("user_id, is_pharmacist")
      .order("created_at");
    team = (fallbackTeam.data ?? []).map((m) => ({
      userId: m.user_id as string,
      email: m.user_id === session.userId ? session.email : "",
      displayName: m.user_id === session.userId ? initialFullName : "",
      isPharmacist: Boolean(m.is_pharmacist),
    }));
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your staff profile, password, store delivery fee, and team roles.
        </p>
      </div>

      <SettingsManager
        currentUserId={session.userId}
        email={session.email}
        isPharmacist={session.isPharmacist}
        initialFullName={initialFullName}
        initialPhone={initialPhone}
        storeSettings={storeSettings}
        storeSettingsMigrated={storeSettingsMigrated}
        team={team}
      />
    </div>
  );
}
