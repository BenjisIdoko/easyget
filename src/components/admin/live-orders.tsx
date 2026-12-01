"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BellRing, X } from "lucide-react";
import { createBrowserClient } from "@/lib/supabase/browser";

interface IncomingOrder {
  id: string;
  reference: string;
}

interface LiveOrdersContextValue {
  incoming: IncomingOrder[];
  dismiss: (id: string) => void;
  dismissAll: () => void;
}

const LiveOrdersContext = createContext<LiveOrdersContextValue>({
  incoming: [],
  dismiss: () => {},
  dismissAll: () => {},
});

/**
 * Listens for new rows on `orders` using the signed-in staff browser session
 * (RLS ensures unauthenticated visitors receive nothing). Refreshes the open
 * dashboard or orders list automatically and surfaces a sound-free alert.
 */
export function LiveOrdersProvider({ children }: { children: React.ReactNode }) {
  const [incoming, setIncoming] = useState<IncomingOrder[]>([]);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    let supabase: ReturnType<typeof createBrowserClient>;
    try {
      supabase = createBrowserClient();
    } catch {
      return;
    }

    const channel = supabase
      .channel("admin-live-orders")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "orders" },
        (payload) => {
          const row = payload.new as { id?: unknown; reference?: unknown } | null;
          if (!row || typeof row.id !== "string" || typeof row.reference !== "string") return;
          const nextOrder: IncomingOrder = { id: row.id, reference: row.reference };
          setIncoming((prev) =>
            prev.some((item) => item.id === nextOrder.id) ? prev : [nextOrder, ...prev]
          );
          router.refresh();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [router]);

  const dismiss = useCallback((id: string) => {
    setIncoming((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const dismissAll = useCallback(() => {
    setIncoming([]);
  }, []);

  // Hide any alert for the order currently open in the viewport.
  const visibleIncoming = incoming.filter((item) => pathname !== `/admin/orders/${item.id}`);

  return (
    <LiveOrdersContext.Provider value={{ incoming: visibleIncoming, dismiss, dismissAll }}>
      {children}
    </LiveOrdersContext.Provider>
  );
}

/** Sound-free visual alert banner at the top of the admin panel. */
export function LiveOrdersBanner() {
  const { incoming, dismiss, dismissAll } = useContext(LiveOrdersContext);
  if (incoming.length === 0) return null;

  const latest = incoming[0];
  const extraCount = incoming.length - 1;

  return (
    <div
      role="status"
      aria-live="polite"
      className="mb-4 flex items-center justify-between gap-2 rounded-3xl bg-brand px-4 py-2.5 text-white shadow-sm"
    >
      <Link
        href={`/admin/orders/${latest.id}`}
        onClick={() => dismiss(latest.id)}
        className="press flex min-h-11 flex-1 items-center gap-2.5 text-sm font-semibold"
      >
        <BellRing className="h-4 w-4 shrink-0" aria-hidden />
        <span>
          New order <code className="font-bold">{latest.reference}</code> · tap to open
          {extraCount > 0 ? ` (+${extraCount} more)` : ""}
        </span>
      </Link>
      <button
        type="button"
        onClick={dismissAll}
        aria-label="Dismiss new order alert"
        className="press grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-white/15"
      >
        <X className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}

/** Unread new-order badge for the Orders tab in AdminNav. */
export function LiveOrdersBadge() {
  const { incoming } = useContext(LiveOrdersContext);
  if (incoming.length === 0) return null;

  return (
    <span
      aria-label={`${incoming.length} new ${incoming.length === 1 ? "order" : "orders"}`}
      className="pop-in absolute right-2 top-1.5 grid min-h-5 min-w-5 place-items-center rounded-full bg-brand px-1.5 text-[10px] font-bold text-white lg:static lg:ml-auto"
    >
      {incoming.length > 9 ? "9+" : incoming.length}
    </span>
  );
}
