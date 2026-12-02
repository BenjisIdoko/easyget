"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { AlertCircle, Check, ChevronDown, ChevronUp, Loader2, Plus, Settings2 } from "lucide-react";
import type { CategoryTone, CategoryVendorMode } from "@/lib/types";
import { CATEGORY_TONE_BADGE } from "@/lib/categories";
import {
  createCategory,
  createSubcategory,
  renameSubcategory,
  setCategoryActive,
  setSubcategoryActive,
  updateCategory,
} from "@/app/(admin)/admin/(panel)/categories/actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

export interface AdminSubcategoryView {
  id: string;
  categorySlug: string;
  slug: string;
  name: string;
  isActive: boolean;
  productCount: number;
}

export interface AdminCategoryView {
  id: string;
  slug: string;
  name: string;
  description: string;
  emoji: string;
  tone: CategoryTone;
  vendorMode: CategoryVendorMode;
  allowsPrescription: boolean;
  isActive: boolean;
  productCount: number;
  subcategories: AdminSubcategoryView[];
}

const VENDOR_MODE_LABELS: Record<CategoryVendorMode, string> = {
  required: "Restaurant required (like Food)",
  optional: "Restaurant optional",
  none: "No restaurant (like Pharmacy)",
};

const TONE_LABELS: Record<CategoryTone, string> = {
  brand: "Violet",
  pharmacy: "Teal",
  food: "Amber",
};

function SubcategoryRow({ sub }: { sub: AdminSubcategoryView }) {
  const [name, setName] = useState(sub.name);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingRename, startRename] = useTransition();
  const [pendingToggle, startToggle] = useTransition();

  const dirty = name.trim() !== sub.name;

  function handleRename(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);
    startRename(async () => {
      const res = await renameSubcategory(sub.id, name);
      if (!res.ok) {
        setError(res.error);
      } else {
        setSaved(true);
        setTimeout(() => setSaved(false), 1800);
      }
    });
  }

  function handleToggle() {
    setError(null);
    startToggle(async () => {
      const res = await setSubcategoryActive(sub.id, !sub.isActive);
      if (!res.ok) setError(res.error);
    });
  }

  return (
    <li
      className={cn(
        "rounded-lg border border-border bg-muted/40 px-3 py-2.5",
        !sub.isActive && "opacity-70"
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <form onSubmit={handleRename} className="flex min-w-[180px] flex-1 items-center gap-2">
          <label className="sr-only" htmlFor={`sub-${sub.id}`}>
            Subcategory name
          </label>
          <Input
            id={`sub-${sub.id}`}
            type="text"
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-11 flex-1 bg-card font-medium"
          />
          {(dirty || pendingRename || saved) && (
            <Button type="submit" size="sm" disabled={pendingRename} className="min-h-11 px-3.5">
              {pendingRename ? (
                <Loader2 className="size-3.5 animate-spin" aria-hidden />
              ) : saved ? (
                <>
                  <Check className="size-3.5" aria-hidden /> Saved
                </>
              ) : (
                "Save"
              )}
            </Button>
          )}
        </form>

        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="tabular-nums text-muted-foreground">
            {sub.productCount} {sub.productCount === 1 ? "item" : "items"}
          </Badge>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={pendingToggle}
            onClick={handleToggle}
            aria-pressed={sub.isActive}
            className={cn(
              "min-h-11 px-3.5 text-xs font-semibold",
              sub.isActive
                ? "border-pharmacy/25 bg-pharmacy-light text-pharmacy hover:bg-pharmacy/15 hover:text-pharmacy"
                : "border-destructive/25 bg-red-50 text-destructive hover:bg-red-100 hover:text-destructive"
            )}
          >
            {sub.isActive ? "Active" : "Hidden"}
          </Button>
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-2 text-xs font-medium text-destructive">
          {error}
        </p>
      )}
    </li>
  );
}

