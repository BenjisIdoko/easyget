import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createSessionClient } from "@/lib/supabase/server";
import { UUID_RE } from "@/lib/admin-order-format";
import { loadAdminTaxonomy } from "@/lib/admin-category-loader";
import type { ProductCategory } from "@/lib/types";
import { ProductForm, type AdminVendorOption } from "@/components/admin/product-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

// The whole admin reads the staff session, so it renders per request instead of from a static shell.
export const instant = false;

export default async function EditProductPage(props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  if (!UUID_RE.test(id)) notFound();

  const [supabase, taxonomy] = await Promise.all([createSessionClient(), loadAdminTaxonomy()]);
  const [productRes, vendorsRes] = await Promise.all([
    supabase
      .from("products")
      .select(
        "id, slug, name, category, vendor_id, subcategory, price_naira, compare_at_naira, description, unit, requires_prescription, image_url, image_emoji, tags, in_stock, is_hidden"
      )
      .eq("id", id)
      .maybeSingle(),
    supabase.from("vendors").select("id, name, is_active").order("name"),
  ]);

  if (productRes.error || !productRes.data) notFound();

  const p = productRes.data;
  const vendors = (vendorsRes.data ?? []) as AdminVendorOption[];

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ml-2 min-h-11 text-muted-foreground">
          <Link href="/admin/products">
            <ArrowLeft className="size-4" aria-hidden /> Back to products
          </Link>
        </Button>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
          <h1 className="font-display text-2xl font-semibold tracking-tight">Edit product</h1>
          <Badge variant="outline" className="font-mono text-xs text-muted-foreground">
            {p.slug}
          </Badge>
        </div>
      </div>

      <ProductForm
        vendors={vendors}
        categories={taxonomy.categories}
        subcategories={taxonomy.subcategories}
        initial={{
          id: p.id,
          name: p.name,
          category: p.category as ProductCategory,
          vendorId: p.vendor_id,
          subcategory: p.subcategory,
          priceNaira: p.price_naira,
          compareAtNaira: p.compare_at_naira,
          description: p.description,
          unit: p.unit,
          requiresPrescription: p.requires_prescription,
          imageUrl: p.image_url,
          imageEmoji: p.image_emoji,
          tags: p.tags ?? [],
          inStock: p.in_stock,
          isHidden: p.is_hidden,
        }}
      />
    </div>
  );
}
