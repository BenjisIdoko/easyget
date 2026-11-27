-- Admin support: hide products, pharmacist role, audited prescription checks,
-- prescription guards on order and group status, staff notes, realtime.

alter table products add column is_hidden boolean not null default false;
alter table admin_users add column is_pharmacist boolean not null default false;
alter table order_items
  add column checked_by uuid references auth.users (id) on delete set null,
  add column checked_at timestamptz;
alter table orders add column staff_notes text;

-- Shoppers see products that are not hidden and whose restaurant is active
-- (pharmacy products have no restaurant). Sold-out items stay visible.
drop policy "Public can read in-stock products" on products;
create policy "Public can read visible products" on products
  for select to anon, authenticated
  using (
    not is_hidden
    and (
      vendor_id is null
      or exists (select 1 from public.vendors v where v.id = vendor_id and v.is_active)
    )
  );

create function private.is_pharmacist()
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1 from public.admin_users
    where user_id = (select auth.uid()) and is_pharmacist
  );
$$;
revoke all on function private.is_pharmacist() from public, anon;
grant execute on function private.is_pharmacist() to authenticated;

-- Only a pharmacist can tick or untick "prescription checked"; who and when
-- are recorded by the database and cannot be set directly.
create function private.guard_prescription_check()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.prescription_checked is distinct from old.prescription_checked then
    if not private.is_pharmacist() then
      raise exception 'Only a pharmacist can check prescriptions.' using errcode = '42501';
    end if;
    if new.prescription_checked then
      new.checked_by := (select auth.uid());
      new.checked_at := now();
    else
      new.checked_by := null;
      new.checked_at := null;
    end if;
  else
    new.checked_by := old.checked_by;
    new.checked_at := old.checked_at;
  end if;
  return new;
end;
$$;
create trigger order_items_guard_prescription_check
  before update on order_items
  for each row execute function private.guard_prescription_check();

-- An order cannot move past "new" while a non-cancelled part still has
-- unchecked prescription items.
create function private.guard_order_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status and new.status not in ('new', 'cancelled') then
    if exists (
      select 1
      from public.order_items i
      join public.order_groups g on g.id = i.group_id
      where i.order_id = new.id
        and i.requires_prescription and not i.prescription_checked
        and g.status <> 'cancelled'
    ) then
      raise exception 'A pharmacist must check the prescription items first.' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;
create trigger orders_guard_status
  before update on orders
  for each row execute function private.guard_order_status();

create function private.guard_group_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status and new.status not in ('pending', 'cancelled') then
    if exists (
      select 1 from public.order_items i
      where i.group_id = new.id and i.requires_prescription and not i.prescription_checked
    ) then
      raise exception 'A pharmacist must check the prescription items first.' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;
create trigger order_groups_guard_status
  before update on order_groups
  for each row execute function private.guard_group_status();

-- Live new-order alerts in the admin.
alter publication supabase_realtime add table orders, order_groups;
