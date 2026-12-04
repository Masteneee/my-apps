-- A tiny imitation of the parts of Supabase our migrations use, so we can
-- run them on a plain local Postgres and test the Row Level Security rules
-- for real (no Supabase account needed).
--
-- What real Supabase has that we copy here:
--   * the roles "anon" (logged out) and "authenticated" (logged in)
--   * auth.users, and auth.uid() = the user id inside the request's token
--   * the default grants: Supabase lets anon and authenticated touch every
--     table in "public". That's why RLS is the only real protection, and why
--     these tests matter.

create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;

create schema auth;
create table auth.users (
  id uuid primary key,
  email text,
  raw_user_meta_data jsonb default '{}'::jsonb
);

-- Supabase reads the user id from the token's "sub" claim.
create function auth.uid() returns uuid
language sql stable
as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'
  )::uuid
$$;

grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;

-- Test helper: act as a logged-in user (or logged out with null) until the
-- next call. Pair it with "set role authenticated" (or anon).
create function public.test_login(user_id uuid) returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(user_id::text, ''), false);
end;
$$;
