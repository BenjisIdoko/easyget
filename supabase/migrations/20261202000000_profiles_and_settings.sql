-- Customer & staff profiles, optional customer order linking, and admin store settings.

-- 1. User profiles (1:1 with auth.users; used by both customers and staff)
create table if not exists profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  phone text not null default '',
  default_address text not null default '',
  delivery_notes text not null default '',
  updated_at timestamptz not null default now()
);

drop trigger if exists profiles_touch_updated_at on profiles;
create trigger profiles_touch_updated_at
  before update on profiles
  for each row execute function private.touch_updated_at();

alter table profiles enable row level security;

drop policy if exists "Users read own profile" on profiles;
create policy "Users read own profile" on profiles
  for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));

drop policy if exists "Users insert own profile" on profiles;
create policy "Users insert own profile" on profiles
  for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "Users update own profile" on profiles;
create policy "Users update own profile" on profiles
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- 2. Link orders optionally to signed-in customer accounts (guest orders have user_id = null)
alter table orders
  add column if not exists user_id uuid references auth.users (id) on delete set null;
create index if not exists orders_user_id_idx on orders (user_id);

drop policy if exists "Customers read own orders" on orders;
create policy "Customers read own orders" on orders
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Customers read own order groups" on order_groups;
create policy "Customers read own order groups" on order_groups
  for select to authenticated
  using (
    exists (
      select 1 from public.orders o
      where o.id = order_id and o.user_id = (select auth.uid())
    )
  );

drop policy if exists "Customers read own order items" on order_items;
create policy "Customers read own order items" on order_items
  for select to authenticated
  using (
    exists (
      select 1 from public.orders o
      where o.id = order_id and o.user_id = (select auth.uid())
    )
  );

-- 3. Singleton store settings managed from /admin/settings
create table if not exists store_settings (
  id integer primary key default 1 check (id = 1),
  store_name text not null default 'EasyGet',
  delivery_area text not null default 'Ushafa',
  delivery_fee_naira integer not null default 1200 check (delivery_fee_naira >= 0),
  support_phone text not null default '',
  support_whatsapp text not null default '',
  business_hours text not null default 'Daily, 8:00 AM – 10:00 PM',
  updated_at timestamptz not null default now()
);

drop trigger if exists store_settings_touch_updated_at on store_settings;
create trigger store_settings_touch_updated_at
  before update on store_settings
  for each row execute function private.touch_updated_at();

insert into store_settings (id, store_name, delivery_area, delivery_fee_naira, business_hours)
values (1, 'EasyGet', 'Ushafa', 1200, 'Daily, 8:00 AM – 10:00 PM')
on conflict (id) do nothing;

alter table store_settings enable row level security;

drop policy if exists "Public can read store settings" on store_settings;
create policy "Public can read store settings" on store_settings
  for select to anon, authenticated using (true);

drop policy if exists "Admins manage store settings" on store_settings;
create policy "Admins manage store settings" on store_settings
  for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- 4. Staff display metadata on admin_users (for /admin/settings team view)
alter table admin_users
  add column if not exists email text not null default '',
  add column if not exists display_name text not null default '';

update admin_users a
set email = coalesce(u.email, '')
from auth.users u
where a.user_id = u.id and a.email = '';

drop policy if exists "Admins update admin list" on admin_users;
create policy "Admins update admin list" on admin_users
  for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- 5. API grants
grant select on public.store_settings to anon, authenticated;
grant insert, update on public.store_settings to authenticated;
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles, public.store_settings to service_role;
