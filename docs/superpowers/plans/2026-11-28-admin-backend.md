# Admin Backend (Step 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Save every checkout as an order split per restaurant, and give staff a phone-friendly `/admin` to run orders, products and restaurants.

**Architecture:** Admin lives in the existing Next.js app under a separate route group. Staff sign in with Supabase Auth (email and password); admin pages read and write with the staff member's session so Postgres row-level security enforces access. The service role key is used in exactly two server-only places: saving a customer order, and a read-only status lookup by reference. Business rules (status moves, order building) are pure functions with unit tests; database triggers enforce the prescription rules a second time.

**Tech Stack:** Next.js 16 (`cacheComponents`, Server Actions, `proxy.ts`), React 19, TypeScript, Tailwind v4, Supabase (Postgres, Auth, Realtime, Storage) via `@supabase/supabase-js` and `@supabase/ssr`, Vitest for unit tests.

**Spec:** `docs/superpowers/specs/2026-11-27-admin-backend-design.md`

## Global Constraints

- Admin lives inside the existing app at `/admin`; no separate project.
- Supabase project `zyiqyreiusnwtzdpyfyq` (tables `vendors`, `products`, `orders`, `order_groups`, `order_items`, `admin_users`, bucket `product-images` exist).
- `SUPABASE_SERVICE_ROLE_KEY` is server-only, never `NEXT_PUBLIC_`, never imported by a client component. Currently unset: Task 6 needs the owner to add it to `.env.local` (and Vercel).
- Next.js 16 breaks older conventions: read the matching guide in `node_modules/next/dist/docs/` before using `proxy.ts`, `updateTag`, route groups or `use cache`.
- Storefront catalogue is cached under tag `catalog`; every admin edit that changes products or restaurants calls `updateTag("catalog")`.
- Tailwind v4 with the existing tokens (violet brand, teal pharmacy, amber food, black `ink` pill buttons, class helpers `pill-btn`, `press`, `input`). 44px minimum tap targets. The admin must be usable at 375px wide.
- Order statuses: `new, confirmed, out_for_delivery, delivered, cancelled`. Group statuses: `pending, confirmed, ready, picked_up, cancelled`. Payment: `unpaid, paid`.
- One admin role; the pharmacist is an admin with `admin_users.is_pharmacist = true` and is the only one who can tick "prescription checked".
- Hide, never delete, products and restaurants. Orders are never deleted, only cancelled.
- Prices on orders always come from the database at order time and are copied onto the order items.
- "Today" means the Africa/Lagos day.
- Stay on free tiers. No WhatsApp, chat, coupons, delivery zones, customer accounts or restaurant logins in this plan.

## Review Focus

1. Product or restaurant hidden or deactivated after it was added to a cart: checkout must refuse with a clear message and save nothing. (Task 2)
2. Hostile or sloppy text in name, phone, address, notes (very long, HTML, emoji): saved safely, shown escaped, over-long values rejected. (Task 2, Task 9)
3. A non-admin who is logged in opens `/admin` or calls an admin action: refused by the page and by the database. (Task 7, Task 3)
4. Every group of an order cancelled: total is the delivery fee only, and the order cannot move to out for delivery or delivered. (Task 1)
5. Two staff edit the same order within seconds: the second save must not silently overwrite a different field. Save only the fields the form changed. (Task 9)

---

## File Structure

- `supabase/migrations/20261128000000_admin_support.sql`: `is_hidden`, pharmacist flag, check audit trigger, prescription guard trigger, staff notes, realtime.
- `src/lib/order-status.ts` (+ `.test.ts`): pure status rules and totals.
- `src/lib/order-builder.ts` (+ `.test.ts`): validates input, builds the order from the catalogue, makes references.
- `src/lib/supabase/{server,service,browser}.ts`, `src/proxy.ts`: the three clients and session refresh.
- `src/lib/order-lookup.ts`: server-only status lookup by reference.
- `src/app/(shop)/…`: the storefront, moved unchanged, with the current layout's providers and chrome.
- `src/app/layout.tsx`: shrinks to html, body and fonts.
- `src/app/(admin)/admin/…`: login, no-access, layout (gate and shell), dashboard, `orders`, `products`, `restaurants`, each with `actions.ts`.
- `src/components/admin/…`: nav shell, status pills, live order alert, product form, image uploader.

