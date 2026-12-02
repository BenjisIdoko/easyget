import { NextResponse } from "next/server";
import { fetchCatalog } from "@/lib/catalog";
import { buildOrder } from "@/lib/order-builder";
import { serviceClient } from "@/lib/supabase/service";

const fail = (message: string, status: number) => NextResponse.json({ error: message }, { status });

/**
 * Pay-on-delivery checkout. Prices come from a fresh read of the catalogue
 * (never the page cache) and the order is split into one group per restaurant.
 * Uses the service role key because customers have no login.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail("Invalid order.", 400);
  }

  const built = buildOrder(body, await fetchCatalog());
  if (!built.ok) return fail(built.error, built.status);
  const { order } = built;

  const db = serviceClient();
  const { data: row, error: orderError } = await db
    .from("orders")
    .insert({
      reference: order.reference,
      full_name: order.customer.fullName,
      phone: order.customer.phone,
      address: order.customer.address,
      notes: order.customer.notes ?? null,
      delivery_fee_naira: order.deliveryFeeNaira,
      total_naira: order.totalNaira,
    })
    .select("id")
    .single();
  if (orderError || !row) {
    console.error("order insert failed", orderError?.message);
    return fail("Could not place your order. Please try again.", 500);
  }

  // Groups, then items. If anything fails, remove the order (cascade) so no half-saved order is left.
  const undo = async () => {
    await db.from("orders").delete().eq("id", row.id);
    return fail("Could not place your order. Please try again.", 500);
  };

  const { data: groupRows, error: groupError } = await db
    .from("order_groups")
    .insert(
      order.groups.map((g) => ({
        order_id: row.id,
        vendor_id: g.vendorId,
        label: g.label,
        subtotal_naira: g.subtotalNaira,
      }))
    )
    .select("id, vendor_id, label");
  if (groupError || !groupRows) {
    console.error("order groups insert failed", groupError?.message);
    return undo();
  }
  const groupKey = (vendorId: string | null, label: string) => `${vendorId ?? "none"}::${label}`;
  const groupIdByKey = new Map(groupRows.map((g) => [groupKey(g.vendor_id, g.label), g.id]));

  const { error: itemError } = await db.from("order_items").insert(
    order.groups.flatMap((g) =>
      g.items.map((i) => ({
        order_id: row.id,
        group_id: groupIdByKey.get(groupKey(g.vendorId, g.label)),
        product_id: i.productId,
        name: i.name,
        quantity: i.quantity,
        unit_price_naira: i.unitPriceNaira,
        requires_prescription: i.requiresPrescription,
      }))
    )
  );
  if (itemError) {
    console.error("order items insert failed", itemError.message);
    return undo();
  }

  return NextResponse.json({ reference: order.reference });
}
