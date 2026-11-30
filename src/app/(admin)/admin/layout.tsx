import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "EasyGet Admin",
  robots: { index: false, follow: false },
};

/** Admin pages read the staff session, so they render per request; the fallback shows while they load. */
// The whole admin reads the staff session, so it renders per request instead of from a static shell.
export const instant = false;

export default function AdminRootLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="min-h-screen bg-background">
      <Suspense fallback={<p className="p-8 text-sm text-muted">Loading…</p>}>{children}</Suspense>
    </div>
  );
}
