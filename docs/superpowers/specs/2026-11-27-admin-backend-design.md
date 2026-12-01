# EasyGet admin backend (step 1): design

Status: draft for approval. Date: 2026-11-27.

## Intent and why

EasyGet sells food from partner restaurants and pharmacy products, delivered
to the customer, paid on delivery. Today the storefront works and the
catalogue lives in Supabase, but nobody can run the business from it: orders
are not saved, and every price, photo or menu change needs a developer.

The owner (and later a pharmacist) must run everything from a back office,
the way a store owner runs WooCommerce or Shopify: see orders arrive, work
them through to delivery, and manage products, photos, prices and
restaurants. Chowdeck, Jumia Food and Uber Eats are the reference points for
how food orders and restaurants behave.

Who uses it:
- **Admin staff (1 to 2 people):** the owner, and a pharmacist for
  prescription items. They operate everything. Often on a phone.
- **Restaurants:** supply menus only. They do **not** log in (for now).
- **Customers:** order on the storefront. No accounts.

## Goals

1. Every checkout is saved as an order, split into one group per restaurant
   (pharmacy items form their own group), with the customer's details.
2. Staff see new orders appear without reloading, and move each order and
   each restaurant group through its statuses.
3. Staff manage products (name, price, details, category, restaurant, photo,
   in or out of stock, hidden), and restaurants, without a developer.
4. Staff can only get in with a login that is on the admin list. Customers
   can never read other people's orders.
5. Edits show on the storefront within seconds.
6. Reduce human effort: no copying orders out of messages, no re-typing
   menus, no manual cache refresh.

## Non-goals (not in step 1)

Customer accounts or order history. Restaurant logins. Any WhatsApp or chat
(paused). Online payments for products. Coupons. Delivery zones or
automatic delivery fees (staff type the fee per order). Reports and
analytics beyond a simple dashboard summary. Stock quantities (only
in or out of stock). Bulk menu import (the next increment, see below).

## Anti-goals (failure even if it technically works)

- A customer or anonymous visitor being able to read or change orders or
  admin data.
- The admin being unusable on a phone.
- A price edit that does not show on the storefront, or an order priced from
  a stale cache.
- Staff able to confirm a prescription item order without a pharmacist's
  check being recorded (who and when).

## Constraints

- Inside the existing Next.js 16 app at `/admin`, no separate project.
- Supabase project `zyiqyreiusnwtzdpyfyq` (already holds vendors, products,
  orders, order_groups, order_items, admin_users, row-level-security policies
  and the `product-images` bucket).
- The service role key is server-only and currently **not set**; saving
  customer orders needs it.
- Next.js 16 with `cacheComponents`: the storefront catalogue is cached
  under the tag `catalog`; admin edits must invalidate it.
- Tailwind v4, existing design tokens (violet, teal, amber; black pill
  buttons). 44px minimum tap targets.
- Cost: stay on free tiers.

## Approaches considered

1. **Admin inside the existing app, logged in with Supabase Auth, using the
   database's own security rules (chosen).** Staff sign in; the server reads
   and writes with their session, so the database refuses anything a
   non-admin attempts. Least code, safest default, one deployment.
2. **Admin inside the app, but all admin actions use the service role key.**
   Simpler to write, but one bug or missed check exposes everything.
   Rejected.
3. **Adopt an off-the-shelf admin (Medusa, a WordPress shop, Retool).**
   Faster first screen, but it would not understand split-by-restaurant
   orders or pharmacy review without custom work, and it means a second
   system. Rejected for now.

Chosen: approach 1. The service role key is used in exactly one place: the
server route that saves a customer's order (customers have no login).

## What gets built

**Order saving.** `/api/orders` keeps recalculating prices from the
database, then inserts the order, its restaurant groups and its items (name
and price copied onto each item so later price edits do not change old
orders). The reference becomes a longer random code. The customer's
confirmation page shows "Order received" with the reference and, once staff
act, the current status; the "Send order on WhatsApp" button goes away
(orders no longer depend on the customer sending anything).

**Login.** `/admin/login`, email and password (staff accounts created in the
Supabase dashboard; their user ids added to `admin_users`). Anyone logged in
but not on the list sees "no access". Sessions via cookies.

**Orders.**
- List: newest first, filter by status and by "has prescription items",
  search by reference, name or phone.
- Detail: customer details, one card per restaurant group with its items and
  subtotal and its own status (pending, confirmed, ready, picked up,
  cancelled), prescription items with a "pharmacist checked" tick, delivery
  fee field, payment status (unpaid, paid: set when cash is collected),
  staff notes, overall status (new, confirmed, out for delivery, delivered,
  cancelled).
