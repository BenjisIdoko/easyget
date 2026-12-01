import { LogOut } from "lucide-react";
import { signOut } from "@/app/(admin)/admin/actions";
import { AdminNav } from "./admin-nav";
import { LiveOrdersBadge, LiveOrdersBanner, LiveOrdersProvider } from "./live-orders";

export function AdminShell({
  email,
  isPharmacist,
  children,
}: {
  email: string;
  isPharmacist: boolean;
  children: React.ReactNode;
}) {
  return (
    <LiveOrdersProvider>
      <div className="mx-auto flex min-h-screen max-w-6xl flex-col lg:flex-row">
        <aside className="lg:sticky lg:top-0 lg:h-screen lg:shrink-0 lg:border-r lg:border-border">
          <header className="flex items-center justify-between gap-3 px-5 py-3 lg:flex-col lg:items-start lg:gap-4 lg:px-6 lg:py-6">
            <div className="flex items-center gap-2 font-display font-semibold text-brand-dark">
              <span className="grid h-9 w-9 place-items-center rounded-2xl bg-brand text-sm text-white">EG</span>
              Admin
            </div>
            <div className="flex items-center gap-2 text-xs text-muted lg:flex-col lg:items-start">
              <span className="max-w-40 truncate">
                {email}
                {isPharmacist && " · pharmacist"}
              </span>
              <form action={signOut}>
                <button
                  type="submit"
                  className="press inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 font-semibold text-ink ring-1 ring-border hover:text-brand"
                >
                  <LogOut className="h-4 w-4" aria-hidden /> Sign out
                </button>
              </form>
            </div>
          </header>
          <AdminNav orderBadge={<LiveOrdersBadge />} />
        </aside>
        <main className="flex-1 px-5 pb-28 pt-4 lg:pb-10 lg:pt-8">
          <LiveOrdersBanner />
          {children}
        </main>
      </div>
    </LiveOrdersProvider>
  );
}
