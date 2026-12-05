-- Rep Book (workout-app), task 5.1: routines people share with everyone.
-- Run this AFTER 20261204200000_workout_tables.sql, in the same Supabase
-- project (SQL Editor > New query > paste everything > Run).
--
-- Unlike workout_routines (private, one person), these rows are PUBLIC to
-- every logged-in account. So this table only holds what the person chose to
-- share: a title, a description, a nickname and the plan itself. Never an
-- email, never workouts or weights.

create table public.community_routines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- The id of the routine on the person's device. Sharing the same routine
  -- again updates the post instead of making a second one.
  source_id text not null check (source_id ~ '^[A-Za-z0-9_-]{1,64}$'),
  -- Same limits as COMMUNITY in logic.js. btrim = no title made of spaces.
  title text not null check (char_length(btrim(title)) between 1 and 60),
  description text not null default '' check (char_length(description) <= 500),
  author_name text not null check (char_length(btrim(author_name)) between 1 and 30 and position('@' in author_name) = 0),
  routine jsonb not null check (
    jsonb_typeof(routine) = 'object'
    and jsonb_typeof(routine -> 'exercises') = 'array'
    and octet_length(routine::text) <= 20000
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, source_id)
);

-- "New" sorting reads this index instead of the whole table.
create index community_routines_created_idx on public.community_routines (created_at desc);

-- Nobody picks their own dates: a post can't pretend to be newer (to stay at
-- the top of "New") or change whose it is after the fact.
create or replace function public.community_routines_stamp()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := now();
  else
    new.created_at := old.created_at;
    new.user_id := old.user_id;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger community_routines_stamp before insert or update on public.community_routines
  for each row execute function public.community_routines_stamp();

-- At most 50 shared routines per account, so one account (or a bot) can't
-- flood the list. Updating a post you already have always works.
create or replace function public.community_routines_cap()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.community_routines
      where user_id = new.user_id and source_id <> new.source_id) >= 50 then
    raise exception 'Too many shared routines for one account (limit 50)';
  end if;
  return new;
end;
$$;

create trigger community_routines_cap before insert on public.community_routines
  for each row execute function public.community_routines_cap();

-- ---------- Row Level Security ----------
-- Reading: every logged-in account sees every post (that's the point).
-- Writing: only your own posts.
alter table public.community_routines enable row level security;

create policy "Everyone logged in reads posts" on public.community_routines
  for select to authenticated using (true);
create policy "Share my routines" on public.community_routines
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Edit my posts" on public.community_routines
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Delete my posts" on public.community_routines
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Logged-out visitors see nothing (you need an account to browse).
revoke all on public.community_routines from anon;
grant select, insert, update, delete on public.community_routines to authenticated;
