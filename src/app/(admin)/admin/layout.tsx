import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "EasyGet Admin",
  robots: { index: false, follow: false },
};

/** Admin pages read the staff session, so they render per request; the fallback shows while they load. */
// The whole admin reads the staff session, so it renders per request instead of from a static shell.
export const instant = false;

function AdminFallback() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-5 py-8">
      <div className="flex items-center justify-between gap-4">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-10 w-28" />
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Skeleton className="h-32 rounded-xl" />
        <Skeleton className="h-32 rounded-xl" />
        <Skeleton className="h-32 rounded-xl" />
        <Skeleton className="h-32 rounded-xl" />
      </div>
      <Skeleton className="h-64 rounded-xl" />
    </div>
  );
}

export default function AdminRootLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="admin-theme min-h-screen bg-background text-foreground antialiased">
      <Suspense fallback={<AdminFallback />}>{children}</Suspense>
    </div>
  );
}
