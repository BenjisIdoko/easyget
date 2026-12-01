"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Loader2, Plus } from "lucide-react";
import type { ProductCategory } from "@/lib/types";
import type { AdminCategoryOption, AdminSubcategoryOption } from "@/lib/admin-category-loader";
import { parseTags } from "@/lib/admin-catalog";
import { saveProduct } from "@/app/(admin)/admin/(panel)/products/actions";
import { createSubcategory } from "@/app/(admin)/admin/(panel)/categories/actions";
import { ImageUploader } from "./image-uploader";

export interface AdminVendorOption {
  id: string;
  name: string;
  is_active: boolean;
}

export interface ProductFormInitial {
  id?: string;
  name: string;
  category: ProductCategory;
  vendorId: string | null;
  subcategory: string;
  priceNaira: number;
  compareAtNaira: number | null;
  description: string;
  unit: string;
  requiresPrescription: boolean;
  imageUrl: string | null;
  imageEmoji: string;
  tags: string[];
  inStock: boolean;
  isHidden: boolean;
}

export function ProductForm({
  initial,
  vendors,
  categories,
  subcategories: initialSubcategories,
}: {
  initial?: ProductFormInitial;
  vendors: AdminVendorOption[];
  categories: AdminCategoryOption[];
  subcategories: AdminSubcategoryOption[];
}) {
  const router = useRouter();
  const isEditing = Boolean(initial?.id);
  const defaultCategory = initial?.category ?? categories[0]?.slug ?? "food";

  const [name, setName] = useState(initial?.name ?? "");
  const [category, setCategory] = useState<ProductCategory>(defaultCategory);
  const [vendorId, setVendorId] = useState(initial?.vendorId ?? "");
  const [subcategory, setSubcategory] = useState(initial?.subcategory ?? "");
  const [subcategories, setSubcategories] = useState<AdminSubcategoryOption[]>(initialSubcategories);
  const [addingSub, setAddingSub] = useState(false);
  const [newSubName, setNewSubName] = useState("");
  const [subError, setSubError] = useState<string | null>(null);
  const [pendingSub, startSubTransition] = useTransition();

  const [priceInput, setPriceInput] = useState(initial ? String(initial.priceNaira) : "");
  const [compareAtInput, setCompareAtInput] = useState(
    initial?.compareAtNaira != null ? String(initial.compareAtNaira) : ""
  );
  const [unit, setUnit] = useState(initial?.unit ?? (defaultCategory === "pharmacy" ? "per pack" : "per serving"));
  const [description, setDescription] = useState(initial?.description ?? "");
  const [requiresPrescription, setRequiresPrescription] = useState(initial?.requiresPrescription ?? false);
  const [imageUrl, setImageUrl] = useState<string | null>(initial?.imageUrl ?? null);
  const [imageEmoji, setImageEmoji] = useState(
    initial?.imageEmoji ?? categories.find((c) => c.slug === defaultCategory)?.emoji ?? "🍽️"
  );
  const [tagsInput, setTagsInput] = useState((initial?.tags ?? []).join(", "));
  const [inStock, setInStock] = useState(initial?.inStock ?? true);
  const [isHidden, setIsHidden] = useState(initial?.isHidden ?? false);

  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [pending, startTransition] = useTransition();

  const selectedCategory = useMemo(
    () =>
      categories.find((c) => c.slug === category) ?? {
        slug: category,
        name: category,
        emoji: "🛍️",
        tone: "brand" as const,
        vendorMode: "optional" as const,
        allowsPrescription: false,
        isActive: true,
      },
    [categories, category]
  );

  const categorySubcategories = useMemo(() => {
    const names = subcategories
      .filter((s) => s.categorySlug === category)
      .map((s) => s.name);
    if (subcategory && !names.some((n) => n.toLowerCase() === subcategory.toLowerCase())) {
      names.unshift(subcategory);
    }
    return names;
  }, [subcategories, category, subcategory]);

  function handleCategoryChange(nextSlug: ProductCategory) {
    const prevCat = selectedCategory;
    const nextCat = categories.find((c) => c.slug === nextSlug);
    setCategory(nextSlug);
    setSubcategory("");
    setAddingSub(false);
    setSubError(null);

    if (nextCat) {
      if (nextCat.vendorMode === "none") setVendorId("");
      if (!nextCat.allowsPrescription) setRequiresPrescription(false);
      if (imageEmoji === prevCat.emoji) setImageEmoji(nextCat.emoji);
      if (nextSlug === "pharmacy" && unit === "per serving") setUnit("per pack");
      if (nextSlug !== "pharmacy" && unit === "per pack") setUnit("per serving");
    }
  }

  function handleCreateSubcategory() {
    const trimmed = newSubName.trim();
    if (!trimmed) {
      setSubError("Enter a subcategory name.");
      return;
    }
    setSubError(null);
    startSubTransition(async () => {
      const res = await createSubcategory(category, trimmed);
      if (!res.ok) {
        setSubError(res.error);
        return;
      }
      const created = res.subcategory;
      if (created) {
        setSubcategories((prev) => [
          ...prev,
          { id: created.id, categorySlug: created.categorySlug, name: created.name, isActive: true },
        ]);
        setSubcategory(created.name);
      } else {
        setSubcategory(trimmed);
      }
      setNewSubName("");
      setAddingSub(false);
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSavedNotice(false);

    const trimmedPrice = priceInput.trim();
    if (!/^\d+$/.test(trimmedPrice)) {
      setError("Enter a whole Naira price (0 or more).");
      return;
    }
    const priceNaira = Number.parseInt(trimmedPrice, 10);

    let compareAtNaira: number | null = null;
    const trimmedCompare = compareAtInput.trim();
    if (trimmedCompare !== "") {
      if (!/^\d+$/.test(trimmedCompare)) {
        setError("Compare-at price must be a whole Naira amount.");
        return;
      }
      compareAtNaira = Number.parseInt(trimmedCompare, 10);
    }

    if (selectedCategory.vendorMode === "required" && !vendorId) {
      setError(`Products in ${selectedCategory.name} must belong to a restaurant.`);
      return;
    }

    const finalSubcategory = (addingSub && newSubName.trim() ? newSubName : subcategory).trim();
    if (!finalSubcategory) {
      setError("Choose or add a subcategory.");
      return;
    }

    startTransition(async () => {
      const res = await saveProduct({
        id: initial?.id,
        name,
        category,
        vendorId: selectedCategory.vendorMode === "none" ? null : vendorId || null,
        subcategory: finalSubcategory,
        priceNaira,
        compareAtNaira,
        description,
        unit,
        requiresPrescription: selectedCategory.allowsPrescription ? requiresPrescription : false,
        imageUrl,
        imageEmoji,
        tags: parseTags(tagsInput),
        inStock,
        isHidden,
      });

      if (!res.ok) {
        setError(res.error);
        return;
      }

      if (isEditing) {
        setSavedNotice(true);
        setTimeout(() => setSavedNotice(false), 2500);
      } else {
        router.push("/admin/products");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-danger">
          {error}
        </p>
      )}
      {savedNotice && (
        <p
          role="status"
          className="flex items-center gap-2 rounded-2xl bg-pharmacy-light px-4 py-3 text-sm font-medium text-pharmacy"
        >
          <Check className="h-4 w-4" aria-hidden /> Product saved and storefront updated.
        </p>
      )}

      {/* Photo */}
      <section className="rounded-3xl bg-surface p-5 ring-1 ring-border">
        <h2 className="font-display text-base font-semibold">Photo</h2>
        <div className="mt-3">
          <ImageUploader
            value={imageUrl}
            onChange={setImageUrl}
            emojiFallback={imageEmoji}
            tone={selectedCategory.tone}
          />
        </div>
      </section>

      {/* Core details */}
      <section className="space-y-4 rounded-3xl bg-surface p-5 ring-1 ring-border">
        <h2 className="font-display text-base font-semibold">Details</h2>

        <label className="block text-sm font-medium">
          Product name
          <input
            type="text"
            required
            maxLength={150}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Smoky Jollof Rice & Chicken"
            className="input mt-1.5"
          />
        </label>

        {/* Category selector */}
        <div>
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="product-category" className="text-sm font-medium">
              Category
            </label>
            <Link
              href="/admin/categories"
              className="text-xs font-semibold text-brand hover:text-brand-dark"
            >
              + Manage categories
            </Link>
          </div>
          <select
            id="product-category"
            value={category}
            onChange={(e) => handleCategoryChange(e.target.value)}
            className="input mt-1.5"
          >
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.emoji} {c.name}
                {!c.isActive ? " (hidden)" : ""}
              </option>
            ))}
          </select>
        </div>

        {/* Restaurant selector adapts to category vendorMode */}
        {selectedCategory.vendorMode === "none" ? (
          <div className="rounded-2xl bg-pharmacy-light/60 px-4 py-3 text-xs text-pharmacy">
            Items in {selectedCategory.name} have no public restaurant attached.
          </div>
        ) : (
          <label className="block text-sm font-medium">
            Restaurant{" "}
            {selectedCategory.vendorMode === "required" ? (
              <span className="text-danger">*</span>
            ) : (
              <span className="text-xs font-normal text-muted">(optional)</span>
            )}
            <select
              value={vendorId}
              onChange={(e) => setVendorId(e.target.value)}
              className="input mt-1.5"
            >
              <option value="">
                {selectedCategory.vendorMode === "required"
                  ? "Select a restaurant…"
                  : "No restaurant (EasyGet direct)"}
              </option>
              {vendors.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                  {!v.is_active ? " (inactive)" : ""}
                </option>
              ))}
            </select>
          </label>
        )}

        {/* Subcategory dropdown + inline "+ New subcategory" */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="product-subcategory" className="text-sm font-medium">
                Subcategory
              </label>
              <button
                type="button"
                onClick={() => {
                  setAddingSub((v) => !v);
                  setSubError(null);
                }}
                className="text-xs font-semibold text-brand hover:text-brand-dark"
              >
                {addingSub ? "Pick existing" : "+ New subcategory"}
              </button>
            </div>

            {addingSub || categorySubcategories.length === 0 ? (
              <div className="mt-1.5 space-y-2">
                <div className="flex gap-2">
                  <input
                    id="product-subcategory"
                    type="text"
                    maxLength={80}
                    value={addingSub ? newSubName : subcategory}
                    onChange={(e) =>
                      addingSub ? setNewSubName(e.target.value) : setSubcategory(e.target.value)
                    }
                    placeholder="e.g. Rice Dishes, Pain Relief…"
                    className="input flex-1"
                  />
                  {addingSub && (
                    <button
                      type="button"
                      disabled={pendingSub}
                      onClick={handleCreateSubcategory}
                      className="press inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full bg-ink px-4 text-xs font-semibold text-white hover:bg-brand-dark disabled:opacity-60"
                    >
                      {pendingSub ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5" aria-hidden /> Add
                        </>
                      )}
                    </button>
                  )}
                </div>
                {subError && (
                  <p role="alert" className="text-xs font-medium text-danger">
                    {subError}
                  </p>
                )}
              </div>
            ) : (
              <select
                id="product-subcategory"
                value={subcategory}
                onChange={(e) => setSubcategory(e.target.value)}
                required
                className="input mt-1.5"
              >
                <option value="">Select a subcategory…</option>
                {categorySubcategories.map((subName) => (
                  <option key={subName} value={subName}>
                    {subName}
                  </option>
                ))}
              </select>
            )}
          </div>

          <label className="block text-sm font-medium">
            Unit
            <input
              type="text"
              maxLength={60}
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder="per serving, per pack…"
              className="input mt-1.5"
            />
          </label>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium">
            Price (₦)
            <input
              type="number"
              inputMode="numeric"
              required
              min={0}
              max={10000000}
              step={1}
              value={priceInput}
              onChange={(e) => setPriceInput(e.target.value)}
              className="input mt-1.5 tabular-nums"
            />
          </label>

          <label className="block text-sm font-medium">
            Compare-at price (₦, optional)
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={10000000}
              step={1}
              value={compareAtInput}
              onChange={(e) => setCompareAtInput(e.target.value)}
              placeholder="Leave blank if no discount"
              className="input mt-1.5 tabular-nums"
            />
          </label>
        </div>

        <label className="block text-sm font-medium">
          Description
          <textarea
            rows={3}
            maxLength={2000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short description shown on the product page…"
            className="input mt-1.5 min-h-24 resize-y"
          />
        </label>

        <div className="grid gap-4 sm:grid-cols-3">
          <label className="block text-sm font-medium sm:col-span-2">
            Tags (comma-separated)
            <input
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="popular, spicy, bestseller"
              className="input mt-1.5"
            />
          </label>

          <label className="block text-sm font-medium">
            Fallback emoji
            <input
              type="text"
              maxLength={16}
              value={imageEmoji}
              onChange={(e) => setImageEmoji(e.target.value)}
              className="input mt-1.5"
            />
          </label>
        </div>
      </section>

      {/* Availability & prescription flags */}
      <section className="space-y-3 rounded-3xl bg-surface p-5 ring-1 ring-border">
        <h2 className="font-display text-base font-semibold">Availability &amp; rules</h2>

        <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-2xl bg-background px-4 py-2.5">
          <div>
            <p className="text-sm font-semibold text-foreground">In stock</p>
            <p className="text-xs text-muted">Out-of-stock items remain visible with an &ldquo;Out of stock&rdquo; label.</p>
          </div>
          <input
            type="checkbox"
            checked={inStock}
            onChange={(e) => setInStock(e.target.checked)}
            className="h-5 w-5 accent-brand"
          />
        </label>

        <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-2xl bg-background px-4 py-2.5">
          <div>
            <p className="text-sm font-semibold text-foreground">Hidden from storefront</p>
            <p className="text-xs text-muted">Products are hidden instead of deleted so old orders keep their history.</p>
          </div>
          <input
            type="checkbox"
            checked={isHidden}
            onChange={(e) => setIsHidden(e.target.checked)}
            className="h-5 w-5 accent-brand"
          />
        </label>

        {selectedCategory.allowsPrescription && (
          <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-2xl bg-pharmacy-light/50 px-4 py-2.5">
            <div>
              <p className="text-sm font-semibold text-foreground">Requires prescription</p>
              <p className="text-xs text-muted">Orders with this item cannot move past New until a pharmacist ticks it.</p>
            </div>
            <input
              type="checkbox"
              checked={requiresPrescription}
              onChange={(e) => setRequiresPrescription(e.target.checked)}
              className="h-5 w-5 accent-pharmacy"
            />
          </label>
        )}
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/admin/products"
          className="press inline-flex min-h-11 items-center rounded-full px-5 text-sm font-semibold text-muted ring-1 ring-border hover:text-brand"
        >
          Cancel
        </Link>
        <button type="submit" disabled={pending} className="pill-btn h-12 px-7">
          {pending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Saving…
            </>
          ) : isEditing ? (
            "Save changes"
          ) : (
            "Create product"
          )}
        </button>
      </div>
    </form>
  );
}
