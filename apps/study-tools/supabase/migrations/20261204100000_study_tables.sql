-- study-tools: courses, decks, cards and reviews.
-- Runs in the SAME Supabase project as media-log (tables start with study_
-- so they never clash with media-log's). Paste it in SQL Editor and Run.
--
-- SECURITY, the short version (Row Level Security = RLS):
-- * Every table has RLS on, and every rule says "only rows where user_id is
--   YOU" (auth.uid()). A logged-out visitor, or another student, gets nothing.
-- * user_id defaults to auth.uid(), and the insert rules check it, so nobody
--   can create rows in someone else's name.
-- * A deck can only go in YOUR course, a card in YOUR deck, a review on YOUR
--   card: the insert/update rules check the parent's owner too.
-- * Length limits match lib/study/validation.ts.

create table if not exists public.study_courses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  code text not null default '' check (char_length(code) <= 20),
  exam_dates date[] not null default '{}' check (cardinality(exam_dates) <= 20),
  created_at timestamptz not null default now()
);

create table if not exists public.study_decks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  course_id uuid not null references public.study_courses (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  created_at timestamptz not null default now()
);

create table if not exists public.study_cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  deck_id uuid not null references public.study_decks (id) on delete cascade,
  front text not null check (char_length(front) between 1 and 4000),
  back text not null check (char_length(back) between 1 and 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.study_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  card_id uuid not null references public.study_cards (id) on delete cascade,
  grade smallint not null check (grade between 1 and 4),
  reviewed_at timestamptz not null default now(),
  -- Filled in by the spaced repetition (lib/study/sm2.ts).
  interval_days numeric check (interval_days >= 0),
  ease numeric check (ease between 1.3 and 5)
);

-- Indexes: make "this user's decks of this course" fast.
create index if not exists study_courses_user_idx on public.study_courses (user_id);
create index if not exists study_decks_course_idx on public.study_decks (course_id);
create index if not exists study_cards_deck_idx on public.study_cards (deck_id);
create index if not exists study_reviews_card_idx on public.study_reviews (card_id, reviewed_at);

alter table public.study_courses enable row level security;
alter table public.study_decks enable row level security;
alter table public.study_cards enable row level security;
alter table public.study_reviews enable row level security;

-- How to read a policy:
-- * "using (...)" filters the rows you can SEE (select, update, delete).
-- * "with check (...)" tests the row you are WRITING (insert, update): if it is
--   false, the write is refused.
-- * (select auth.uid()) instead of plain auth.uid(): the same answer, but
--   Postgres works it out once per query instead of once per row (faster).
-- * "exists (select 1 from ... )" asks "is there at least one such row?", here:
--   "is the parent (course, deck, card) mine?".

-- Courses: only yours.
drop policy if exists "Own courses: read" on public.study_courses;
create policy "Own courses: read" on public.study_courses for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "Own courses: create" on public.study_courses;
create policy "Own courses: create" on public.study_courses for insert to authenticated
  with check ((select auth.uid()) = user_id);
drop policy if exists "Own courses: change" on public.study_courses;
create policy "Own courses: change" on public.study_courses for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Own courses: delete" on public.study_courses;
create policy "Own courses: delete" on public.study_courses for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Decks: only yours, and only inside your own course.
drop policy if exists "Own decks: read" on public.study_decks;
create policy "Own decks: read" on public.study_decks for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "Own decks: create" on public.study_decks;
create policy "Own decks: create" on public.study_decks for insert to authenticated
  with check ((select auth.uid()) = user_id and exists (
    select 1 from public.study_courses c where c.id = course_id and c.user_id = (select auth.uid())));
drop policy if exists "Own decks: change" on public.study_decks;
create policy "Own decks: change" on public.study_decks for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and exists (
    select 1 from public.study_courses c where c.id = course_id and c.user_id = (select auth.uid())));
drop policy if exists "Own decks: delete" on public.study_decks;
create policy "Own decks: delete" on public.study_decks for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Cards: only yours, and only inside your own deck.
drop policy if exists "Own cards: read" on public.study_cards;
create policy "Own cards: read" on public.study_cards for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "Own cards: create" on public.study_cards;
create policy "Own cards: create" on public.study_cards for insert to authenticated
  with check ((select auth.uid()) = user_id and exists (
    select 1 from public.study_decks d where d.id = deck_id and d.user_id = (select auth.uid())));
drop policy if exists "Own cards: change" on public.study_cards;
create policy "Own cards: change" on public.study_cards for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and exists (
    select 1 from public.study_decks d where d.id = deck_id and d.user_id = (select auth.uid())));
drop policy if exists "Own cards: delete" on public.study_cards;
create policy "Own cards: delete" on public.study_cards for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Reviews: only yours, only on your own cards. No update: a review is history.
drop policy if exists "Own reviews: read" on public.study_reviews;
create policy "Own reviews: read" on public.study_reviews for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "Own reviews: create" on public.study_reviews;
create policy "Own reviews: create" on public.study_reviews for insert to authenticated
  with check ((select auth.uid()) = user_id and exists (
    select 1 from public.study_cards k where k.id = card_id and k.user_id = (select auth.uid())));
drop policy if exists "Own reviews: delete" on public.study_reviews;
create policy "Own reviews: delete" on public.study_reviews for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Table permissions: logged-in users only. "anon" (logged out) gets nothing.
revoke all on public.study_courses, public.study_decks, public.study_cards, public.study_reviews from anon;
grant select, insert, update, delete on public.study_courses, public.study_decks, public.study_cards to authenticated;
grant select, insert, delete on public.study_reviews to authenticated;
