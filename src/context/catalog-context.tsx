"use client";

import { createContext, useContext, useMemo } from "react";
import type { Category, Product, StoreSettings, Vendor } from "@/lib/types";
import { DEFAULT_CATEGORIES, findCategory } from "@/lib/categories";
import { DEFAULT_STORE_SETTINGS } from "@/lib/delivery";

interface CatalogValue {
  products: Product[];
  vendors: Vendor[];
  categories: Category[];
  storeSettings: StoreSettings;
  getProduct: (id: string) => Product | undefined;
  getVendor: (id: string | undefined) => Vendor | undefined;
  getCategory: (slug: string) => Category;
}

const CatalogContext = createContext<CatalogValue | null>(null);

/** Makes the server-loaded catalog available to client components (cart, cards). */
export function CatalogProvider({
  products,
  vendors,
  categories = DEFAULT_CATEGORIES,
  storeSettings = DEFAULT_STORE_SETTINGS,
  children,
}: {
  products: Product[];
  vendors: Vendor[];
  categories?: Category[];
  storeSettings?: StoreSettings;
  children: React.ReactNode;
}) {
  const value = useMemo<CatalogValue>(() => {
    const byId = new Map(products.map((p) => [p.id, p]));
    const vendorById = new Map(vendors.map((v) => [v.id, v]));
    return {
      products,
      vendors,
      categories,
      storeSettings,
      getProduct: (id) => byId.get(id),
      getVendor: (id) => (id ? vendorById.get(id) : undefined),
      getCategory: (slug) => findCategory(categories, slug),
    };
  }, [products, vendors, categories, storeSettings]);

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

export function useCatalog() {
  const ctx = useContext(CatalogContext);
  if (!ctx) throw new Error("useCatalog must be used within a CatalogProvider");
  return ctx;
}
