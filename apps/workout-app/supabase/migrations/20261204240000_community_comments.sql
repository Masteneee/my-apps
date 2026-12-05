-- Rep Book (workout-app), task 5.3: comments on shared routines.
-- Run this AFTER 20261204230000_community_votes.sql, same project.

create table public.community_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_routines (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Same nickname rules as posts: 1 to 30 characters, no email.
  author_name text not null check (char_length(btrim(author_name)) between 1 and 30 and position('@' in author_name) = 0),
  body text not null check (char_length(btrim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);

-- "Comments of this post, oldest first" reads this index.
create index community_comments_post_idx on public.community_comments (post_id, created_at);
-- The anti-spam check below reads this one.
create index community_comments_user_idx on public.community_comments (user_id, created_at);

-- Anti-spam: at most 10 comments per account in 10 minutes. A person
-- chatting never hits it; a bot pasting ads does.
create or replace function public.community_comments_rate()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.community_comments
      where user_id = new.user_id and created_at > now() - interval '10 minutes') >= 10 then
    raise exception 'Too many comments, slow down';
  end if;
  return new;
end;
$$;

create trigger community_comments_rate before insert on public.community_comments
  for each row execute function public.community_comments_rate();

-- ---------- Rules ----------
-- Everyone logged in reads every comment. You add comments as yourself and
-- delete only your own. There is no "edit": to fix a typo, delete and repost.
alter table public.community_comments enable row level security;

create policy "Everyone logged in reads comments" on public.community_comments
  for select to authenticated using (true);
create policy "Comment as me" on public.community_comments
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Delete my comments" on public.community_comments
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.community_comments from anon, authenticated;
grant select, delete on public.community_comments to authenticated;
-- Only these 3 can be sent. user_id comes from the login, created_at from
-- the clock, so nobody can backdate a comment or post as someone else.
grant insert (post_id, author_name, body) on public.community_comments to authenticated;

-- ---------- The count on each post ----------
-- Same idea as vote_count (task 5.2): a total kept by a trigger, so the list
-- can say "3 comments" without loading them. Not in the column grants, so
-- nobody can change it by hand.
alter table public.community_routines add column comment_count integer not null default 0 check (comment_count >= 0);

create or replace function public.community_comments_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.community_routines set comment_count = comment_count + 1 where id = new.post_id;
  else
    update public.community_routines set comment_count = greatest(comment_count - 1, 0) where id = old.post_id;
  end if;
  return null;
end;
$$;

create trigger community_comments_count after insert or delete on public.community_comments
  for each row execute function public.community_comments_count();
