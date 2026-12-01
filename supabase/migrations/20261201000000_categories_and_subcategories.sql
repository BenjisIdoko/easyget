-- Dynamic product categories and subcategories managed from /admin/categories.
-- Replaces the fixed product_category enum on products with a categories table
-- (seeded with pharmacy and food) and a subcategories table backfilled from
-- existing products. Hide (is_active = false), never delete.

create table categories (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  description text not null default '',
  emoji text not null default '🛍️',
  tone text not null default 'brand' check (tone in ('brand', 'pharmacy', 'food')),
  vendor_mode text not null default 'optional' check (vendor_mode in ('required', 'optional', 'none')),
  allows_prescription boolean not null default false,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

insert into categories (slug, name, description, emoji, tone, vendor_mode, allows_prescription, sort_order)
values
  ('pharmacy', 'Pharmacy', 'Verified healthcare reviewed by a licensed pharmacist.', '💊', 'pharmacy', 'none', true, 1),
  ('food', 'Food Market', 'Fresh and fast meals from partner restaurants.', '🍽️', 'food', 'required', false, 2)
on conflict (slug) do nothing;

create table subcategories (
  id uuid primary key default gen_random_uuid(),
  category_slug text not null references categories (slug) on update cascade,
  slug text not null,
  name text not null,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (category_slug, slug),
  unique (category_slug, name)
);
create index subcategories_category_slug_idx on subcategories (category_slug);

-- Convert products.category from enum to text backed by categories(slug).
alter table products drop constraint if exists products_vendor_matches_category;
alter table products alter column category type text using category::text;
alter table products
  add constraint products_category_fkey
  foreign key (category) references categories (slug) on update cascade;

-- Enforce category vendor_mode and prescription rules at the database layer.
create function private.check_product_category_rules()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_vendor_mode text;
  v_allows_rx boolean;
begin
  select vendor_mode, allows_prescription
    into v_vendor_mode, v_allows_rx
    from public.categories
   where slug = new.category;

  if v_vendor_mode = 'required' and new.vendor_id is null then
    raise exception 'Products in this category must belong to a restaurant.' using errcode = '23514';
  end if;

  if v_vendor_mode = 'none' and new.vendor_id is not null then
    raise exception 'Products in this category cannot have a restaurant.' using errcode = '23514';
  end if;

  if new.requires_prescription and not coalesce(v_allows_rx, false) then
    raise exception 'Prescription flag is not enabled for this category.' using errcode = '23514';
  end if;

  return new;
end;
$$;

create trigger products_check_category_rules
  before insert or update on products
  for each row execute function private.check_product_category_rules();

-- Backfill existing product subcategories into the new table.
insert into subcategories (category_slug, slug, name)
select distinct
  p.category,
  coalesce(
    nullif(trim(both '-' from regexp_replace(lower(trim(p.subcategory)), '[^a-z0-9]+', '-', 'g')), ''),
    'general'
  ),
  trim(p.subcategory)
from products p
where trim(p.subcategory) <> ''
on conflict do nothing;

-- RLS for categories and subcategories.
alter table categories enable row level security;
alter table subcategories enable row level security;

create policy "Public can read active categories" on categories
  for select to anon, authenticated using (is_active);

create policy "Public can read active subcategories" on subcategories
  for select to anon, authenticated
  using (
    is_active
    and exists (select 1 from public.categories c where c.slug = category_slug and c.is_active)
  );

create policy "Admins manage categories" on categories
  for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "Admins manage subcategories" on subcategories
  for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- Deactivated categories also hide their products from shoppers.
drop policy if exists "Public can read visible products" on products;
create policy "Public can read visible products" on products
  for select to anon, authenticated
  using (
    not is_hidden
    and exists (select 1 from public.categories c where c.slug = category and c.is_active)
    and (
      vendor_id is null
      or exists (select 1 from public.vendors v where v.id = vendor_id and v.is_active)
    )
  );

-- API role grants (consistent with 20261130000000_api_grants.sql).
grant select on public.categories, public.subcategories to anon, authenticated;
grant select, insert, update, delete on public.categories, public.subcategories to authenticated;
grant all on public.categories, public.subcategories to service_role;
