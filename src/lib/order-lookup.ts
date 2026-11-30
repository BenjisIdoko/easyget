import "server-only";
import { serviceClient } from "./supabase/service";
import { isValidReference, toPublicOrder, type PublicOrder } from "./public-order";

/**
 * Read-only status lookup by reference for the customer's confirmation page.
 * One of the two places that use the service role key; returns only what
 * toPublicOrder allows.
 */
export async function getOrderByReference(reference: string): Promise<PublicOrder | null> {
  if (!isValidReference(reference)) return null;
  const { data, error } = await serviceClient()
    .from("orders")
    .select(
      "reference, status, payment_status, delivery_fee_naira, total_naira, order_groups(label, status, order_items(name, quantity, unit_price_naira))"
    )
    .eq("reference", reference)
    .maybeSingle();
  if (error) throw new Error(`Could not load order: ${error.message}`);
  return data ? toPublicOrder(data) : null;
}
