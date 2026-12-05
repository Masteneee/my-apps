-- Révise, PLAN 5.5: study slots ("mardi 16 h, bibliothèque").
-- Run this AFTER 20261204300000_study_focus.sql, in the same Supabase project
-- (SQL Editor > New query > paste everything > Run).
--
-- One row = one weekly slot. It repeats every week, so there is no date,
-- only a day of the week and a time.

create table if not exists public.study_slots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Null = "no course in particular". Deleting the course deletes its slots.
  course_id uuid references public.study_courses (id) on delete cascade,
  -- 1 = Monday ... 7 = Sunday (ISO weeks start on Monday).
  weekday smallint not null check (weekday between 1 and 7),
  start_time time not null,
  minutes integer not null check (minutes between 15 and 240),
  place text not null default '' check (char_length(place) <= 60),
  created_at timestamptz not null default now()
);

create index if not exists study_slots_user_idx on public.study_slots (user_id, weekday, start_time);

alter table public.study_slots enable row level security;

-- Only yours, and only for your own course. No update: delete and add again.
drop policy if exists "Own slots: read" on public.study_slots;
create policy "Own slots: read" on public.study_slots for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "Own slots: create" on public.study_slots;
create policy "Own slots: create" on public.study_slots for insert to authenticated
  with check ((select auth.uid()) = user_id and (course_id is null or exists (
    select 1 from public.study_courses c where c.id = course_id and c.user_id = (select auth.uid()))));
drop policy if exists "Own slots: delete" on public.study_slots;
create policy "Own slots: delete" on public.study_slots for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Supabase gives new tables full rights by default: take them back, then give
-- only what the app uses. The app may only send these 5 columns (not user_id
-- or created_at, which the database fills in).
revoke all on public.study_slots from anon, authenticated;
grant select, delete on public.study_slots to authenticated;
grant insert (course_id, weekday, start_time, minutes, place) on public.study_slots to authenticated;

-- At most 30 slots per account (a full week is about 10), so nobody can fill
-- the database with millions of rows.
create or replace function public.study_slots_cap()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.study_slots where user_id = new.user_id) >= 30 then
    raise exception 'Too many study slots';
  end if;
  return new;
end;
$$;

drop trigger if exists study_slots_cap on public.study_slots;
create trigger study_slots_cap before insert on public.study_slots
  for each row execute function public.study_slots_cap();
