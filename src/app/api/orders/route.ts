import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { fetchCatalog } from "@/lib/catalog";
import { FLAT_DELIVERY_FEE_NAIRA } from "@/lib/delivery";
import { buildOrder } from "@/lib/order-builder";
import { createSessionClient } from "@/lib/supabase/server";
import { serviceClient } from "@/lib/supabase/service";

const fail = (message: string, status: number) => NextResponse.json({ error: message }, { status });

async function getOptionalUserId(): Promise<string | null> {
  try {
    const cookieStore = await cookies();
    const hasAuthCookie = cookieStore.getAll().some((c) => c.name.startsWith("sb-"));
    if (!hasAuthCookie) return null;
    const sessionClient = await createSessionClient();
    const { data } = await sessionClient.auth.getUser();
    return data.user?.id ?? null;
  } catch {
    return null;
  }
}

/**
 * Pay-on-delivery checkout. Prices and delivery fee come from a fresh read of
 * the catalogue (never the page cache) and the order is split into one group
 * per restaurant. Uses the service role key so guests can place orders without
 * logging in; attaches user_id automatically when a customer is signed in.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail("Invalid order.", 400);
  }

  const [catalog, userId] = await Promise.all([fetchCatalog(), getOptionalUserId()]);
  const deliveryFeeNaira = catalog.storeSettings?.deliveryFeeNaira ?? FLAT_DELIVERY_FEE_NAIRA;
  const built = buildOrder(body, catalog, deliveryFeeNaira);
  if (!built.ok) return fail(built.error, built.status);
  const { order } = built;

  const db = serviceClient();
  const baseInsert = {
    reference: order.reference,
    full_name: order.customer.fullName,
    phone: order.customer.phone,
    address: order.customer.address,
    notes: order.customer.notes ?? null,
    delivery_fee_naira: order.deliveryFeeNaira,
    total_naira: order.totalNaira,
  };

  let { data: row, error: orderError } = userId
    ? await db
        .from("orders")
        .insert({ ...baseInsert, user_id: userId })
        .select("id")
        .single()
    : await db.from("orders").insert(baseInsert).select("id").single();

  // Safe fallback if orders.user_id column hasn't been migrated yet.
  if (orderError && userId && /user_id|column/i.test(orderError.message)) {
    const retry = await db.from("orders").insert(baseInsert).select("id").single();
    row = retry.data;
    orderError = retry.error;
  }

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
