"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import Image from "next/image";
import { AlertCircle, Check, Eye, EyeOff, Loader2, Pencil, ShieldAlert } from "lucide-react";
import { setHidden, setInStock, setPrice } from "@/app/(admin)/admin/(panel)/products/actions";
import { CATEGORY_TONE_BACKDROP } from "@/lib/categories";
import type { CategoryTone, ProductCategory } from "@/lib/types";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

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
    <li>
      <Card className={cn("py-4 transition", product.isHidden && "opacity-75")}>
        <CardContent className="space-y-2.5 px-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            {/* Thumbnail + identity */}
            <div className="flex min-w-0 items-center gap-3">
              <div
                className={cn(
                  "relative size-14 shrink-0 overflow-hidden rounded-xl border border-border",
                  backdrop
                )}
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
                  <div className="grid size-full place-items-center text-2xl" aria-hidden>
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
                    <Badge
                      variant="outline"
                      className="border-pharmacy/20 bg-pharmacy-light text-[11px] text-pharmacy"
                    >
                      <ShieldAlert className="size-3" aria-hidden /> Rx
                    </Badge>
                  )}
                  {product.isHidden && (
                    <Badge variant="secondary" className="text-[11px] text-muted-foreground">
                      Hidden
                    </Badge>
                  )}
                </div>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  {product.vendorName ?? product.categoryName} · {product.subcategory}
                </p>
              </div>
            </div>

            {/* Inline price + quick toggles + edit */}
            <div className="flex flex-wrap items-center gap-2">
              <form onSubmit={handlePriceSubmit} className="flex items-center gap-1.5">
                <label className="sr-only" htmlFor={`price-${product.id}`}>
                  Price in Naira for {product.name}
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground">
                    ₦
                  </span>
                  <Input
                    id={`price-${product.id}`}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={10000000}
                    step={1}
                    value={priceInput}
                    onChange={(e) => setPriceInput(e.target.value)}
                    className="h-11 w-28 pl-7 font-semibold tabular-nums"
                  />
                </div>
                {(priceDirty || pendingPrice || priceSaved) && (
                  <Button type="submit" size="sm" disabled={pendingPrice} className="min-h-11 px-3.5">
                    {pendingPrice ? (
                      <Loader2 className="size-3.5 animate-spin" aria-hidden />
                    ) : priceSaved ? (
                      <>
                        <Check className="size-3.5" aria-hidden /> Saved
                      </>
                    ) : (
                      "Save"
                    )}
                  </Button>
                )}
              </form>

              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={pendingStock}
                onClick={handleToggleStock}
                aria-pressed={product.inStock}
                className={cn(
                  "min-h-11 px-3.5 text-xs font-semibold",
                  product.inStock
                    ? "border-pharmacy/25 bg-pharmacy-light text-pharmacy hover:bg-pharmacy/15 hover:text-pharmacy"
                    : "border-destructive/25 bg-red-50 text-destructive hover:bg-red-100 hover:text-destructive"
                )}
              >
                {product.inStock ? "In stock" : "Out of stock"}
              </Button>

              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={pendingHidden}
                onClick={handleToggleHidden}
                aria-pressed={product.isHidden}
                aria-label={product.isHidden ? `Show ${product.name}` : `Hide ${product.name}`}
                className="min-h-11 gap-1.5 px-3.5 text-xs font-semibold"
              >
                {product.isHidden ? (
                  <>
                    <EyeOff className="size-3.5 text-muted-foreground" aria-hidden /> Hidden
                  </>
                ) : (
                  <>
                    <Eye className="size-3.5 text-brand" aria-hidden /> Visible
                  </>
                )}
              </Button>

              <Button asChild size="sm" variant="outline" className="min-h-11 gap-1.5 px-3.5 text-xs font-semibold">
                <Link href={`/admin/products/${product.id}`}>
                  <Pencil className="size-3.5" aria-hidden /> Edit
                </Link>
              </Button>
            </div>
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertCircle className="size-4" aria-hidden />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </li>
  );
}
