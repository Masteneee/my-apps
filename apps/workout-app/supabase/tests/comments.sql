-- Task 5.3: tests for comments. Files run in alphabetical order, so this one
-- runs first. Its own pretend people: Gus (1...) and Hana (2...).

reset role;
insert into auth.users (id, email) values
  ('11111111-0000-0000-0000-000000000007', 'gus@test.co'),
  ('22222222-0000-0000-0000-000000000008', 'hana@test.co');
-- Since task 5.5 the community is members-only (18+ confirmed).
insert into community_members (user_id) values ('11111111-0000-0000-0000-000000000007'), ('22222222-0000-0000-0000-000000000008');

set role authenticated;
select test_login('11111111-0000-0000-0000-000000000007');
insert into community_routines (source_id, title, author_name, routine)
values ('g1', 'Gus''s upper body', 'Gus', '{"exercises": []}');

-- ---------- Hana comments ----------
select test_login('22222222-0000-0000-0000-000000000008');
insert into community_comments (post_id, author_name, body)
select id, 'Hana', 'Tried it today, loved the rows.' from community_routines where source_id = 'g1';

do $$ begin
  if (select user_id from community_comments) <> '22222222-0000-0000-0000-000000000008' then
    raise exception 'user_id should be Hana automatically';
  end if;
  if (select comment_count from community_routines where source_id = 'g1') <> 1 then
    raise exception 'the comment was not counted';
  end if;
  raise notice 'ok - Hana can comment, and the post counts it';
end $$;

do $$ begin
  insert into community_comments (post_id, user_id, author_name, body)
  select id, '11111111-0000-0000-0000-000000000007', 'Gus', 'I am Gus (not really)' from community_routines where source_id = 'g1';
  raise exception 'Hana commented in Gus''s name';
exception when insufficient_privilege then
  raise notice 'ok - nobody can comment as someone else';
end $$;

do $$ begin
  insert into community_comments (post_id, author_name, body, created_at)
  select id, 'Hana', 'From the past', '2020-01-01' from community_routines where source_id = 'g1';
  raise exception 'Hana backdated a comment';
exception when insufficient_privilege then
  raise notice 'ok - nobody can choose a comment''s date';
end $$;

do $$ begin
  insert into community_comments (post_id, author_name, body)
  select id, 'Hana', '   ' from community_routines where source_id = 'g1';
  raise exception 'a blank comment was accepted';
exception when check_violation then
  raise notice 'ok - blank comments are refused';
end $$;

do $$ begin
  insert into community_comments (post_id, author_name, body)
  select id, 'Hana', repeat('x', 501) from community_routines where source_id = 'g1';
  raise exception 'a 501-character comment was accepted';
exception when check_violation then
  raise notice 'ok - comments over 500 characters are refused';
end $$;

do $$ begin
  update community_routines set comment_count = 50;
  raise exception 'someone changed comment_count by hand';
exception when insufficient_privilege then
  raise notice 'ok - nobody can change a comment count by hand';
end $$;

-- ---------- Gus reads it but can't delete it ----------
select test_login('11111111-0000-0000-0000-000000000007');
do $$
declare changed integer;
begin
  if (select count(*) from community_comments) <> 1 then raise exception 'Gus should see Hana''s comment'; end if;
  delete from community_comments;
  get diagnostics changed = row_count;
  if changed <> 0 then raise exception 'Gus deleted Hana''s comment'; end if;
  update community_comments set body = 'edited by Gus';
  raise exception 'Gus edited Hana''s comment';
exception when insufficient_privilege then
  raise notice 'ok - Gus can read Hana''s comment but not change or delete it';
end $$;

-- ---------- Spam limit ----------
select test_login('22222222-0000-0000-0000-000000000008');
insert into community_comments (post_id, author_name, body)
select id, 'Hana', 'Comment ' || n from community_routines, generate_series(2, 10) as n where source_id = 'g1';
do $$ begin
  insert into community_comments (post_id, author_name, body)
  select id, 'Hana', 'One too many' from community_routines where source_id = 'g1';
  raise exception 'the 11th comment in 10 minutes was accepted';
exception when raise_exception then
  if sqlerrm not like 'Too many comments%' then raise; end if;
  raise notice 'ok - more than 10 comments in 10 minutes is refused';
end $$;

-- ---------- Hana deletes her own ----------
delete from community_comments where body = 'Comment 10';
do $$ begin
  if (select comment_count from community_routines where source_id = 'g1') <> 9 then
    raise exception 'deleting did not lower the count';
  end if;
  raise notice 'ok - Hana can delete her own comment, and the count follows';
end $$;

-- ---------- Logged out ----------
reset role;
set role anon;
select test_login(null);
do $$ begin
  perform count(*) from community_comments;
  raise exception 'logged-out visitors can read comments';
exception when insufficient_privilege then
  raise notice 'ok - logged-out visitors cannot read comments';
end $$;

-- ---------- Deleting the post deletes its comments ----------
reset role;
delete from community_routines where source_id = 'g1';
do $$ begin
  if exists (select 1 from community_comments) then raise exception 'comments survived their post'; end if;
  raise notice 'ok - deleting a post deletes its comments';
end $$;
reset role;
