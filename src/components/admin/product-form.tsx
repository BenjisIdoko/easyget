"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, Loader2, Plus } from "lucide-react";
import type { ProductCategory } from "@/lib/types";
import type { AdminCategoryOption, AdminSubcategoryOption } from "@/lib/admin-category-loader";
import { parseTags } from "@/lib/admin-catalog";
import { saveProduct } from "@/app/(admin)/admin/(panel)/products/actions";
import { createSubcategory } from "@/app/(admin)/admin/(panel)/categories/actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ImageUploader } from "./image-uploader";

const NO_VENDOR = "__none__";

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
        <Alert variant="destructive">
          <AlertCircle className="size-4" aria-hidden />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {savedNotice && (
        <Alert className="border-pharmacy/30 bg-pharmacy-light/70 text-pharmacy">
          <Check className="size-4" aria-hidden />
          <AlertDescription className="text-pharmacy">
            Product saved and storefront updated.
          </AlertDescription>
        </Alert>
      )}

      {/* Photo */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="font-display text-base">Photo</CardTitle>
          <CardDescription>Shown on product cards and detail pages.</CardDescription>
        </CardHeader>
        <CardContent>
          <ImageUploader
            value={imageUrl}
            onChange={setImageUrl}
            emojiFallback={imageEmoji}
            tone={selectedCategory.tone}
          />
        </CardContent>
      </Card>

      {/* Core details */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="font-display text-base">Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="product-name">Product name</Label>
            <Input
              id="product-name"
              type="text"
              required
              maxLength={150}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Smoky Jollof Rice & Chicken"
              className="h-11"
            />
          </div>

          {/* Category select */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="product-category">Category</Label>
              <Link
                href="/admin/categories"
                className="text-xs font-semibold text-brand hover:underline"
              >
                + Manage categories
              </Link>
            </div>
            <Select value={category} onValueChange={handleCategoryChange}>
              <SelectTrigger id="product-category" className="h-11 w-full">
                <SelectValue placeholder="Select a category…" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((c) => (
                  <SelectItem key={c.slug} value={c.slug}>
                    {c.emoji} {c.name}
                    {!c.isActive ? " (hidden)" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Restaurant select adapts to category vendorMode */}
          {selectedCategory.vendorMode === "none" ? (
            <p className="rounded-lg border border-pharmacy/20 bg-pharmacy-light/50 px-3.5 py-2.5 text-xs text-pharmacy">
              Items in {selectedCategory.name} have no public restaurant attached.
            </p>
          ) : (
            <div className="space-y-2">
              <Label htmlFor="product-vendor">
                Restaurant{" "}
                {selectedCategory.vendorMode === "required" ? (
                  <span className="text-destructive">*</span>
                ) : (
                  <span className="font-normal text-muted-foreground">(optional)</span>
                )}
              </Label>
              <Select
                value={vendorId || NO_VENDOR}
                onValueChange={(val) => setVendorId(val === NO_VENDOR ? "" : val)}
              >
                <SelectTrigger id="product-vendor" className="h-11 w-full">
                  <SelectValue
                    placeholder={
                      selectedCategory.vendorMode === "required"
                        ? "Select a restaurant…"
                        : "No restaurant (EasyGet direct)"
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_VENDOR}>
                    {selectedCategory.vendorMode === "required"
                      ? "Select a restaurant…"
                      : "No restaurant (EasyGet direct)"}
                  </SelectItem>
                  {vendors.map((v) => (
                    <SelectItem key={v.id} value={v.id}>
                      {v.name}
                      {!v.is_active ? " (inactive)" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Subcategory dropdown + inline "+ New subcategory" */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="product-subcategory">Subcategory</Label>
                <button
                  type="button"
                  onClick={() => {
                    setAddingSub((v) => !v);
                    setSubError(null);
                  }}
                  className="text-xs font-semibold text-brand hover:underline"
                >
                  {addingSub ? "Pick existing" : "+ New subcategory"}
                </button>
              </div>

              {addingSub || categorySubcategories.length === 0 ? (
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <Input
                      id="product-subcategory"
                      type="text"
                      maxLength={80}
                      value={addingSub ? newSubName : subcategory}
                      onChange={(e) =>
                        addingSub ? setNewSubName(e.target.value) : setSubcategory(e.target.value)
                      }
                      placeholder="e.g. Rice Dishes, Pain Relief…"
                      className="h-11 flex-1"
                    />
                    {addingSub && (
                      <Button
                        type="button"
                        disabled={pendingSub}
                        onClick={handleCreateSubcategory}
                        className="min-h-11 shrink-0"
                      >
                        {pendingSub ? (
                          <Loader2 className="size-4 animate-spin" aria-hidden />
                        ) : (
                          <>
                            <Plus className="size-4" aria-hidden /> Add
                          </>
                        )}
                      </Button>
                    )}
                  </div>
                  {subError && (
                    <p role="alert" className="text-xs font-medium text-destructive">
                      {subError}
                    </p>
                  )}
                </div>
              ) : (
                <Select value={subcategory} onValueChange={setSubcategory}>
                  <SelectTrigger id="product-subcategory" className="h-11 w-full">
                    <SelectValue placeholder="Select a subcategory…" />
                  </SelectTrigger>
                  <SelectContent>
                    {categorySubcategories.map((subName) => (
                      <SelectItem key={subName} value={subName}>
                        {subName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="product-unit">Unit</Label>
              <Input
                id="product-unit"
                type="text"
                maxLength={60}
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="per serving, per pack…"
                className="h-11"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="product-price">Price (₦)</Label>
              <Input
                id="product-price"
                type="number"
                inputMode="numeric"
                required
                min={0}
                max={10000000}
                step={1}
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value)}
                className="h-11 tabular-nums"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="product-compare">Compare-at price (₦, optional)</Label>
              <Input
                id="product-compare"
                type="number"
                inputMode="numeric"
                min={0}
                max={10000000}
                step={1}
                value={compareAtInput}
                onChange={(e) => setCompareAtInput(e.target.value)}
                placeholder="Leave blank if no discount"
                className="h-11 tabular-nums"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="product-description">Description</Label>
            <Textarea
              id="product-description"
              rows={3}
              maxLength={2000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short description shown on the product page…"
              className="min-h-24 resize-y"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="product-tags">Tags (comma-separated)</Label>
              <Input
                id="product-tags"
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="popular, spicy, bestseller"
                className="h-11"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="product-emoji">Fallback emoji</Label>
              <Input
                id="product-emoji"
                type="text"
                maxLength={16}
                value={imageEmoji}
                onChange={(e) => setImageEmoji(e.target.value)}
                className="h-11"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Availability & prescription switches */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="font-display text-base">Availability &amp; rules</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex min-h-14 items-center justify-between gap-4 rounded-lg border border-border bg-muted/40 px-4 py-3">
            <div>
              <Label htmlFor="switch-in-stock" className="cursor-pointer text-sm font-semibold">
                In stock
              </Label>
              <p className="text-xs text-muted-foreground">
                Out-of-stock items remain visible with an &ldquo;Out of stock&rdquo; label.
              </p>
            </div>
            <Switch id="switch-in-stock" checked={inStock} onCheckedChange={setInStock} />
          </div>

          <div className="flex min-h-14 items-center justify-between gap-4 rounded-lg border border-border bg-muted/40 px-4 py-3">
            <div>
              <Label htmlFor="switch-hidden" className="cursor-pointer text-sm font-semibold">
                Hidden from storefront
              </Label>
              <p className="text-xs text-muted-foreground">
                Products are hidden instead of deleted so old orders keep their history.
              </p>
            </div>
            <Switch id="switch-hidden" checked={isHidden} onCheckedChange={setIsHidden} />
          </div>

          {selectedCategory.allowsPrescription && (
            <div className="flex min-h-14 items-center justify-between gap-4 rounded-lg border border-pharmacy/20 bg-pharmacy-light/40 px-4 py-3">
              <div>
                <Label htmlFor="switch-rx" className="cursor-pointer text-sm font-semibold">
                  Requires prescription
                </Label>
                <p className="text-xs text-muted-foreground">
                  Orders with this item cannot move past New until a pharmacist ticks it.
                </p>
              </div>
              <Switch
                id="switch-rx"
                checked={requiresPrescription}
                onCheckedChange={setRequiresPrescription}
              />
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="outline" size="lg" className="min-h-11">
          <Link href="/admin/products">Cancel</Link>
        </Button>
        <Button type="submit" disabled={pending} size="lg" className="min-h-11 px-7">
          {pending ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden /> Saving…
            </>
          ) : isEditing ? (
            "Save changes"
          ) : (
            "Create product"
          )}
        </Button>
      </div>
    </form>
  );
}
