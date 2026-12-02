import Link from "next/link";
import { LogOut, Settings, ShieldCheck } from "lucide-react";
import { signOut } from "@/app/(admin)/admin/actions";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { AdminNav } from "./admin-nav";
import { LiveOrdersBadge, LiveOrdersBanner, LiveOrdersProvider } from "./live-orders";

function initialsFromEmail(email: string): string {
  const handle = email.split("@")[0] ?? "EG";
  return handle.slice(0, 2).toUpperCase() || "EG";
}

export function AdminShell({
  email,
  isPharmacist,
  children,
}: {
  email: string;
  isPharmacist: boolean;
  children: React.ReactNode;
}) {
  const initials = initialsFromEmail(email);

  return (
    <LiveOrdersProvider>
      <div className="flex min-h-screen flex-col lg:flex-row">
        <aside className="border-b border-border bg-card lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:border-b-0 lg:border-r">
          {/* Brand + mobile user controls */}
          <div className="flex items-center justify-between gap-3 px-4 py-3 lg:px-5 lg:py-5">
            <div className="flex items-center gap-2.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand font-display text-sm font-semibold text-white shadow-xs">
                EG
              </span>
              <div className="min-w-0">
                <p className="font-display text-sm font-semibold leading-tight text-foreground">
                  EasyGet
                </p>
                <p className="text-xs text-muted-foreground">Operations</p>
              </div>
            </div>

            {/* Compact mobile settings + sign-out */}
            <div className="flex items-center gap-1.5 lg:hidden">
              {isPharmacist && (
                <Badge className="bg-pharmacy-light text-pharmacy">
                  <ShieldCheck className="size-3" aria-hidden /> Rx
                </Badge>
              )}
              <Button asChild variant="outline" size="icon" className="size-11" aria-label="Settings">
                <Link href="/admin/settings">
                  <Settings className="size-4" aria-hidden />
                </Link>
              </Button>
              <form action={signOut}>
                <Button type="submit" variant="outline" size="sm" className="min-h-11 gap-1.5 px-3">
                  <LogOut className="size-4" aria-hidden />
                  <span>Sign out</span>
                </Button>
              </form>
            </div>
          </div>

          <Separator className="hidden lg:block" />

          {/* Navigation */}
          <div className="lg:flex-1 lg:overflow-y-auto">
            <AdminNav orderBadge={<LiveOrdersBadge />} />
          </div>

          {/* Desktop account footer */}
          <div className="hidden border-t border-border p-4 lg:block">
            <div className="flex items-center gap-3">
              <Avatar className="size-9 border border-border">
                <AvatarFallback className="bg-brand-light text-xs font-semibold text-brand-dark">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-foreground">{email}</p>
                <div className="mt-0.5 flex items-center gap-1">
                  <Badge
                    variant="secondary"
                    className={
                      isPharmacist
                        ? "bg-pharmacy-light text-[10px] text-pharmacy"
                        : "text-[10px] text-muted-foreground"
                    }
                  >
                    {isPharmacist ? "Pharmacist" : "Admin"}
                  </Badge>
                </div>
              </div>
            </div>
            <form action={signOut} className="mt-3">
              <Button
                type="submit"
                variant="outline"
                className="min-h-11 w-full justify-start gap-2 text-muted-foreground hover:text-foreground"
              >
                <LogOut className="size-4" aria-hidden />
                Sign out
              </Button>
            </form>
          </div>
        </aside>

        <main className="min-w-0 flex-1 px-4 pb-28 pt-5 sm:px-6 lg:px-8 lg:pb-12 lg:pt-8">
          <div className="mx-auto max-w-5xl">
            <LiveOrdersBanner />
            {children}
          </div>
        </main>
      </div>
    </LiveOrdersProvider>
  );
}
