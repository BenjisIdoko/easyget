import { CartProvider } from "@/context/cart-context";
import { CatalogProvider } from "@/context/catalog-context";
import { getCatalog } from "@/lib/catalog";
import { ToastProvider } from "@/context/toast-context";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
import { BottomNav } from "@/components/bottom-nav";

/** The storefront: catalogue, cart, toasts and the shop's navigation. The admin has its own layout. */
export default async function ShopLayout({ children }: LayoutProps<"/">) {
  const { products, vendors, categories, storeSettings } = await getCatalog();
  // Client cards/cart never render full descriptions (product/[slug] reads getCatalog() on the server).
  const clientProducts = products.map((p) => (p.description ? { ...p, description: "" } : p));

  return (
    <CatalogProvider
      products={clientProducts}
      vendors={vendors}
      categories={categories}
      storeSettings={storeSettings}
    >
      <CartProvider>
        <ToastProvider>
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
          <BottomNav />
        </ToastProvider>
      </CartProvider>
    </CatalogProvider>
  );
}
