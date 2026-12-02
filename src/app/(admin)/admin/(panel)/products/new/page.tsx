import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { createSessionClient } from "@/lib/supabase/server";
import { loadAdminTaxonomy } from "@/lib/admin-category-loader";
import { ProductForm, type AdminVendorOption } from "@/components/admin/product-form";
import { Button } from "@/components/ui/button";

// The whole admin reads the staff session, so it renders per request instead of from a static shell.
export const instant = false;

export default async function NewProductPage() {
  const [supabase, taxonomy] = await Promise.all([createSessionClient(), loadAdminTaxonomy()]);
  const { data } = await supabase.from("vendors").select("id, name, is_active").order("name");
  const vendors = (data ?? []) as AdminVendorOption[];

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ml-2 min-h-11 text-muted-foreground">
          <Link href="/admin/products">
            <ArrowLeft className="size-4" aria-hidden /> Back to products
          </Link>
        </Button>
        <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight">New product</h1>
      </div>

      <ProductForm
        vendors={vendors}
        categories={taxonomy.categories}
        subcategories={taxonomy.subcategories}
      />
    </div>
  );
}