---

### Task 1: Order status rules (pure)

**Files:**
- Create: `vitest.config.ts` (alias `@` to `src`), `src/lib/order-status.ts`, `src/lib/order-status.test.ts`
- Modify: `package.json` (dev dependency `vitest`, script `"test": "vitest run"`)

**Interfaces:**
- Produces: `type OrderStatus`, `type GroupStatus`; `orderTotal(groups: {subtotalNaira:number; status:GroupStatus}[], deliveryFeeNaira:number): number`; `canMoveOrder(i:{to:OrderStatus; uncheckedPrescriptionItems:number; activeGroups:number}): {ok:true}|{ok:false; reason:string}`; `canMoveGroup(i:{to:GroupStatus; uncheckedPrescriptionItems:number}): {ok:true}|{ok:false; reason:string}`.

- [ ] **Step 1: Write failing tests** in `order-status.test.ts`: `orderTotal` ignores cancelled groups and adds the fee; all groups cancelled gives the fee only; `canMoveOrder` with `uncheckedPrescriptionItems: 1` refuses every `to` except `new` and `cancelled`; with `activeGroups: 0` refuses `out_for_delivery` and `delivered` but allows `cancelled`; backwards moves (`delivered` to `confirmed`) are allowed; `canMoveGroup` with unchecked items refuses everything except `pending` and `cancelled`.
- [ ] **Step 2:** Run `npm test`; expected FAIL (module missing).
- [ ] **Step 3:** Implement the three functions as specified; reasons are short sentences staff can read.
- [ ] **Step 4:** Run `npm test`; expected all PASS.
- [ ] **Step 5:** Commit `feat: pure order status rules with tests`.

### Task 2: Order builder and references (pure)

**Files:**
- Create: `src/lib/order-builder.ts`, `src/lib/order-builder.test.ts`

