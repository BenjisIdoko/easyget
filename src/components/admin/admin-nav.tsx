"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardList, LayoutDashboard, Package, Store, Tags } from "lucide-react";

const items = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/orders", label: "Orders", icon: ClipboardList },
  { href: "/admin/products", label: "Products", icon: Package },
  { href: "/admin/categories", label: "Categories", icon: Tags },
  { href: "/admin/restaurants", label: "Restaurants", icon: Store },
] as const;

/** Bottom tab bar on phones, sidebar on desktop. */
export function AdminNav({ orderBadge }: { orderBadge?: React.ReactNode }) {
  const pathname = usePathname();
  const isActive = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));

  return (
    <nav
      aria-label="Admin"
      className="fixed inset-x-0 bottom-0 z-40 flex border-t border-border bg-surface/95 backdrop-blur lg:static lg:z-auto lg:w-56 lg:flex-col lg:gap-1 lg:border-0 lg:bg-transparent lg:p-4"
    >
      {items.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={isActive(href) ? "page" : undefined}
          className={`press relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold lg:min-h-11 lg:flex-none lg:flex-row lg:justify-start lg:gap-3 lg:rounded-full lg:px-4 lg:text-sm ${
            isActive(href) ? "text-brand lg:bg-brand-light lg:text-brand-dark" : "text-muted hover:text-brand"
          }`}
        >
          <Icon className="h-5 w-5" aria-hidden />
          {label}
          {href === "/admin/orders" && orderBadge}
        </Link>
      ))}
    </nav>
  );
}