function CategoryCard({ category }: { category: AdminCategoryView }) {
  const [showSettings, setShowSettings] = useState(false);
  const [name, setName] = useState(category.name);
  const [description, setDescription] = useState(category.description);
  const [emoji, setEmoji] = useState(category.emoji);
  const [tone, setTone] = useState<CategoryTone>(category.tone);
  const [vendorMode, setVendorMode] = useState<CategoryVendorMode>(category.vendorMode);
  const [allowsPrescription, setAllowsPrescription] = useState(category.allowsPrescription);

  const [catError, setCatError] = useState<string | null>(null);
  const [catSaved, setCatSaved] = useState(false);
  const [pendingUpdate, startUpdate] = useTransition();
  const [pendingToggle, startToggle] = useTransition();

  const [newSubName, setNewSubName] = useState("");
  const [subError, setSubError] = useState<string | null>(null);
  const [pendingSub, startAddSub] = useTransition();

  function handleSaveCategory(e: React.FormEvent) {
    e.preventDefault();
    setCatError(null);
    setCatSaved(false);
    startUpdate(async () => {
      const res = await updateCategory(category.id, {
        name,
        description,
        emoji,
        tone,
        vendorMode,
        allowsPrescription,
      });
      if (!res.ok) {
        setCatError(res.error);
      } else {
        setCatSaved(true);
        setTimeout(() => setCatSaved(false), 2000);
      }
    });
  }

  function handleToggleActive() {
    setCatError(null);
    startToggle(async () => {
      const res = await setCategoryActive(category.id, !category.isActive);
      if (!res.ok) setCatError(res.error);
    });
  }

  function handleAddSubcategory(e: React.FormEvent) {
    e.preventDefault();
    setSubError(null);
    startAddSub(async () => {
      const res = await createSubcategory(category.slug, newSubName);
      if (!res.ok) {
        setSubError(res.error);
      } else {
        setNewSubName("");
      }
    });
  }

  return (
    <Card className={cn("transition", !category.isActive && "opacity-75")}>
      <Collapsible open={showSettings} onOpenChange={setShowSettings}>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0">
          <div className="flex items-start gap-3">
            <span
              className={cn(
                "grid size-12 shrink-0 place-items-center rounded-xl text-2xl",
                CATEGORY_TONE_BADGE[category.tone]
              )}
              aria-hidden
            >
              {category.emoji}
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="font-display text-lg">{category.name}</CardTitle>
                <Badge variant="outline" className="font-mono text-[11px] text-muted-foreground">
                  {category.slug}
                </Badge>
              </div>
              <CardDescription className="mt-1 text-xs">
                {VENDOR_MODE_LABELS[category.vendorMode]}
                {category.allowsPrescription ? " · Prescription items allowed" : ""}
              </CardDescription>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button asChild size="sm" variant="outline" className="min-h-11 px-3.5 text-xs font-semibold">
              <Link href={`/admin/products?category=${category.slug}`}>
                {category.productCount} {category.productCount === 1 ? "product" : "products"}
              </Link>
            </Button>

            <CollapsibleTrigger asChild>
              <Button type="button" size="sm" variant="outline" className="min-h-11 gap-1.5 px-3.5 text-xs font-semibold">
                <Settings2 className="size-3.5" aria-hidden />
                Settings
                {showSettings ? (
                  <ChevronUp className="size-3.5" aria-hidden />
                ) : (
                  <ChevronDown className="size-3.5" aria-hidden />
                )}
              </Button>
            </CollapsibleTrigger>

            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={pendingToggle}
              onClick={handleToggleActive}
              aria-pressed={category.isActive}
              className={cn(
                "min-h-11 px-4 text-xs font-semibold",
                category.isActive
                  ? "border-pharmacy/25 bg-pharmacy-light text-pharmacy hover:bg-pharmacy/15 hover:text-pharmacy"
                  : "border-destructive/25 bg-red-50 text-destructive hover:bg-red-100 hover:text-destructive"
              )}
            >
              {pendingToggle ? "Updating…" : category.isActive ? "Active" : "Hidden"}
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {!category.isActive && (
            <p className="text-xs text-muted-foreground">
              Hidden from the storefront along with its products.
            </p>
          )}

          {/* Collapsible category settings form */}
          <CollapsibleContent>
            <form
              onSubmit={handleSaveCategory}
              className="space-y-4 rounded-xl border border-border bg-muted/40 p-4"
            >
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor={`cat-name-${category.id}`} className="text-xs">
                    Category name
                  </Label>
                  <Input
                    id={`cat-name-${category.id}`}
                    type="text"
                    required
                    maxLength={80}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="h-11 bg-card"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`cat-emoji-${category.id}`} className="text-xs">
                    Emoji
                  </Label>
                  <Input
                    id={`cat-emoji-${category.id}`}
                    type="text"
                    maxLength={16}
                    value={emoji}
                    onChange={(e) => setEmoji(e.target.value)}
                    className="h-11 bg-card"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor={`cat-desc-${category.id}`} className="text-xs">
                  Short description (shown on category page)
                </Label>
                <Input
                  id={`cat-desc-${category.id}`}
                  type="text"
                  maxLength={300}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="What shoppers can find in this category…"
                  className="h-11 bg-card"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor={`cat-tone-${category.id}`} className="text-xs">
                    Color theme
                  </Label>
                  <Select value={tone} onValueChange={(v) => setTone(v as CategoryTone)}>
                    <SelectTrigger id={`cat-tone-${category.id}`} className="h-11 w-full bg-card">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(Object.keys(TONE_LABELS) as CategoryTone[]).map((t) => (
                        <SelectItem key={t} value={t}>
                          {TONE_LABELS[t]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor={`cat-vendor-mode-${category.id}`} className="text-xs">
                    Restaurant rule
                  </Label>
                  <Select
                    value={vendorMode}
                    onValueChange={(v) => setVendorMode(v as CategoryVendorMode)}
                  >
                    <SelectTrigger id={`cat-vendor-mode-${category.id}`} className="h-11 w-full bg-card">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(Object.keys(VENDOR_MODE_LABELS) as CategoryVendorMode[]).map((m) => (
                        <SelectItem key={m} value={m}>
                          {VENDOR_MODE_LABELS[m]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex min-h-12 items-center justify-between gap-3 rounded-lg border border-border bg-card px-3.5 py-2">
                <Label htmlFor={`cat-rx-${category.id}`} className="cursor-pointer text-xs font-semibold">
                  Allow prescription items in this category
                </Label>
                <Switch
                  id={`cat-rx-${category.id}`}
                  checked={allowsPrescription}
                  onCheckedChange={setAllowsPrescription}
                />
              </div>

              <div className="flex justify-end">
                <Button type="submit" disabled={pendingUpdate} className="min-h-11">
                  {pendingUpdate ? (
                    <>
                      <Loader2 className="size-4 animate-spin" aria-hidden /> Saving…
                    </>
                  ) : catSaved ? (
                    <>
                      <Check className="size-4" aria-hidden /> Saved
                    </>
                  ) : (
                    "Save settings"
                  )}
                </Button>
              </div>
            </form>
          </CollapsibleContent>

          {catError && (
            <Alert variant="destructive">
              <AlertCircle className="size-4" aria-hidden />
              <AlertDescription>{catError}</AlertDescription>
            </Alert>
          )}

          <Separator />

          {/* Subcategories */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Subcategories ({category.subcategories.length})
            </h3>

            <form onSubmit={handleAddSubcategory} className="flex flex-wrap gap-2">
              <label className="sr-only" htmlFor={`new-sub-${category.slug}`}>
                Add subcategory to {category.name}
              </label>
              <Input
                id={`new-sub-${category.slug}`}
                type="text"
                required
                maxLength={80}
                value={newSubName}
                onChange={(e) => setNewSubName(e.target.value)}
                placeholder={`Add subcategory to ${category.name}…`}
                className="h-11 min-w-[200px] flex-1"
              />
              <Button type="submit" disabled={pendingSub} className="min-h-11 px-4">
                {pendingSub ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden /> Adding…
                  </>
                ) : (
                  <>
                    <Plus className="size-4" aria-hidden /> Add subcategory
                  </>
                )}
              </Button>
            </form>

            {subError && (
              <p role="alert" className="text-xs font-medium text-destructive">
                {subError}
              </p>
            )}

            {category.subcategories.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border bg-muted/40 px-4 py-5 text-center text-xs text-muted-foreground">
                No subcategories yet. Add one above so products can be grouped under it.
              </div>
            ) : (
              <ul className="space-y-2">
                {category.subcategories.map((sub) => (
                  <SubcategoryRow key={sub.id} sub={sub} />
                ))}
              </ul>
            )}
          </div>
        </CardContent>
      </Collapsible>
    </Card>
  );
}

export function CategoryManager({ categories }: { categories: AdminCategoryView[] }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [emoji, setEmoji] = useState("🛍️");
  const [tone, setTone] = useState<CategoryTone>("brand");
  const [vendorMode, setVendorMode] = useState<CategoryVendorMode>("optional");
  const [allowsPrescription, setAllowsPrescription] = useState(false);

  const [createError, setCreateError] = useState<string | null>(null);
  const [pendingCreate, startCreate] = useTransition();

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreateError(null);
    startCreate(async () => {
      const res = await createCategory({
        name,
        description,
        emoji,
        tone,
        vendorMode,
        allowsPrescription,
      });
      if (!res.ok) {
        setCreateError(res.error);
      } else {
        setName("");
        setDescription("");
        setEmoji("🛍️");
        setTone("brand");
        setVendorMode("optional");
        setAllowsPrescription(false);
      }
    });
  }

  return (
    <div className="space-y-6">
      {/* Add new category */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="font-display text-base">Add category</CardTitle>
          <CardDescription>
            New categories appear on the storefront home filters and get their own page automatically.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="new-cat-name">Category name</Label>
                <Input
                  id="new-cat-name"
                  type="text"
                  required
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Drinks, Groceries, Personal Care"
                  className="h-11"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="new-cat-emoji">Emoji</Label>
                <Input
                  id="new-cat-emoji"
                  type="text"
                  maxLength={16}
                  value={emoji}
                  onChange={(e) => setEmoji(e.target.value)}
                  className="h-11"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="new-cat-desc">Short description (optional)</Label>
              <Input
                id="new-cat-desc"
                type="text"
                maxLength={300}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Shown at the top of this category's page on the shop"
                className="h-11"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="new-cat-tone">Color theme</Label>
                <Select value={tone} onValueChange={(v) => setTone(v as CategoryTone)}>
                  <SelectTrigger id="new-cat-tone" className="h-11 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(TONE_LABELS) as CategoryTone[]).map((t) => (
                      <SelectItem key={t} value={t}>
                        {TONE_LABELS[t]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="new-cat-vendor-mode">Restaurant rule</Label>
                <Select
                  value={vendorMode}
                  onValueChange={(v) => setVendorMode(v as CategoryVendorMode)}
                >
                  <SelectTrigger id="new-cat-vendor-mode" className="h-11 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(VENDOR_MODE_LABELS) as CategoryVendorMode[]).map((m) => (
                      <SelectItem key={m} value={m}>
                        {VENDOR_MODE_LABELS[m]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex min-h-14 items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 px-4 py-2.5">
              <Label htmlFor="new-cat-rx" className="cursor-pointer text-sm font-medium">
                Allow prescription items in this category
              </Label>
              <Switch
                id="new-cat-rx"
                checked={allowsPrescription}
                onCheckedChange={setAllowsPrescription}
              />
            </div>

            {createError && (
              <Alert variant="destructive">
                <AlertCircle className="size-4" aria-hidden />
                <AlertDescription>{createError}</AlertDescription>
              </Alert>
            )}

            <div className="flex justify-end">
              <Button type="submit" disabled={pendingCreate} size="lg" className="min-h-11">
                {pendingCreate ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden /> Adding…
                  </>
                ) : (
                  <>
                    <Plus className="size-4" aria-hidden /> Add category
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Existing categories */}
      <div className="space-y-4">
        {categories.map((cat) => (
          <CategoryCard key={cat.id} category={cat} />
        ))}
      </div>
    </div>
  );
}