- A "copy restaurant order" button per group (plain text the owner can pass
  on to the restaurant by their own means).
- Live: a new order appears at the top with a sound-free visual alert while
  the admin is open (Supabase Realtime).

**Products.** List with search and filters (restaurant, category, hidden,
out of stock). Create and edit: name, price, compare-at price, description,
unit, category, subcategory, restaurant (required for food, none for
pharmacy), prescription flag, tags, photo upload to `product-images`, in
stock toggle, hidden toggle. Quick toggles and inline price edit on the
list. No hard delete: hide instead.

**Restaurants.** List, create, edit name, activate or deactivate. A
deactivated restaurant disappears from the storefront with its items.

**Dashboard.** Counts: new orders, orders to deliver today, unpaid
delivered orders, items out of stock; today's order total.

**Storefront changes this needs.** A new `is_hidden` flag on products, and
the public read rule changes from "in stock only" to "not hidden", so
sold-out items show an "Out of stock" label instead of vanishing. Admin
saves call `updateTag("catalog")` so the shop reflects edits immediately.
The storefront and admin get separate layouts (route groups), so the admin
does not carry the shop's navbar or cart.

## Decided in conversation (theirs)

- Admin lives inside the existing app.
- Food shows its restaurant ("from Vendor X"); pharmacy shows none and
  sourcing stays private to the owner.
- One customer order is split per restaurant.
- 1 to 2 staff operate everything; restaurants do not log in yet.
- Pay on delivery for products; Paystack stays only for the grocery
  concierge deposit.
- Automate wherever possible; no WhatsApp or chat for now.
- The pharmacist has their own login and is the only one who can tick
  "prescription checked" (answered 2026-11-27). Each check records who and
  when. This needs a `is_pharmacist` flag on `admin_users`.
- No prescription upload at checkout. The pharmacist phones the customer,
  checks, then ticks it in the admin (answered 2026-11-27).
- Staff phone customers to confirm the delivery fee and time while chat is
  paused (answered 2026-11-27). The order page shows status and the final
  total once the fee is set.

## My calls (marked as mine)

- Email and password login, not magic links (Supabase's built-in email
  sending is rate limited).
- One admin role; the pharmacist is just another admin for now.
- Order status is set by staff by hand, with one guard: an order with
  unchecked prescription items cannot move past "new".
- Cancelling an order cancels all its groups.
- Hide, not delete, for products and restaurants.
- Staff type the delivery fee per order.
- No stock counts, only in or out of stock.
- Orders and groups are never deleted, only cancelled.
- Basic abuse protection on order saving (field limits, a hidden honeypot
  field); real rate limiting later.

## More calls from the builder check (mine, unless marked open)

- **Customer reads their own order status.** The service role key is used in
  two server-only places, not one: saving an order, and a narrow read-only
  lookup by reference for the confirmation page. The lookup returns only the
  reference, status, payment status, items, delivery fee and total, never
  name, phone or address. References are 12 or more random characters from
  a cryptographic source. Row-level security still blocks anonymous reads of
  the tables themselves.
- **Status model.** Staff set the order status and each group's status by
  hand. Cancelling one group while the order continues is allowed; the
  order total becomes the sum of the groups that are not cancelled.
  Statuses normally move forward, but staff can step back to fix a mistake.
  The pharmacy group uses the same group statuses. Prescription guard: a
  pharmacy group with unchecked prescription items cannot move past
  "pending", and the order cannot move past "new" until every such item is
  checked.
- **Pharmacist check is recorded, not just ticked.** Each prescription item
  stores who checked it and when, and only accounts flagged as pharmacist can
  tick it (decided above).
- **Concierge and catering are out of step 1.** They keep working as they do
  today and are not saved as orders or shown in the admin. Step 1 does not
  touch them.
- **Delivery fee.** Checkout keeps saying the fee is confirmed by the team.
  The confirmation page shows the fee and the final total once staff set
  them. The customer can return to the page with their reference.
- **Dashboard wording.** "Orders to deliver today" becomes "Open orders"
  (placed and not yet delivered or cancelled). "Today" means the Africa/Lagos
  day.

## Left to the builder

Screen layouts and exact copy, table versus card layout per breakpoint,
validation messages, file size and type limits for photos, folder layout of
the code, test approach, and the database migration details.

## Next increments (not step 1)

1. Menu import: paste or upload a restaurant's menu in the JSON format we
   already use, preview, then create or update products in one go.
2. Delivery zones and fees, coupons, simple reports, customer accounts and
   order tracking.
3. Notifications to staff when no one has the admin open (email first;
   WhatsApp later).
4. Chat with customers (paused).
5. Restaurant logins.
