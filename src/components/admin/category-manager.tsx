"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Check, ChevronDown, ChevronUp, Loader2, Plus, Settings2 } from "lucide-react";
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
    <li className={`rounded-2xl bg-background px-3 py-2.5 ${sub.isActive ? "" : "opacity-70"}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <form onSubmit={handleRename} className="flex min-w-[180px] flex-1 items-center gap-2">
          <label className="sr-only" htmlFor={`sub-${sub.id}`}>
            Subcategory name
          </label>
          <input
            id={`sub-${sub.id}`}
            type="text"
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="min-h-11 flex-1 rounded-xl border border-border bg-surface px-3 text-sm font-medium outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
          />
          {(dirty || pendingRename || saved) && (
            <button
              type="submit"
              disabled={pendingRename}
              className="press inline-flex min-h-11 items-center gap-1 rounded-full bg-ink px-3.5 text-xs font-semibold text-white hover:bg-brand-dark disabled:opacity-60"
            >
              {pendingRename ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
              ) : saved ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden /> Saved
                </>
              ) : (
                "Save"
              )}
            </button>
          )}
        </form>

        <div className="flex items-center gap-2">
          <span className="text-xs text-muted tabular-nums">
            {sub.productCount} {sub.productCount === 1 ? "item" : "items"}
          </span>
          <button
            type="button"
            disabled={pendingToggle}
            onClick={handleToggle}
            aria-pressed={sub.isActive}
            className={`press min-h-11 rounded-full px-3 text-xs font-semibold transition disabled:opacity-60 ${
              sub.isActive
                ? "bg-pharmacy-light text-pharmacy hover:bg-pharmacy/15"
                : "bg-red-50 text-danger hover:bg-red-100"
            }`}
          >
            {sub.isActive ? "Active" : "Hidden"}
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-2 text-xs font-medium text-danger">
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
    <section
      className={`rounded-3xl bg-surface p-5 ring-1 ring-border transition ${
        category.isActive ? "" : "opacity-75"
      }`}
    >
      {/* Category header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span
            className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-2xl ${CATEGORY_TONE_BADGE[category.tone]}`}
            aria-hidden
          >
            {category.emoji}
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-lg font-semibold">{category.name}</h2>
              <code className="rounded-full bg-background px-2 py-0.5 text-[11px] text-muted ring-1 ring-border">
                {category.slug}
              </code>
            </div>
            <p className="mt-0.5 text-xs text-muted">
              {VENDOR_MODE_LABELS[category.vendorMode]}
              {category.allowsPrescription ? " · Prescription items allowed" : ""}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/admin/products?category=${category.slug}`}
            className="press inline-flex min-h-11 items-center rounded-full bg-background px-3.5 text-xs font-semibold text-foreground ring-1 ring-border hover:text-brand"
          >
            {category.productCount} {category.productCount === 1 ? "product" : "products"}
          </Link>

          <button
            type="button"
            onClick={() => setShowSettings((v) => !v)}
            aria-expanded={showSettings}
            className="press inline-flex min-h-11 items-center gap-1.5 rounded-full bg-background px-3.5 text-xs font-semibold text-ink ring-1 ring-border hover:text-brand"
          >
            <Settings2 className="h-3.5 w-3.5" aria-hidden />
            Settings
            {showSettings ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden />
            )}
          </button>

          <button
            type="button"
            disabled={pendingToggle}
            onClick={handleToggleActive}
            aria-pressed={category.isActive}
            className={`press min-h-11 rounded-full px-4 text-xs font-semibold transition disabled:opacity-60 ${
              category.isActive
                ? "bg-pharmacy-light text-pharmacy hover:bg-pharmacy/15"
                : "bg-red-50 text-danger hover:bg-red-100"
            }`}
          >
            {pendingToggle ? "Updating…" : category.isActive ? "Active" : "Hidden"}
          </button>
        </div>
      </div>

      {!category.isActive && (
        <p className="mt-2 text-xs text-muted">
          Hidden from the storefront along with its products.
        </p>
      )}

      {/* Collapsible category settings form */}
      {showSettings && (
        <form
          onSubmit={handleSaveCategory}
          className="mt-4 space-y-3 rounded-2xl bg-background p-4 ring-1 ring-border"
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block text-xs font-semibold sm:col-span-2">
              Category name
              <input
                type="text"
                required
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="input mt-1"
              />
            </label>
            <label className="block text-xs font-semibold">
              Emoji
              <input
                type="text"
                maxLength={16}
                value={emoji}
                onChange={(e) => setEmoji(e.target.value)}
                className="input mt-1"
              />
            </label>
          </div>

          <label className="block text-xs font-semibold">
            Short description (shown on category page)
            <input
              type="text"
              maxLength={300}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What shoppers can find in this category…"
              className="input mt-1"
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-semibold">
              Color theme
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value as CategoryTone)}
                className="input mt-1"
              >
                {(Object.keys(TONE_LABELS) as CategoryTone[]).map((t) => (
                  <option key={t} value={t}>
                    {TONE_LABELS[t]}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-semibold">
              Restaurant rule
              <select
                value={vendorMode}
                onChange={(e) => setVendorMode(e.target.value as CategoryVendorMode)}
                className="input mt-1"
              >
                {(Object.keys(VENDOR_MODE_LABELS) as CategoryVendorMode[]).map((m) => (
                  <option key={m} value={m}>
                    {VENDOR_MODE_LABELS[m]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl bg-surface px-3.5 py-2">
            <span className="text-xs font-semibold">Allow prescription items in this category</span>
            <input
              type="checkbox"
              checked={allowsPrescription}
              onChange={(e) => setAllowsPrescription(e.target.checked)}
              className="h-5 w-5 accent-pharmacy"
            />
          </label>

          <div className="flex items-center justify-end gap-2">
            <button type="submit" disabled={pendingUpdate} className="pill-btn">
              {pendingUpdate ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Saving…
                </>
              ) : catSaved ? (
                <>
                  <Check className="h-4 w-4" aria-hidden /> Saved
                </>
              ) : (
                "Save settings"
              )}
            </button>
          </div>
        </form>
      )}

      {catError && (
        <p role="alert" className="mt-3 rounded-2xl bg-red-50 px-3.5 py-2.5 text-xs font-medium text-danger">
          {catError}
        </p>
      )}

      {/* Subcategories */}
      <div className="mt-5 border-t border-border pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">
            Subcategories ({category.subcategories.length})
          </h3>
        </div>

        <form onSubmit={handleAddSubcategory} className="mt-2.5 flex flex-wrap gap-2">
          <label className="sr-only" htmlFor={`new-sub-${category.slug}`}>
            Add subcategory to {category.name}
          </label>
          <input
            id={`new-sub-${category.slug}`}
            type="text"
            required
            maxLength={80}
            value={newSubName}
            onChange={(e) => setNewSubName(e.target.value)}
            placeholder={`Add subcategory to ${category.name}…`}
            className="input min-w-[200px] flex-1"
          />
          <button type="submit" disabled={pendingSub} className="pill-btn">
            {pendingSub ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Adding…
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" aria-hidden /> Add subcategory
              </>
            )}
          </button>
        </form>

        {subError && (
          <p role="alert" className="mt-2 text-xs font-medium text-danger">
            {subError}
          </p>
        )}

        {category.subcategories.length === 0 ? (
          <p className="mt-3 rounded-2xl bg-background px-4 py-4 text-center text-xs text-muted">
            No subcategories yet. Add one above so products can be grouped under it.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {category.subcategories.map((sub) => (
              <SubcategoryRow key={sub.id} sub={sub} />
            ))}
          </ul>
        )}
      </div>
    </section>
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
      <form onSubmit={handleCreate} className="space-y-4 rounded-3xl bg-surface p-5 ring-1 ring-border">
        <div>
          <h2 className="font-display text-base font-semibold">Add category</h2>
          <p className="mt-0.5 text-xs text-muted">
            New categories appear on the storefront home filters and get their own page automatically.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block text-sm font-medium sm:col-span-2">
            Category name
            <input
              type="text"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Drinks, Groceries, Personal Care"
              className="input mt-1.5"
            />
          </label>

          <label className="block text-sm font-medium">
            Emoji
            <input
              type="text"
              maxLength={16}
              value={emoji}
              onChange={(e) => setEmoji(e.target.value)}
              className="input mt-1.5"
            />
          </label>
        </div>

        <label className="block text-sm font-medium">
          Short description (optional)
          <input
            type="text"
            maxLength={300}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Shown at the top of this category's page on the shop"
            className="input mt-1.5"
          />
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-medium">
            Color theme
            <select
              value={tone}
              onChange={(e) => setTone(e.target.value as CategoryTone)}
              className="input mt-1.5"
            >
              {(Object.keys(TONE_LABELS) as CategoryTone[]).map((t) => (
                <option key={t} value={t}>
                  {TONE_LABELS[t]}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-sm font-medium">
            Restaurant rule
            <select
              value={vendorMode}
              onChange={(e) => setVendorMode(e.target.value as CategoryVendorMode)}
              className="input mt-1.5"
            >
              {(Object.keys(VENDOR_MODE_LABELS) as CategoryVendorMode[]).map((m) => (
                <option key={m} value={m}>
                  {VENDOR_MODE_LABELS[m]}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-2xl bg-background px-4 py-2.5">
          <span className="text-sm font-medium">Allow prescription items in this category</span>
          <input
            type="checkbox"
            checked={allowsPrescription}
            onChange={(e) => setAllowsPrescription(e.target.checked)}
            className="h-5 w-5 accent-pharmacy"
          />
        </label>

        {createError && (
          <p role="alert" className="rounded-2xl bg-red-50 px-3.5 py-2.5 text-xs font-medium text-danger">
            {createError}
          </p>
        )}

        <div className="flex justify-end">
          <button type="submit" disabled={pendingCreate} className="pill-btn">
            {pendingCreate ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Adding…
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" aria-hidden /> Add category
              </>
            )}
          </button>
        </div>
      </form>

      {/* Existing categories */}
      <div className="space-y-4">
        {categories.map((cat) => (
          <CategoryCard key={cat.id} category={cat} />
        ))}
      </div>
    </div>
  );
}
