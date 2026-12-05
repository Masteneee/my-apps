-- Révise, Stage 3: focus sessions (the timer).
-- Run this AFTER 20261204100000_study_tables.sql, in the same Supabase
-- project (SQL Editor > New query > paste everything > Run).
--
-- One row = one focus session that's over: when it started, how many minutes
-- you actually focused, and whether you went to the end of the timer.
-- A session in progress isn't saved yet (it lives in the browser), so a
-- closed tab never leaves a half-written row behind.

create table if not exists public.study_focus_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- The course you studied. Null = "no course in particular".
  course_id uuid references public.study_courses (id) on delete cascade,
  started_at timestamptz not null,
  -- 1 to 180 minutes: a 3-hour session is already a lot, more is a bug.
  minutes integer not null check (minutes between 1 and 180),
  completed boolean not null default false,
  created_at timestamptz not null default now(),
  -- A session can't start in the future (a little slack for clocks that are off).
  check (started_at <= created_at + interval '5 minutes')
);

create index if not exists study_focus_user_started_idx on public.study_focus_sessions (user_id, started_at desc);

alter table public.study_focus_sessions enable row level security;

-- Only yours, and only for your own course. No update: a session is history.
drop policy if exists "Own focus: read" on public.study_focus_sessions;
create policy "Own focus: read" on public.study_focus_sessions for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "Own focus: create" on public.study_focus_sessions;
create policy "Own focus: create" on public.study_focus_sessions for insert to authenticated
  with check ((select auth.uid()) = user_id and (course_id is null or exists (
    select 1 from public.study_courses c where c.id = course_id and c.user_id = (select auth.uid()))));
drop policy if exists "Own focus: delete" on public.study_focus_sessions;
create policy "Own focus: delete" on public.study_focus_sessions for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Revoke everything first (Supabase gives new tables full rights by default),
-- then give back only what the app uses. No update at all.
revoke all on public.study_focus_sessions from anon, authenticated;
grant select, insert, delete on public.study_focus_sessions to authenticated;
