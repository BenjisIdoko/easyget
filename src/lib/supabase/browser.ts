"use client";

import { createBrowserClient as createClient } from "@supabase/ssr";

/** Browser client for the signed-in admin (used for live order updates). */
export function createBrowserClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) throw new Error("Supabase is not configured.");
  return createClient(url, anonKey);
}
