-- Rep Book (workout-app), task 5.5: moderation and the 18+ rule.
-- Run this AFTER 20261204250000_community_forks.sql, same project.
--
-- Three things:
-- 1. Members: to see or post in the community you first confirm you're 18
--    or older (one row in community_members).
-- 2. Reports: anyone in the community can report a post or a comment.
-- 3. Admins: the people in community_admins (Mastene) see the reports and
--    can hide a post or a comment. Hidden things disappear for everyone
--    except their author and the admins.
--
-- To make yourself admin, once, in the SQL Editor (it runs as the database
-- owner, so it's the only place this table can be written):
--   insert into public.community_admins (user_id)
--   select id from auth.users where email = 'YOUR EMAIL HERE';

-- ---------- Who is who ----------
create table public.community_members (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  -- When they confirmed "I'm 18 or older".
  adult_confirmed_at timestamptz not null default now()
);

create table public.community_admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

alter table public.community_members enable row level security;
alter table public.community_admins enable row level security;

create policy "See my membership" on public.community_members
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Join as me" on public.community_members
  for insert to authenticated with check ((select auth.uid()) = user_id);

revoke all on public.community_members from anon, authenticated;
grant select on public.community_members to authenticated;
grant insert (user_id) on public.community_members to authenticated;
-- community_admins: no policies and no grants at all. Only the SQL Editor
-- (the owner) can add or remove an admin.
revoke all on public.community_admins from anon, authenticated;

-- Two yes/no questions the rules below ask a lot. "security definer" so
-- they can look in the tables above, which the caller can't read; they only
-- ever answer about the caller themself.
create or replace function public.community_is_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.community_members where user_id = (select auth.uid()));
$$;

create or replace function public.community_is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.community_admins where user_id = (select auth.uid()));
$$;

revoke execute on function public.community_is_member(), public.community_is_admin() from public, anon;
grant execute on function public.community_is_member(), public.community_is_admin() to authenticated;

-- ---------- Hidden posts and comments ----------
-- Not in any column grant: only the admin functions below can change it.
alter table public.community_routines add column hidden boolean not null default false;
alter table public.community_comments add column hidden boolean not null default false;

-- ---------- The rules again, now members-only ----------
drop policy "Everyone logged in reads posts" on public.community_routines;
create policy "Members read posts" on public.community_routines
  for select to authenticated using (
    (select public.community_is_member())
    and (not hidden or (select auth.uid()) = user_id or (select public.community_is_admin()))
  );
drop policy "Share my routines" on public.community_routines;
create policy "Members share their routines" on public.community_routines
  for insert to authenticated with check ((select auth.uid()) = user_id and (select public.community_is_member()));

drop policy "Everyone logged in reads comments" on public.community_comments;
create policy "Members read comments" on public.community_comments
  for select to authenticated using (
    (select public.community_is_member())
    and (not hidden or (select auth.uid()) = user_id or (select public.community_is_admin()))
  );
drop policy "Comment as me" on public.community_comments;
create policy "Members comment as themselves" on public.community_comments
  for insert to authenticated with check ((select auth.uid()) = user_id and (select public.community_is_member()));

drop policy "Vote as me" on public.community_votes;
create policy "Members vote as themselves" on public.community_votes
  for insert to authenticated with check ((select auth.uid()) = user_id and (select public.community_is_member()));

-- ---------- Reports ----------
create table public.community_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  post_id uuid references public.community_routines (id) on delete cascade,
  comment_id uuid references public.community_comments (id) on delete cascade,
  reason text not null check (reason in ('spam', 'rude', 'unsafe', 'other')),
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  -- A report is about exactly one thing: a post OR a comment.
  check ((post_id is null) <> (comment_id is null)),
  -- One report per person per thing (no piling on with 50 reports).
  unique (user_id, post_id),
  unique (user_id, comment_id)
);

create index community_reports_created_idx on public.community_reports (created_at desc);

alter table public.community_reports enable row level security;

create policy "Members report as themselves" on public.community_reports
  for insert to authenticated with check ((select auth.uid()) = user_id and (select public.community_is_member()));
-- You see your own reports; admins see all of them.
create policy "See my reports, admins see all" on public.community_reports
  for select to authenticated using ((select auth.uid()) = user_id or (select public.community_is_admin()));
-- Admins dismiss a report once it's dealt with.
create policy "Admins dismiss reports" on public.community_reports
  for delete to authenticated using ((select public.community_is_admin()));

revoke all on public.community_reports from anon, authenticated;
grant select, delete on public.community_reports to authenticated;
grant insert (post_id, comment_id, reason, note) on public.community_reports to authenticated;

-- At most 20 reports a day per account, so reporting can't be used to spam
-- the admin.
create or replace function public.community_reports_rate()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.community_reports
      where user_id = new.user_id and created_at > now() - interval '1 day') >= 20 then
    raise exception 'Too many reports today';
  end if;
  return new;
end;
$$;

create trigger community_reports_rate before insert on public.community_reports
  for each row execute function public.community_reports_rate();

-- ---------- What admins can do ----------
-- Called from the app as /rest/v1/rpc/community_set_post_hidden. Each one
-- checks "are you an admin?" first and changes one column of one row.
create or replace function public.community_set_post_hidden(target uuid, hide boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.community_is_admin() then
    raise exception 'Only admins can hide posts' using errcode = '42501';
  end if;
  update public.community_routines set hidden = hide where id = target;
end;
$$;

create or replace function public.community_set_comment_hidden(target uuid, hide boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.community_is_admin() then
    raise exception 'Only admins can hide comments' using errcode = '42501';
  end if;
  update public.community_comments set hidden = hide where id = target;
end;
$$;

revoke execute on function public.community_set_post_hidden(uuid, boolean), public.community_set_comment_hidden(uuid, boolean) from public, anon;
grant execute on function public.community_set_post_hidden(uuid, boolean), public.community_set_comment_hidden(uuid, boolean) to authenticated;
