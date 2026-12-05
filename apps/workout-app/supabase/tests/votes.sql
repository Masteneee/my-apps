-- Task 5.2: tests for upvotes. Runs after community.sql and rls.sql
-- (alphabetical order), with its own pretend people, Eve (e...) and Finn (f...).

reset role;
insert into auth.users (id, email) values
  ('eeeeeeee-0000-0000-0000-000000000005', 'eve@test.co'),
  ('ffffffff-0000-0000-0000-000000000006', 'finn@test.co');
-- Since task 5.5 the community is members-only (18+ confirmed).
insert into community_members (user_id) values ('eeeeeeee-0000-0000-0000-000000000005'), ('ffffffff-0000-0000-0000-000000000006');

set role authenticated;
select test_login('eeeeeeee-0000-0000-0000-000000000005');
insert into community_routines (source_id, title, author_name, routine)
values ('e1', 'Eve''s legs', 'Eve', '{"exercises": []}');

-- Eve can't give herself votes by hand, on insert or on edit.
do $$ begin
  insert into community_routines (source_id, title, author_name, routine, vote_count)
  values ('e2', 'Fake popular', 'Eve', '{"exercises": []}', 9999);
  raise exception 'Eve created a post with 9999 votes';
exception when insufficient_privilege then
  raise notice 'ok - nobody can create a post with votes already on it';
end $$;

do $$ begin
  update community_routines set vote_count = 9999 where source_id = 'e1';
  raise exception 'Eve set her own vote count';
exception when insufficient_privilege then
  raise notice 'ok - nobody can change a vote count by hand';
end $$;

-- ---------- Finn votes ----------
select test_login('ffffffff-0000-0000-0000-000000000006');
insert into community_votes (post_id) select id from community_routines where source_id = 'e1';

do $$ begin
  if (select vote_count from community_routines where source_id = 'e1') <> 1 then
    raise exception 'the vote was not counted';
  end if;
  raise notice 'ok - Finn''s upvote is counted';
end $$;

do $$ begin
  insert into community_votes (post_id) select id from community_routines where source_id = 'e1';
  raise exception 'Finn voted twice for the same post';
exception when unique_violation then
  raise notice 'ok - one upvote per person per post';
end $$;

do $$ begin
  insert into community_votes (post_id, user_id)
  select id, 'eeeeeeee-0000-0000-0000-000000000005' from community_routines where source_id = 'e1';
  raise exception 'Finn voted in Eve''s name';
exception when insufficient_privilege then
  raise notice 'ok - nobody can vote in someone else''s name';
end $$;

-- ---------- Eve can't see who voted ----------
select test_login('eeeeeeee-0000-0000-0000-000000000005');
do $$
declare changed integer;
begin
  if (select count(*) from community_votes) <> 0 then raise exception 'Eve can see Finn''s vote'; end if;
  delete from community_votes;
  get diagnostics changed = row_count;
  if changed <> 0 then raise exception 'Eve deleted Finn''s vote'; end if;
  if (select vote_count from community_routines where source_id = 'e1') <> 1 then raise exception 'the total should stay 1'; end if;
  raise notice 'ok - votes are private, only the total is public';
end $$;

-- Editing the post keeps its votes. This is the exact shape of the app's
-- upsert (Supabase's "merge-duplicates" sets every column it was sent).
insert into community_routines (user_id, source_id, title, description, author_name, routine)
values ('eeeeeeee-0000-0000-0000-000000000005', 'e1', 'Eve''s legs v2', '', 'Eve', '{"exercises": []}')
on conflict (user_id, source_id) do update set
  user_id = excluded.user_id, source_id = excluded.source_id, title = excluded.title,
  description = excluded.description, author_name = excluded.author_name, routine = excluded.routine;
do $$ begin
  if (select vote_count from community_routines where source_id = 'e1') <> 1 then raise exception 'editing lost the votes'; end if;
  raise notice 'ok - editing a post keeps its votes';
end $$;

-- ---------- Taking a vote back ----------
select test_login('ffffffff-0000-0000-0000-000000000006');
delete from community_votes;
do $$ begin
  if (select vote_count from community_routines where source_id = 'e1') <> 0 then raise exception 'unvote was not counted'; end if;
  raise notice 'ok - taking a vote back lowers the total';
end $$;

-- A deleted account takes its votes with it.
insert into community_votes (post_id) select id from community_routines where source_id = 'e1';
reset role;
delete from auth.users where id = 'ffffffff-0000-0000-0000-000000000006';
do $$ begin
  if (select vote_count from community_routines where source_id = 'e1') <> 0 then
    raise exception 'a deleted account''s vote still counts';
  end if;
  raise notice 'ok - deleting an account removes its votes from the totals';
end $$;

-- ---------- Logged out ----------
set role anon;
select test_login(null);
do $$ begin
  perform count(*) from community_votes;
  raise exception 'logged-out visitors can read votes';
exception when insufficient_privilege then
  raise notice 'ok - logged-out visitors cannot read votes';
end $$;
reset role;
