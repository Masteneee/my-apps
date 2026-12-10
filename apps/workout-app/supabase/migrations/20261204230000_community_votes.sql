-- Rep Book (workout-app), task 5.2: upvotes.
-- Run this AFTER 20261204220000_community_routines.sql, same project.
--
-- One row in community_votes = one person upvoted one post. The primary key
-- (post_id, user_id) is what makes it "one upvote per person per post": the
-- database refuses a second identical row.

create table public.community_votes (
  post_id uuid not null references public.community_routines (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

-- Who voted for what is nobody else's business: you only see your own votes.
-- Everyone sees the total, kept on the post itself (vote_count, below).
alter table public.community_votes enable row level security;

create policy "See my votes" on public.community_votes
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Vote as me" on public.community_votes
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Take back my vote" on public.community_votes
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.community_votes from anon, authenticated;
-- Only post_id can be sent: user_id comes from the login (its default).
grant select, delete on public.community_votes to authenticated;
grant insert (post_id) on public.community_votes to authenticated;

-- ---------- The total on each post ----------
-- Counting every vote on every page load would get slow, so each post keeps
-- its own total, changed by a trigger when someone votes or takes it back.
alter table public.community_routines add column vote_count integer not null default 0 check (vote_count >= 0);

-- "Top" sorting reads this index.
create index community_routines_top_idx on public.community_routines (vote_count desc, created_at desc);

-- "security definer" = this function runs with the rights of its owner, not
-- of the voter. It has to: the voter can't edit someone else's post. That's
-- powerful, so it does exactly one thing, with a fixed search_path.
create or replace function public.community_votes_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.community_routines set vote_count = vote_count + 1 where id = new.post_id;
  else
    update public.community_routines set vote_count = greatest(vote_count - 1, 0) where id = old.post_id;
  end if;
  return null;
end;
$$;

create trigger community_votes_count after insert or delete on public.community_votes
  for each row execute function public.community_votes_count();

-- Nobody may set vote_count by hand, not even on their own post. Until now
-- the owner could update every column; from here on only the columns the app
-- really sends. (user_id and source_id are listed because the app's upsert
-- sends them; the stamp trigger puts user_id back anyway.)
revoke insert, update on public.community_routines from authenticated;
grant insert (user_id, source_id, title, description, author_name, routine) on public.community_routines to authenticated;
grant update (user_id, source_id, title, description, author_name, routine) on public.community_routines to authenticated;

-- A vote changing the total shouldn't count as "edited": only bump
-- updated_at when the post's own content changes.
create or replace function public.community_routines_stamp()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := now();
    new.updated_at := now();
    new.vote_count := 0;
  else
    new.created_at := old.created_at;
    new.user_id := old.user_id;
    if (new.title, new.description, new.author_name, new.routine)
       is distinct from (old.title, old.description, old.author_name, old.routine) then
      new.updated_at := now();
    else
      new.updated_at := old.updated_at;
    end if;
  end if;
  return new;
end;
$$;
