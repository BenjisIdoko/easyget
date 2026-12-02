"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardList, LayoutDashboard, Package, Settings, Store, Tags } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const items = [
  { href: "/admin", label: "Dashboard", shortLabel: "Home", icon: LayoutDashboard },
  { href: "/admin/orders", label: "Orders", shortLabel: "Orders", icon: ClipboardList },
  { href: "/admin/products", label: "Products", shortLabel: "Items", icon: Package },
  { href: "/admin/categories", label: "Categories", shortLabel: "Cats", icon: Tags },
  { href: "/admin/restaurants", label: "Restaurants", shortLabel: "Vendors", icon: Store },
] as const;

const desktopItems = [
  ...items,
  { href: "/admin/settings", label: "Settings", shortLabel: "Settings", icon: Settings },
] as const;

/** Bottom tab bar on phones (compact labels for 375px), shadcn sidebar links on desktop. */
export function AdminNav({ orderBadge }: { orderBadge?: React.ReactNode }) {
  const pathname = usePathname();
  const isActive = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));

  return (
    <>
      {/* Mobile bottom tab bar */}
      <nav
        aria-label="Admin navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border bg-card/95 backdrop-blur-md lg:hidden"
      >
        {items.map(({ href, shortLabel, label, icon: Icon }) => {
          const active = isActive(href);
          return (
            <Link
              key={href}
              href={href}
              aria-label={label}
              aria-current={active ? "page" : undefined}
              className={cn(
                "press relative flex min-h-14 flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium transition-colors",
                active ? "text-brand" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className="size-5 shrink-0" aria-hidden />
              <span className="truncate">{shortLabel}</span>
              {href === "/admin/orders" && orderBadge}
            </Link>
          );
        })}
      </nav>

      {/* Desktop sidebar menu */}
      <nav aria-label="Admin" className="hidden flex-col gap-1 p-3 lg:flex">
        {desktopItems.map(({ href, label, icon: Icon }) => {
          const active = isActive(href);
          return (
            <Button
              key={href}
              asChild
              variant={active ? "secondary" : "ghost"}
              className={cn(
                "min-h-11 w-full justify-start gap-3 px-3.5 text-sm font-medium",
                active
                  ? "bg-accent text-accent-foreground font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Link href={href} aria-current={active ? "page" : undefined}>
                <Icon className="size-4 shrink-0" aria-hidden />
                <span className="flex-1 text-left">{label}</span>
                {href === "/admin/orders" && orderBadge}
              </Link>
            </Button>
          );
        })}
      </nav>
    </>
  );
}
