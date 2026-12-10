-- Rep Book (workout-app), task 5.4: public forks (lineage).
-- Run this AFTER 20261204240000_community_comments.sql, same project.
--
-- When you save a copy of a community routine, change it and share it, your
-- post remembers the one it came from (forked_from). The original shows how
-- many shared posts came from it (fork_count), with a link to them.

alter table public.community_routines
  add column forked_from uuid references public.community_routines (id) on delete set null,
  add column fork_count integer not null default 0 check (fork_count >= 0),
  -- A post can't be its own parent.
  add constraint community_routines_not_own_fork check (forked_from is null or forked_from <> id);

-- "Forks of this post" reads this index.
create index community_routines_forked_from_idx on public.community_routines (forked_from);

-- The app may send forked_from (when sharing a copy); fork_count stays
-- trigger-only, like vote_count and comment_count.
grant insert (forked_from) on public.community_routines to authenticated;
grant update (forked_from) on public.community_routines to authenticated;

-- Keeps fork_count right when a fork is shared, deleted, or re-pointed. If
-- the original is deleted, "on delete set null" clears forked_from on its
-- forks: they stay, they just stop pointing at it.
create or replace function public.community_forks_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op in ('UPDATE', 'DELETE') and old.forked_from is not null
     and (tg_op = 'DELETE' or new.forked_from is distinct from old.forked_from) then
    update public.community_routines set fork_count = greatest(fork_count - 1, 0) where id = old.forked_from;
  end if;
  if tg_op in ('INSERT', 'UPDATE') and new.forked_from is not null
     and (tg_op = 'INSERT' or new.forked_from is distinct from old.forked_from) then
    update public.community_routines set fork_count = fork_count + 1 where id = new.forked_from;
  end if;
  return null;
end;
$$;

create trigger community_forks_count after insert or update of forked_from or delete on public.community_routines
  for each row execute function public.community_forks_count();
