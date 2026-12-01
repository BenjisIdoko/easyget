"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Check, Loader2, Plus, Store } from "lucide-react";
import {
  createRestaurant,
  renameRestaurant,
  setRestaurantActive,
} from "@/app/(admin)/admin/(panel)/restaurants/actions";

export interface AdminRestaurantView {
  id: string;
  slug: string;
  name: string;
  isActive: boolean;
  productCount: number;
}

function RestaurantRow({ restaurant }: { restaurant: AdminRestaurantView }) {
  const [nameInput, setNameInput] = useState(restaurant.name);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingRename, startRenameTransition] = useTransition();
  const [pendingToggle, startToggleTransition] = useTransition();

  const dirty = nameInput.trim() !== restaurant.name;

  function handleRename(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);
    startRenameTransition(async () => {
      const res = await renameRestaurant(restaurant.id, nameInput);
      if (!res.ok) {
        setError(res.error);
      } else {
        setSaved(true);
        setTimeout(() => setSaved(false), 1800);
      }
    });
  }

  function handleToggleActive() {
    setError(null);
    startToggleTransition(async () => {
      const res = await setRestaurantActive(restaurant.id, !restaurant.isActive);
      if (!res.ok) setError(res.error);
    });
  }

  return (
    <li
      className={`rounded-3xl bg-surface p-4 ring-1 ring-border transition ${
        restaurant.isActive ? "" : "opacity-75"
      }`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <form onSubmit={handleRename} className="flex flex-1 flex-wrap items-center gap-2">
          <span
            className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl ${
              restaurant.isActive ? "bg-food-light text-food-dark" : "bg-background text-muted"
            }`}
          >
            <Store className="h-5 w-5" aria-hidden />
          </span>
          <label className="sr-only" htmlFor={`vendor-name-${restaurant.id}`}>
            Restaurant name
          </label>
          <input
            id={`vendor-name-${restaurant.id}`}
            type="text"
            maxLength={100}
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            className="input min-w-[180px] flex-1 font-medium"
          />
          {(dirty || pendingRename || saved) && (
            <button
              type="submit"
              disabled={pendingRename}
              className="press inline-flex min-h-11 items-center gap-1 rounded-full bg-ink px-4 text-xs font-semibold text-white hover:bg-brand-dark disabled:opacity-60"
            >
              {pendingRename ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
              ) : saved ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden /> Saved
                </>
              ) : (
                "Save name"
              )}
            </button>
          )}
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/admin/products?vendor=${restaurant.id}`}
            className="press inline-flex min-h-11 items-center rounded-full bg-background px-3.5 text-xs font-semibold text-foreground ring-1 ring-border hover:text-brand"
          >
            {restaurant.productCount} {restaurant.productCount === 1 ? "item" : "items"}
          </Link>

          <button
            type="button"
            disabled={pendingToggle}
            onClick={handleToggleActive}
            aria-pressed={restaurant.isActive}
            className={`press min-h-11 rounded-full px-4 text-xs font-semibold transition disabled:opacity-60 ${
              restaurant.isActive
                ? "bg-pharmacy-light text-pharmacy hover:bg-pharmacy/15"
                : "bg-red-50 text-danger hover:bg-red-100"
            }`}
          >
            {pendingToggle ? "Updating…" : restaurant.isActive ? "Active" : "Inactive"}
          </button>
        </div>
      </div>

      {!restaurant.isActive && (
        <p className="mt-2 text-xs text-muted">
          Hidden from the storefront along with all its menu items.
        </p>
      )}

      {error && (
        <p role="alert" className="mt-2 rounded-2xl bg-red-50 px-3 py-2 text-xs font-medium text-danger">
          {error}
        </p>
      )}
    </li>
  );
}

export function RestaurantManager({ restaurants }: { restaurants: AdminRestaurantView[] }) {
  const [newName, setNewName] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);
  const [pendingCreate, startCreateTransition] = useTransition();

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreateError(null);
    startCreateTransition(async () => {
      const res = await createRestaurant(newName);
      if (!res.ok) {
        setCreateError(res.error);
      } else {
        setNewName("");
      }
    });
  }

  return (
    <div className="space-y-5">
      {/* Add restaurant form */}
      <form onSubmit={handleCreate} className="rounded-3xl bg-surface p-4 ring-1 ring-border sm:p-5">
        <label htmlFor="new-restaurant-name" className="font-display text-base font-semibold">
          Add restaurant
        </label>
        <p className="mt-1 text-xs text-muted">
          Restaurants can be deactivated to hide their menus, never deleted.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <input
            id="new-restaurant-name"
            type="text"
            required
            maxLength={100}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="e.g. Mama Put Kitchen"
            className="input min-w-[200px] flex-1"
          />
          <button type="submit" disabled={pendingCreate} className="pill-btn">
            {pendingCreate ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Adding…
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" aria-hidden /> Add restaurant
              </>
            )}
          </button>
        </div>
        {createError && (
          <p role="alert" className="mt-2 text-xs font-medium text-danger">
            {createError}
          </p>
        )}
      </form>

      {/* Restaurant list */}
      {restaurants.length === 0 ? (
        <div className="rounded-3xl bg-surface px-5 py-12 text-center ring-1 ring-border">
          <p className="font-display text-base font-semibold">No restaurants yet</p>
          <p className="mt-1 text-sm text-muted">Add your first partner restaurant above.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {restaurants.map((r) => (
            <RestaurantRow key={r.id} restaurant={r} />
          ))}
        </ul>
      )}
    </div>
  );
}
