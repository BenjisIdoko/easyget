-- Security hardening from the code review.
--
-- 1. Staff notes were a column on orders, and customers can read their own
--    order rows, so they could read staff notes. Move them to an admin-only table.
-- 2. Any admin could change any admin_users row (including making themselves a
--    pharmacist). Role changes now need an owner.

-- 1. Admin-only staff notes ------------------------------------------------
create table if not exists order_staff_notes (
  order_id uuid primary key references orders (id) on delete cascade,
  notes text not null default '' check (char_length(notes) <= 1000),
  updated_at timestamptz not null default now()
);

drop trigger if exists order_staff_notes_touch_updated_at on order_staff_notes;
create trigger order_staff_notes_touch_updated_at
  before update on order_staff_notes
  for each row execute function private.touch_updated_at();

alter table order_staff_notes enable row level security;
drop policy if exists "Admins manage staff notes" on order_staff_notes;
create policy "Admins manage staff notes" on order_staff_notes
  for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

grant select, insert, update, delete on public.order_staff_notes to authenticated;
grant all on public.order_staff_notes to service_role;

insert into order_staff_notes (order_id, notes)
select id, staff_notes from orders where staff_notes is not null and staff_notes <> ''
on conflict (order_id) do nothing;

alter table orders drop column staff_notes;

-- 2. Owner-only role changes -----------------------------------------------
alter table admin_users add column if not exists is_owner boolean not null default false;

-- The first admin ever added is the owner.
update admin_users set is_owner = true
where user_id = (select user_id from admin_users order by created_at limit 1)
  and not exists (select 1 from admin_users where is_owner);

create or replace function private.is_owner()
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1 from public.admin_users
    where user_id = (select auth.uid()) and is_owner
  );
$$;
revoke all on function private.is_owner() from public, anon;
grant execute on function private.is_owner() to authenticated;

-- An admin may edit their own row (display name); the owner may edit any row.
drop policy if exists "Admins update admin list" on admin_users;
create policy "Admins update own row, owner updates any" on admin_users
  for update to authenticated
  using (user_id = (select auth.uid()) or (select private.is_owner()))
  with check (user_id = (select auth.uid()) or (select private.is_owner()));

-- Whoever edits in the app, identity and roles only change through an owner.
-- Changes from the SQL editor or server have no signed-in user and are not blocked.
create or replace function private.guard_admin_user_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null then
    if new.user_id is distinct from old.user_id or new.is_owner is distinct from old.is_owner then
      raise exception 'Staff identity and owner status cannot be changed here.' using errcode = '42501';
    end if;
    if new.is_pharmacist is distinct from old.is_pharmacist and not private.is_owner() then
      raise exception 'Only the owner can change who is a pharmacist.' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists admin_users_guard_update on admin_users;
create trigger admin_users_guard_update
  before update on admin_users
  for each row execute function private.guard_admin_user_update();
