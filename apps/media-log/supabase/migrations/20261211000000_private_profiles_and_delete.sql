-- Security fixes (December 2026): private profiles + "delete my account".
-- Run this in Supabase > SQL Editor AFTER all the earlier media-log files.
-- Safe to run twice.

-- ---------------------------------------------------------------------------
-- 1) Private profiles
-- ---------------------------------------------------------------------------
-- Until now every log, rating and review was readable by everyone, even
-- logged-out visitors (like Letterboxd). Now a person can switch their profile
-- to private: their username stays findable, but their logs and lists are only
-- visible to themselves.

alter table public.profiles
  add column if not exists is_private boolean not null default false;

-- "May the person asking see what owner_id logged?"
-- Yes if it's their own, or if the owner's profile isn't private.
-- "stable" tells Postgres the answer doesn't change during one query, so it
-- can reuse it for every row instead of asking again.
-- Profiles are readable by everyone, so this runs with the asker's own rights
-- (no "security definer" needed).
create or replace function public.can_see_user(owner_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select owner_id = (select auth.uid())
      or not coalesce((select p.is_private from public.profiles p where p.id = owner_id), false);
$$;

revoke all on function public.can_see_user(uuid) from public;
grant execute on function public.can_see_user(uuid) to anon, authenticated;

-- Logs: readable unless the owner is private (owners always see their own).
drop policy if exists "Logs are readable by everyone" on public.logs;
drop policy if exists "Logs are readable unless the owner is private" on public.logs;
create policy "Logs are readable unless the owner is private"
  on public.logs for select
  to anon, authenticated
  using (public.can_see_user(user_id));

-- Lists: a public list of a private person is hidden too.
drop policy if exists "Public lists, or your own, are readable" on public.lists;
drop policy if exists "Public lists of public people, or your own, are readable" on public.lists;
create policy "Public lists of public people, or your own, are readable"
  on public.lists for select
  to anon, authenticated
  using ((is_public and public.can_see_user(user_id)) or (select auth.uid()) = user_id);

drop policy if exists "Items of readable lists are readable" on public.list_items;
create policy "Items of readable lists are readable"
  on public.list_items for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.lists l
      where l.id = list_id
        and ((l.is_public and public.can_see_user(l.user_id)) or l.user_id = (select auth.uid()))
    )
  );

-- Note: who follows whom (public.follows) stays public, like on most social
-- apps. Only what someone logged is hidden.

-- ---------------------------------------------------------------------------
-- 2) Delete my account
-- ---------------------------------------------------------------------------
-- The browser can't delete a login account by itself: that needs admin rights
-- we must never put in the browser (the service_role key). Instead this
-- function runs with the rights of its owner ("security definer"), but it can
-- only ever delete the account of the person calling it: auth.uid().
--
-- Deleting the row in auth.users removes everything that points at it with
-- "on delete cascade": the profile, logs, lists, likes, follows... and, because
-- Révise (study-tools) and Rep Book (workout-app) use the same Supabase
-- project, their data for this person too. The app warns about that.
--
-- "set search_path = ''" stops a trick where someone makes their own table
-- called "users" to fool the function: every name below is written in full.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'You need to be logged in to delete your account.';
  end if;
  delete from auth.users where id = me;
end;
$$;

-- Only logged-in people may call it (never logged-out visitors).
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
