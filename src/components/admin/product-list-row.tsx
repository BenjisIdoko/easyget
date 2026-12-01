"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import Image from "next/image";
import { Check, Eye, EyeOff, Loader2, Pencil, ShieldAlert } from "lucide-react";
import { setHidden, setInStock, setPrice } from "@/app/(admin)/admin/(panel)/products/actions";
import { CATEGORY_TONE_BACKDROP } from "@/lib/categories";
import type { CategoryTone, ProductCategory } from "@/lib/types";

export interface AdminProductRowData {
  id: string;
  name: string;
  category: ProductCategory;
  categoryName: string;
  categoryTone: CategoryTone;
  vendorName: string | null;
  subcategory: string;
  priceNaira: number;
  imageUrl: string | null;
  imageEmoji: string;
  inStock: boolean;
  isHidden: boolean;
  requiresPrescription: boolean;
}

export function ProductListRow({ product }: { product: AdminProductRowData }) {
  const [priceInput, setPriceInput] = useState(String(product.priceNaira));
  const [priceSaved, setPriceSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const [pendingPrice, startPriceTransition] = useTransition();
  const [pendingStock, startStockTransition] = useTransition();
  const [pendingHidden, startHiddenTransition] = useTransition();

  const priceDirty = priceInput.trim() !== String(product.priceNaira);

  function handlePriceSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPriceSaved(false);
    const trimmed = priceInput.trim();
    if (!/^\d+$/.test(trimmed)) {
      setError("Enter a whole Naira amount.");
      return;
    }
    const parsed = Number.parseInt(trimmed, 10);
    startPriceTransition(async () => {
      const res = await setPrice(product.id, parsed);
      if (!res.ok) {
        setError(res.error);
      } else {
        setPriceSaved(true);
        setTimeout(() => setPriceSaved(false), 1800);
      }
    });
  }

  function handleToggleStock() {
    setError(null);
    startStockTransition(async () => {
      const res = await setInStock(product.id, !product.inStock);
      if (!res.ok) setError(res.error);
    });
  }

  function handleToggleHidden() {
    setError(null);
    startHiddenTransition(async () => {
      const res = await setHidden(product.id, !product.isHidden);
      if (!res.ok) setError(res.error);
    });
  }

  const backdrop = CATEGORY_TONE_BACKDROP[product.categoryTone] ?? "bg-brand-light";

  return (
    <li
      className={`rounded-3xl bg-surface p-4 ring-1 ring-border transition ${
        product.isHidden ? "opacity-75" : ""
      }`}
    >
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        {/* Thumbnail + identity */}
        <div className="flex min-w-0 items-center gap-3">
          <div
            className={`relative h-14 w-14 shrink-0 overflow-hidden rounded-2xl ring-1 ring-border ${backdrop}`}
          >
            {product.imageUrl && !imgFailed ? (
              <Image
                src={product.imageUrl}
                alt={product.name}
                fill
                sizes="56px"
                className="object-cover"
                onError={() => setImgFailed(true)}
              />
            ) : (
              <div className="grid h-full w-full place-items-center text-2xl" aria-hidden>
                {product.imageEmoji}
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <Link
                href={`/admin/products/${product.id}`}
                className="truncate font-semibold text-foreground hover:text-brand"
              >
                {product.name}
              </Link>
              {product.requiresPrescription && (
                <span className="inline-flex items-center gap-0.5 rounded-full bg-pharmacy-light px-2 py-0.5 text-[11px] font-semibold text-pharmacy">
                  <ShieldAlert className="h-3 w-3" aria-hidden /> Rx
                </span>
              )}
              {product.isHidden && (
                <span className="rounded-full bg-background px-2 py-0.5 text-[11px] font-semibold text-muted ring-1 ring-border">
                  Hidden
                </span>
              )}
            </div>
            <p className="mt-0.5 truncate text-xs text-muted">
              {product.vendorName ?? product.categoryName} · {product.subcategory}
            </p>
          </div>
        </div>

        {/* Controls: inline price + quick toggles + edit link */}
        <div className="flex flex-wrap items-center gap-2">
          <form onSubmit={handlePriceSubmit} className="flex items-center gap-1.5">
            <label className="sr-only" htmlFor={`price-${product.id}`}>
              Price in Naira for {product.name}
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted">
                ₦
              </span>
              <input
                id={`price-${product.id}`}
                type="number"
                inputMode="numeric"
                min={0}
                max={10000000}
                step={1}
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value)}
                className="min-h-11 w-28 rounded-full border border-border bg-background pl-7 pr-3 text-sm font-semibold tabular-nums outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
              />
            </div>
            {(priceDirty || pendingPrice || priceSaved) && (
              <button
                type="submit"
                disabled={pendingPrice}
                className="press inline-flex min-h-11 items-center gap-1 rounded-full bg-ink px-3.5 text-xs font-semibold text-white hover:bg-brand-dark disabled:opacity-60"
              >
                {pendingPrice ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                ) : priceSaved ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden /> Saved
                  </>
                ) : (
                  "Save"
                )}
              </button>
            )}
          </form>

          <button
            type="button"
            disabled={pendingStock}
            onClick={handleToggleStock}
            aria-pressed={product.inStock}
            className={`press min-h-11 rounded-full px-3.5 text-xs font-semibold transition disabled:opacity-60 ${
              product.inStock
                ? "bg-pharmacy-light text-pharmacy hover:bg-pharmacy/15"
                : "bg-red-50 text-danger hover:bg-red-100"
            }`}
          >
            {product.inStock ? "In stock" : "Out of stock"}
          </button>

          <button
            type="button"
            disabled={pendingHidden}
            onClick={handleToggleHidden}
            aria-pressed={product.isHidden}
            aria-label={product.isHidden ? `Show ${product.name}` : `Hide ${product.name}`}
            className="press inline-flex min-h-11 items-center gap-1.5 rounded-full bg-background px-3.5 text-xs font-semibold text-foreground ring-1 ring-border hover:ring-brand disabled:opacity-60"
          >
            {product.isHidden ? (
              <>
                <EyeOff className="h-3.5 w-3.5 text-muted" aria-hidden /> Hidden
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5 text-brand" aria-hidden /> Visible
              </>
            )}
          </button>

          <Link
            href={`/admin/products/${product.id}`}
            className="press inline-flex min-h-11 items-center gap-1.5 rounded-full bg-background px-3.5 text-xs font-semibold text-ink ring-1 ring-border hover:text-brand"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden /> Edit
          </Link>
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-2 rounded-2xl bg-red-50 px-3 py-2 text-xs font-medium text-danger">
          {error}
        </p>
      )}
    </li>
  );
}
