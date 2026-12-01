"use client";

import { useState } from "react";
import Image from "next/image";
import type { Product } from "@/lib/types";
import { CATEGORY_TONE_BACKDROP } from "@/lib/categories";
import { useCatalog } from "@/context/catalog-context";

/** Photo (or emoji fallback) on a pastel backdrop. Fills its `relative` parent. */
export function ProductImage({
  product,
  className = "",
  sizes = "(min-width: 1024px) 25vw, 50vw",
  preload = false,
}: {
  product: Product;
  className?: string;
  sizes?: string;
  preload?: boolean;
}) {
  const { getCategory } = useCatalog();
  const [failed, setFailed] = useState(false);
  const showPhoto = Boolean(product.imageUrl) && !failed;
  const tone = getCategory(product.category).tone;

  return (
    <div className={`absolute inset-0 overflow-hidden ${CATEGORY_TONE_BACKDROP[tone]} ${className}`}>
      {showPhoto ? (
        <Image
          src={product.imageUrl!}
          alt={product.name}
          fill
          preload={preload}
          sizes={sizes}
          className="object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <div className="grid h-full w-full place-items-center text-6xl" aria-hidden>
          {product.imageEmoji}
        </div>
      )}
    </div>
  );
}
