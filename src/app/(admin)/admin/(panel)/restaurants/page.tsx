import { AlertCircle } from "lucide-react";
import { createSessionClient } from "@/lib/supabase/server";
import { RestaurantManager, type AdminRestaurantView } from "@/components/admin/restaurant-manager";
import { Alert, AlertDescription } from "@/components/ui/alert";

// The whole admin reads the staff session, so it renders per request instead of from a static shell.
export const instant = false;

interface VendorRow {
  id: string;
  slug: string;
  name: string;
  is_active: boolean;
}

export default async function RestaurantsPage() {
  const supabase = await createSessionClient();
  const [vendorsRes, productsRes] = await Promise.all([
    supabase.from("vendors").select("id, slug, name, is_active").order("name"),
    supabase.from("products").select("vendor_id").not("vendor_id", "is", null),
  ]);

  const counts = new Map<string, number>();
  for (const row of productsRes.data ?? []) {
    const vid = row.vendor_id as string | null;
    if (!vid) continue;
    counts.set(vid, (counts.get(vid) ?? 0) + 1);
  }

  const restaurants: AdminRestaurantView[] = ((vendorsRes.data ?? []) as VendorRow[]).map((v) => ({
    id: v.id,
    slug: v.slug,
    name: v.name,
    isActive: v.is_active,
    productCount: counts.get(v.id) ?? 0,
  }));

  const loadError = vendorsRes.error?.message || productsRes.error?.message || null;
  const activeCount = restaurants.filter((r) => r.isActive).length;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Restaurants</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {activeCount} active of {restaurants.length} partner{" "}
          {restaurants.length === 1 ? "restaurant" : "restaurants"}
        </p>
      </div>

      {loadError && (
        <Alert variant="destructive">
          <AlertCircle className="size-4" aria-hidden />
          <AlertDescription>Could not load restaurants: {loadError}</AlertDescription>
        </Alert>
      )}

      <RestaurantManager restaurants={restaurants} />
    </div>
  );
}
