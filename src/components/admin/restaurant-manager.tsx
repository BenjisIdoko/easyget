"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { AlertCircle, Check, Loader2, Plus, Store } from "lucide-react";
import {
  createRestaurant,
  renameRestaurant,
  setRestaurantActive,
} from "@/app/(admin)/admin/(panel)/restaurants/actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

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
    <li>
      <Card className={cn("py-4 transition", !restaurant.isActive && "opacity-75")}>
        <CardContent className="space-y-2.5 px-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <form onSubmit={handleRename} className="flex flex-1 flex-wrap items-center gap-2.5">
              <span
                className={cn(
                  "grid size-10 shrink-0 place-items-center rounded-lg",
                  restaurant.isActive
                    ? "bg-food-light text-food-dark"
                    : "bg-muted text-muted-foreground"
                )}
              >
                <Store className="size-5" aria-hidden />
              </span>
              <label className="sr-only" htmlFor={`vendor-name-${restaurant.id}`}>
                Restaurant name
              </label>
              <Input
                id={`vendor-name-${restaurant.id}`}
                type="text"
                maxLength={100}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                className="h-11 min-w-[180px] flex-1 font-medium"
              />
              {(dirty || pendingRename || saved) && (
                <Button type="submit" size="sm" disabled={pendingRename} className="min-h-11 px-4">
                  {pendingRename ? (
                    <Loader2 className="size-3.5 animate-spin" aria-hidden />
                  ) : saved ? (
                    <>
                      <Check className="size-3.5" aria-hidden /> Saved
                    </>
                  ) : (
                    "Save name"
                  )}
                </Button>
              )}
            </form>

            <div className="flex flex-wrap items-center gap-2">
              <Button asChild size="sm" variant="outline" className="min-h-11 px-3.5 text-xs font-semibold">
                <Link href={`/admin/products?vendor=${restaurant.id}`}>
                  {restaurant.productCount} {restaurant.productCount === 1 ? "item" : "items"}
                </Link>
              </Button>

              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={pendingToggle}
                onClick={handleToggleActive}
                aria-pressed={restaurant.isActive}
                className={cn(
                  "min-h-11 px-4 text-xs font-semibold",
                  restaurant.isActive
                    ? "border-pharmacy/25 bg-pharmacy-light text-pharmacy hover:bg-pharmacy/15 hover:text-pharmacy"
                    : "border-destructive/25 bg-red-50 text-destructive hover:bg-red-100 hover:text-destructive"
                )}
              >
                {pendingToggle ? "Updating…" : restaurant.isActive ? "Active" : "Inactive"}
              </Button>
            </div>
          </div>

          {!restaurant.isActive && (
            <p className="text-xs text-muted-foreground">
              Hidden from the storefront along with all its menu items.
            </p>
          )}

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
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="font-display text-base">
            <Label htmlFor="new-restaurant-name" className="font-display text-base font-semibold">
              Add restaurant
            </Label>
          </CardTitle>
          <CardDescription>
            Restaurants can be deactivated to hide their menus, never deleted.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <Input
                id="new-restaurant-name"
                type="text"
                required
                maxLength={100}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Mama Put Kitchen"
                className="h-11 min-w-[200px] flex-1"
              />
              <Button type="submit" disabled={pendingCreate} className="min-h-11 px-5">
                {pendingCreate ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden /> Adding…
                  </>
                ) : (
                  <>
                    <Plus className="size-4" aria-hidden /> Add restaurant
                  </>
                )}
              </Button>
            </div>
            {createError && (
              <Alert variant="destructive">
                <AlertCircle className="size-4" aria-hidden />
                <AlertDescription>{createError}</AlertDescription>
              </Alert>
            )}
          </form>
        </CardContent>
      </Card>

      {/* Restaurant list */}
      {restaurants.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="font-display text-base font-semibold">No restaurants yet</p>
            <p className="mt-1 text-sm text-muted-foreground">Add your first partner restaurant above.</p>
          </CardContent>
        </Card>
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
