-- New Supabase projects do not give the API roles access to tables you create.
-- Row-level security (already on every table) still decides who sees which rows.
grant usage on schema public to anon, authenticated, service_role;

-- Shoppers: the live catalogue only.
grant select on public.products, public.vendors to anon, authenticated;

-- Signed-in staff: the policies limit everything to admins.
grant select, insert, update, delete on all tables in schema public to authenticated;

-- The server (secret key) saving orders.
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- Tables created later get the same server access.
alter default privileges in schema public grant all on tables to service_role;
