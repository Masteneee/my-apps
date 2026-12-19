-- Rep Book (workout-app): the online tables.
-- Run this in the SAME Supabase project as media-log: SQL Editor > New query >
-- paste everything > Run. The "workout_" prefix keeps these tables apart from
-- media-log's and study-tools' tables.
--
-- One row = one routine or one finished workout. "data" holds the whole thing
-- as JSON, exactly like the app saves it in localStorage, so the app's code
-- didn't have to learn a new shape. user_id says whose row it is.

create table public.workout_routines (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Same rule as isSyncableId in logic.js: short, plain ids only.
  id text not null check (id ~ '^[A-Za-z0-9_-]{1,64}$'),
  -- Must be a JSON object, under 50 KB, and its own "id" must match the row.
  data jsonb not null check (
    jsonb_typeof(data) = 'object'
    and octet_length(data::text) <= 50000
    and data ->> 'id' = id
  ),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table public.workout_logs (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (id ~ '^[A-Za-z0-9_-]{1,64}$'),
  data jsonb not null check (
    jsonb_typeof(data) = 'object'
    and octet_length(data::text) <= 50000
    and data ->> 'id' = id
  ),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- updated_at changes by itself on every edit (handy to debug syncing).
-- "set search_path = ''" (in every function here) means the function looks up
-- no table by a short name, so nobody can slip in a look-alike table that it
-- would use by mistake. That's why names are written in full (public.x).
create or replace function public.workout_touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger workout_routines_touch before update on public.workout_routines
  for each row execute function public.workout_touch_updated_at();
create trigger workout_logs_touch before update on public.workout_logs
  for each row execute function public.workout_touch_updated_at();

-- A cap per person, so one account (or a bot that signed up) can't fill the
-- free 500 MB that media-log and study-tools share. 500 routines and 20,000
-- workouts is years of training. The number comes from the trigger below.
create or replace function public.workout_row_cap()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  how_many integer;
  already_there boolean;
begin
  -- An upsert that EDITS an existing row also passes through here, so a
  -- full account can still edit; only brand new rows are refused.
  -- format() with %I puts the table's name in safely quoted; $1 and $2 are
  -- filled by "using new.user_id, new.id" below, never pasted in as text.
  -- tg_argv[0] is the number written in the trigger (500 or 20000).
  execute format('select count(*), coalesce(bool_or(id = $2), false) from %I.%I where user_id = $1',
                 tg_table_schema, tg_table_name)
    into how_many, already_there using new.user_id, new.id;
  if how_many >= tg_argv[0]::integer and not already_there then
    raise exception 'Too many rows in % for one account (limit %)', tg_table_name, tg_argv[0];
  end if;
  return new;
end;
$$;

create trigger workout_routines_cap before insert on public.workout_routines
  for each row execute function public.workout_row_cap(500);
create trigger workout_logs_cap before insert on public.workout_logs
  for each row execute function public.workout_row_cap(20000);

-- ---------- Row Level Security ----------
-- With RLS on, Postgres hides every row unless a policy below allows it.
-- auth.uid() is the id of whoever's token came with the request
-- (null for someone who isn't logged in, so they match nothing).
-- "using" decides which EXISTING rows you may see, change or delete;
-- "with check" decides what a NEW or edited row must look like. An update
-- needs both, so you can't hand your row over to someone else's user_id.
-- auth.uid() is wrapped in (select ...) so Postgres works it out once per
-- request instead of once per row (Supabase's own speed advice).
alter table public.workout_routines enable row level security;
alter table public.workout_logs enable row level security;

create policy "Read my routines" on public.workout_routines
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Add my routines" on public.workout_routines
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Edit my routines" on public.workout_routines
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Delete my routines" on public.workout_routines
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "Read my workouts" on public.workout_logs
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Add my workouts" on public.workout_logs
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Edit my workouts" on public.workout_logs
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Delete my workouts" on public.workout_logs
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Belt and braces: logged-out visitors (the "anon" role) get no access at
-- all, even if a policy is added by mistake later.
revoke all on public.workout_routines, public.workout_logs from anon;
grant select, insert, update, delete on public.workout_routines, public.workout_logs to authenticated;