**Interfaces:**
- Consumes: `Catalog` from `src/lib/catalog.ts` (products with `vendorId`, `inStock`; vendors).
- Produces: `generateReference(bytes?: (n:number)=>Uint8Array): string` returning `EG-` plus 12 characters from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`; `buildOrder(input: unknown, catalog: Catalog): {ok:true; order:BuiltOrder} | {ok:false; error:string; status:400|422}`; `BuiltOrder = {reference; customer:{fullName;phone;address;notes?}; totalNaira; groups:{vendorId:string|null; label:string; subtotalNaira; items:{productId;name;quantity;unitPriceNaira;requiresPrescription}[]}[]}`.

- [ ] **Step 1: Write failing tests:** two vendors plus a pharmacy item produce three groups with correct subtotals and total; unknown product id, product not `inStock`, or a food product whose vendor is not in `catalog.vendors` returns 422 with "no longer available"; quantity 0, 100 or 1.5 returns 400; empty lines returns 400; name over 100, address over 300, notes over 500 characters, or phone with fewer than 7 digits returns 400; non-empty honeypot field `website` returns 400; two calls to `generateReference` differ, match `/^EG-[A-HJ-NP-Z2-9]{12}$/`; HTML in the name (`<b>x</b>`) is kept as plain text, unchanged.
- [ ] **Step 2:** Run `npm test`; expected FAIL.
- [ ] **Step 3:** Implement. Use `crypto.getRandomValues` by default. Trim strings; keep text as is (escaping is the renderer's job).
- [ ] **Step 4:** Run `npm test`; expected PASS.
- [ ] **Step 5:** Commit `feat: order builder with validation and secure references`.

### Task 3: Database migration for admin support

**Files:**
- Create: `supabase/migrations/20261128000000_admin_support.sql`

**Interfaces:**
- Produces columns: `products.is_hidden boolean not null default false`, `admin_users.is_pharmacist boolean not null default false`, `order_items.checked_by uuid`, `order_items.checked_at timestamptz`, `orders.staff_notes text`.

- [ ] **Step 1:** Write the migration: add the columns; replace policy "Public can read in-stock products" with "Public can read visible products" using `not is_hidden`; extend the vendors policy so products of inactive vendors are not exposed (storefront filters by active vendor in `fetchCatalog`); add `private.is_pharmacist()` (security definer, `search_path = ''`, executable by `authenticated` only); trigger on `order_items` before update: if `prescription_checked` changes, require `private.is_pharmacist()` (else raise exception) and set `checked_by = auth.uid()`, `checked_at = now()` (cleared when unticked); trigger on `orders` before update: if `status` moves away from `new` to anything but `cancelled` while the order has items with `requires_prescription and not prescription_checked`, raise exception; same guard on `order_groups` for moves away from `pending`; `alter publication supabase_realtime add table orders, order_groups`.
- [ ] **Step 2:** Apply with the Supabase MCP `apply_migration` (name `admin_support`).
- [ ] **Step 3: Verify with SQL (MCP `execute_sql`):** as a transaction with `set local role authenticated` and `request.jwt.claims` for a non-admin user, an update of `order_items.prescription_checked` fails; with an admin who is not a pharmacist it fails; with a pharmacist it succeeds and sets `checked_by`; moving an order with an unchecked prescription item to `confirmed` fails. Roll back each test. Run `get_advisors` (security): expect no new warnings.
- [ ] **Step 4:** Update the storefront: `fetchCatalog` selects `not is_hidden` products (policy does it) and includes sold-out items; vendors fetched only where `is_active`; products whose vendor is missing are dropped. Verify the Food Market still shows 285 items and sold-out items show "Out of stock".
- [ ] **Step 5:** Commit `feat: admin support migration and sold-out visibility`.

### Task 4: Supabase clients and session refresh

**Files:**
- Create: `src/lib/supabase/server.ts`, `src/lib/supabase/service.ts`, `src/lib/supabase/browser.ts`, `src/proxy.ts`
- Modify: `package.json` (`@supabase/ssr`)

**Interfaces:**
- Produces: `createSessionClient(): Promise<SupabaseClient>` (cookie session, for server components and actions); `serviceClient(): SupabaseClient` (service role, begins with `import "server-only"`, throws a clear error if the key is unset); `createBrowserClient()` for Realtime in client components.

- [ ] **Step 1:** Read `node_modules/next/dist/docs/` guides for `proxy` and cookies before writing.
- [ ] **Step 2:** Implement the three clients and `proxy.ts` that refreshes the Supabase session cookie for `/admin/:path*` only.
- [ ] **Step 3:** Verify: `npx tsc --noEmit` passes; importing `service.ts` from a client component fails the build (try once, then remove).
- [ ] **Step 4:** Commit `feat: supabase session, service and browser clients`.

### Task 5: Route groups, shop and admin layouts

**Files:**
- Move: every storefront route (`page.tsx`, `cart`, `checkout`, `catering`, `food-market`, `grocery-concierge`, `pharmacy`, `product`) into `src/app/(shop)/`; keep `src/app/api` where it is.
- Create: `src/app/(shop)/layout.tsx` (catalog provider, cart, toast, navbar, footer, bottom nav, as the root layout has today)
- Modify: `src/app/layout.tsx` to html, body and fonts only.

- [ ] **Step 1:** Move with `git mv`; fix nothing else.
- [ ] **Step 2: Verify:** `npx tsc --noEmit` and `npx eslint src` pass; in the browser the home, food market, a product page, cart and checkout look and behave as before; `/admin` is a 404 for now.
- [ ] **Step 3:** Commit `refactor: separate shop and admin route groups`.

### Task 6: Save orders; confirmation by lookup

**Files:**
- Modify: `src/app/api/orders/route.ts`, `src/components/order-confirmation.tsx`, `src/app/(shop)/checkout/success/page.tsx`, `src/lib/orders.ts`
- Create: `src/lib/order-lookup.ts`

**Interfaces:**
- Consumes: `buildOrder`, `serviceClient`, `fetchCatalog`.
- Produces: `getOrderByReference(reference: string): Promise<PublicOrder | null>` where `PublicOrder = {reference; status; paymentStatus; deliveryFeeNaira; totalNaira; groups:{label; status; items:{name; quantity; unitPriceNaira}[]}[]}` (no name, phone or address).

- [ ] **Step 1:** Owner adds `SUPABASE_SERVICE_ROLE_KEY` to `.env.local` (and later Vercel). Do not proceed without it.
- [ ] **Step 2:** `POST /api/orders`: read the body, `buildOrder(body, await fetchCatalog())`, insert into `orders`, `order_groups`, `order_items` with the service client (one RPC or ordered inserts; if any insert fails, delete the order and return 500 "Could not place your order"), return `{reference}`.
- [ ] **Step 3:** Confirmation page: server-side `getOrderByReference`; show "Order received", reference, items by restaurant, and status; show fee and final total once `deliveryFeeNaira > 0`, otherwise "Delivery fee confirmed by our team". Remove the "Send order on WhatsApp" button and its code in `order-confirmation.tsx`; keep `LAST_ORDER_KEY` only if still needed, else delete. Clear the cart on success.
- [ ] **Step 4: Verify in the browser:** place an order with two restaurants plus pharmacy; the three groups exist in the database (`execute_sql`); the confirmation page shows them; an unknown reference shows a not-found message; calling the API with a hidden product returns 422 and saves nothing.
- [ ] **Step 5:** Commit `feat: save orders and confirm by reference`.

### Task 7: Admin login, gate and shell

**Files:**
- Create: `src/app/(admin)/admin/login/page.tsx`, `src/app/(admin)/admin/no-access/page.tsx`, `src/app/(admin)/admin/layout.tsx`, `src/app/(admin)/admin/actions.ts` (sign in, sign out), `src/components/admin/admin-shell.tsx`
- Create: `src/lib/admin-session.ts`: `getAdmin(): Promise<{userId:string; email:string; isPharmacist:boolean} | null>` reading `admin_users` with the session client.

- [ ] **Step 1:** Login form (email, password, visible labels, error copy that says what to do) posts to a server action using `signInWithPassword`.
- [ ] **Step 2:** Layout calls `getAdmin()`: no session redirects to `/admin/login`; session but not in `admin_users` redirects to `/admin/no-access`. The shell has a bottom tab bar on phones and a sidebar on desktop (Dashboard, Orders, Products, Restaurants, Sign out).
- [ ] **Step 3:** Owner creates their staff user in the Supabase dashboard (Authentication, Users); then insert their `admin_users` row with SQL (and a second row with `is_pharmacist = true` for the pharmacist when that account exists).
- [ ] **Step 4: Verify:** wrong password shows an error; a user not in `admin_users` lands on no-access; an admin reaches the shell; signing out returns to login; the admin routes are not reachable without a session (try in a private window).
- [ ] **Step 5:** Commit `feat: admin login, gate and shell`.

### Task 8: Dashboard

**Files:**
- Create: `src/app/(admin)/admin/page.tsx`

- [ ] **Step 1:** Four counts with the session client: new orders, open orders (not delivered or cancelled), delivered-but-unpaid orders, sold-out items; plus today's order total for the Lagos day (sum of non-cancelled orders created today). Each count links to the matching filtered list.
- [ ] **Step 2: Verify:** counts match the database for the orders created in Task 6; empty state reads sensibly with no orders.
- [ ] **Step 3:** Commit `feat: admin dashboard summary`.

### Task 9: Orders list and detail

**Files:**
- Create: `src/app/(admin)/admin/orders/page.tsx`, `src/app/(admin)/admin/orders/[id]/page.tsx`, `src/app/(admin)/admin/orders/actions.ts`, `src/components/admin/status-pill.tsx`, `src/components/admin/order-group-card.tsx`

**Interfaces:**
- Consumes: `canMoveOrder`, `canMoveGroup`, `orderTotal`, `getAdmin`, `createSessionClient`.
- Produces actions (each returns `{ok:true}|{ok:false; error:string}` and revalidates the page): `setOrderStatus(id, to)`, `setGroupStatus(groupId, to)`, `setDeliveryFee(id, naira)`, `setPaymentStatus(id, to)`, `setStaffNotes(id, text)`, `setPrescriptionChecked(itemId, checked)`.

- [ ] **Step 1:** List: newest first; filters by status and "has prescription items"; search by reference, name or phone; cards on phones, table on desktop.
- [ ] **Step 2:** Detail: customer details (phone is a tap-to-call link), one card per group with items, subtotal, status buttons, and a "Copy restaurant order" button (plain text: restaurant, items, quantities, customer's first name and address); prescription items with the pharmacist tick (visible to all, enabled only for pharmacists, shows who and when); delivery fee, payment status, staff notes, overall status.
- [ ] **Step 3:** Actions call the pure rules first (fetching the unchecked-prescription and active-group counts), then update only the changed field so concurrent edits to different fields do not overwrite each other; the database triggers are the second line of defence. Cancelling an order sets every group to `cancelled` in the same action. After any group status or delivery fee change, recompute `orders.total_naira = orderTotal(groups, fee)` and store it.
- [ ] **Step 4: Verify in the browser at 375px and desktop:** change statuses; a prescription order refuses to confirm until a pharmacist ticks; a non-pharmacist admin cannot tick; cancel one group and see the total drop; cancel the order; set a fee and payment; the confirmation page for that reference shows the new status and total.
- [ ] **Step 5:** Commit `feat: admin orders list and detail`.

### Task 10: Live new-order alert

**Files:**
- Create: `src/components/admin/live-orders.tsx` (client), wired into `admin-shell.tsx`

- [ ] **Step 1:** Subscribe with `createBrowserClient()` to inserts on `orders`; show a banner "New order EG-… · tap to open" and bump a badge on the Orders tab; refresh the open list.
- [ ] **Step 2: Verify:** with the admin open, place an order in another tab: the banner appears within a few seconds without reloading; a logged-out visitor receives nothing (RLS).
- [ ] **Step 3:** Commit `feat: live new-order alerts in admin`.

### Task 11: Products

**Files:**
- Create: `src/app/(admin)/admin/products/page.tsx`, `…/products/new/page.tsx`, `…/products/[id]/page.tsx`, `…/products/actions.ts`, `src/components/admin/product-form.tsx`, `src/components/admin/image-uploader.tsx`

**Interfaces:**
- Produces actions: `saveProduct(input)`, `setInStock(id, bool)`, `setHidden(id, bool)`, `setPrice(id, naira)`; each ends with `updateTag("catalog")`.

- [ ] **Step 1:** List with search, filters (restaurant, category, hidden, sold out), quick toggles and inline price edit.
- [ ] **Step 2:** Form: name, price, compare-at price, description, unit, category, subcategory, restaurant (required for food, forbidden for pharmacy, enforced by the form and the existing database check), prescription flag, tags, photo, in stock, hidden. Slug is generated from the name and made unique.
- [ ] **Step 3:** Image uploader sends the file to the `product-images` bucket with the session client (admin storage policy exists), accepts jpeg, png or webp up to 2 MB, and stores the public URL in `image_url`; add the Supabase storage host to `images.remotePatterns` in `next.config.ts`.
- [ ] **Step 4: Verify:** create a food product without a restaurant (refused); create one with a photo; edit a price and see it on the storefront within seconds; hide it and see it disappear; mark sold out and see "Out of stock".
- [ ] **Step 5:** Commit `feat: admin products with photo upload`.

### Task 12: Restaurants

**Files:**
- Create: `src/app/(admin)/admin/restaurants/page.tsx`, `…/restaurants/actions.ts`

- [ ] **Step 1:** List with product counts; add, rename, activate or deactivate (deactivating hides its items on the storefront; `updateTag("catalog")`).
- [ ] **Step 2: Verify:** deactivate Maximfood: its items vanish from the Food Market and an order containing one is refused; reactivate.
- [ ] **Step 3:** Commit `feat: admin restaurants`.

### Task 13: Hardening and release

- [ ] **Step 1:** Run `get_advisors` (security and performance); fix anything new. Confirm anonymous requests to `orders`, `order_groups`, `order_items`, `admin_users` return nothing.
- [ ] **Step 2:** Run `npm test`, `npx tsc --noEmit`, `npx eslint src`, and a production `npm run build` with the dev server stopped.
- [ ] **Step 3:** Walk the full flow at 375px: place an order, receive it live, confirm, set fee and payment, deliver.
- [ ] **Step 4:** Add the Supabase variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) to Vercel with the owner's go-ahead; deploy a preview and repeat the walk.
- [ ] **Step 5:** Commit the design and plan docs with the work; open the pull request.
