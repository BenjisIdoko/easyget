"use client";

import { useMemo, useState } from "react";
import { ProductCard } from "@/components/product-card";
import { useCatalog } from "@/context/catalog-context";

const PAGE_SIZE = 24;

export function CategoryBrowser({ category }: { category: string }) {
  const { products: allProducts, vendors } = useCatalog();
  const products = useMemo(
    () => allProducts.filter((p) => p.category === category),
    [allProducts, category]
  );

  const subcategories = useMemo(
    () => ["All", ...Array.from(new Set(products.map((p) => p.subcategory)))],
    [products]
  );
  const [active, setActive] = useState("All");
  const [vendor, setVendor] = useState("all");
  const [limit, setLimit] = useState(PAGE_SIZE);

  const vendorChoices = useMemo(
    () => vendors.filter((v) => products.some((p) => p.vendorId === v.id)),
    [products, vendors]
  );

  const visible = useMemo(
    () =>
      products.filter(
        (p) =>
          (active === "All" || p.subcategory === active) &&
          (vendor === "all" || p.vendorId === vendor)
      ),
    [products, active, vendor]
  );

  const shown = visible.slice(0, limit);
  const remaining = visible.length - shown.length;

  return (
    <div>
      <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden">
        {subcategories.map((s) => (
          <button
            key={s}
            onClick={() => {
              setActive(s);
              setLimit(PAGE_SIZE);
            }}
            aria-pressed={active === s}
            className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-semibold press ${
              active === s
                ? "bg-ink text-white"
                : "bg-surface text-muted ring-1 ring-border hover:text-brand"
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      {vendorChoices.length > 1 && (
        <div className="-mx-5 mt-2 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden">
          {[{ id: "all", name: "All restaurants" }, ...vendorChoices].map((v) => (
            <button
              key={v.id}
              onClick={() => {
                setVendor(v.id);
                setLimit(PAGE_SIZE);
              }}
              aria-pressed={vendor === v.id}
              className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-semibold press ${
                vendor === v.id
                  ? "bg-ink text-white"
                  : "bg-surface text-muted ring-1 ring-border hover:text-brand"
              }`}
            >
              {v.name}
            </button>
          ))}
        </div>
      )}

      {visible.length === 0 ? (
        <p className="mt-10 rounded-3xl bg-surface p-8 text-center text-sm text-muted ring-1 ring-border">
          Nothing here yet — check back soon.
        </p>
      ) : (
        <>
          <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-5 lg:grid-cols-4">
            {shown.map((p, i) => (
              <ProductCard key={`${active}-${vendor}-${p.id}`} product={p} index={i % PAGE_SIZE} />
            ))}
          </div>
          {remaining > 0 && (
            <div className="mt-8 flex justify-center">
              <button
                type="button"
                onClick={() => setLimit((n) => n + PAGE_SIZE)}
                className="pill-btn"
              >
                Show more ({remaining} remaining)
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
