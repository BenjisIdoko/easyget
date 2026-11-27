import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Service-role client: bypasses row-level security. Server-only, and used in
 * exactly two places: saving a customer's order and the read-only order status
 * lookup by reference. Never use it for admin screens (they use the staff
 * member's session so the database enforces access).
 */
export function serviceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set. Add it to .env.local (and Vercel) to save orders.");
  }
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
