-- Task 5.4: tests for public forks. Its own pretend people: Ivy (3...) and
-- Jo (4...). Runs between community.sql and rls.sql (alphabetical order).

reset role;
insert into auth.users (id, email) values
  ('33333333-0000-0000-0000-000000000009', 'ivy@test.co'),
  ('44444444-0000-0000-0000-000000000010', 'jo@test.co');
-- Since task 5.5 the community is members-only (18+ confirmed).
insert into community_members (user_id) values ('33333333-0000-0000-0000-000000000009'), ('44444444-0000-0000-0000-000000000010');

set role authenticated;
select test_login('33333333-0000-0000-0000-000000000009');
insert into community_routines (source_id, title, author_name, routine)
values ('i1', 'Ivy''s 3-day plan', 'Ivy', '{"exercises": []}');

-- ---------- Jo shares a fork ----------
select test_login('44444444-0000-0000-0000-000000000010');
insert into community_routines (source_id, title, author_name, routine, forked_from)
select 'j1', 'Ivy''s plan, with more legs', 'Jo', '{"exercises": []}', id from community_routines where source_id = 'i1';

do $$ begin
  if (select fork_count from community_routines where source_id = 'i1') <> 1 then raise exception 'the fork was not counted'; end if;
  raise notice 'ok - sharing a fork counts on the original';
end $$;

-- Sharing the same fork again (the app's upsert) doesn't count twice.
insert into community_routines (user_id, source_id, title, description, author_name, routine, forked_from)
select '44444444-0000-0000-0000-000000000010', 'j1', 'Jo''s legs v2', '', 'Jo', '{"exercises": []}', id
from community_routines where source_id = 'i1'
on conflict (user_id, source_id) do update set
  user_id = excluded.user_id, source_id = excluded.source_id, title = excluded.title, description = excluded.description,
  author_name = excluded.author_name, routine = excluded.routine, forked_from = excluded.forked_from;
do $$ begin
  if (select fork_count from community_routines where source_id = 'i1') <> 1 then raise exception 'sharing again counted twice'; end if;
  raise notice 'ok - updating a fork does not count it twice';
end $$;

do $$ begin
  update community_routines set fork_count = 100;
  raise exception 'someone set fork_count by hand';
exception when insufficient_privilege then
  raise notice 'ok - nobody can change a fork count by hand';
end $$;

do $$ begin
  update community_routines set forked_from = id where source_id = 'j1';
  raise exception 'a post became its own fork';
exception when check_violation then
  raise notice 'ok - a post cannot be its own fork';
end $$;

do $$ begin
  insert into community_routines (source_id, title, author_name, routine, forked_from)
  values ('j2', 'Fork of nothing', 'Jo', '{"exercises": []}', '00000000-0000-0000-0000-000000000000');
  raise exception 'a fork of a post that does not exist was accepted';
exception when foreign_key_violation then
  raise notice 'ok - forks must point at a real post';
end $$;

-- ---------- Jo unshares the fork ----------
delete from community_routines where source_id = 'j1';
do $$ begin
  if (select fork_count from community_routines where source_id = 'i1') <> 0 then raise exception 'unsharing the fork did not lower the count'; end if;
  raise notice 'ok - unsharing a fork lowers the count';
end $$;

-- ---------- Ivy deletes the original: the fork stays ----------
insert into community_routines (source_id, title, author_name, routine, forked_from)
select 'j3', 'Another fork', 'Jo', '{"exercises": []}', id from community_routines where source_id = 'i1';
select test_login('33333333-0000-0000-0000-000000000009');
delete from community_routines where source_id = 'i1';
do $$ begin
  if not exists (select 1 from community_routines where source_id = 'j3' and forked_from is null) then
    raise exception 'Jo''s fork should stay, without its link';
  end if;
  raise notice 'ok - deleting an original keeps its forks (the link just goes away)';
end $$;

reset role;
delete from auth.users where id in ('33333333-0000-0000-0000-000000000009', '44444444-0000-0000-0000-000000000010');
