-- Tests for the December 2026 security review
-- (migration 20261219100000_security_review.sql): a hidden post takes its
-- comments with it, and nobody can comment on or upvote a hidden post.
-- Pretend people: Ada (8..., the admin), Ivy (9..., posts), Pat (a1..., comments)
-- and Max (b1..., another member who goes looking).

reset role;
insert into auth.users (id, email) values
  ('88888888-0000-0000-0000-000000000021', 'ada@test.co'),
  ('99999999-0000-0000-0000-000000000022', 'ivy@test.co'),
  ('a1a1a1a1-0000-0000-0000-000000000023', 'pat@test.co'),
  ('b1b1b1b1-0000-0000-0000-000000000024', 'max2@test.co');
insert into community_admins (user_id) values ('88888888-0000-0000-0000-000000000021');
insert into community_members (user_id) values
  ('88888888-0000-0000-0000-000000000021'),
  ('99999999-0000-0000-0000-000000000022'),
  ('a1a1a1a1-0000-0000-0000-000000000023'),
  ('b1b1b1b1-0000-0000-0000-000000000024');

-- Ivy shares a post, Pat replies to it (a normal, not-hidden comment).
set role authenticated;
select test_login('99999999-0000-0000-0000-000000000022');
insert into community_routines (source_id, title, author_name, routine)
values ('ivy1', 'Pills plan', 'Ivy', '{"exercises": []}');
select test_login('a1a1a1a1-0000-0000-0000-000000000023');
insert into community_comments (post_id, author_name, body)
select id, 'Pat', 'Where do I buy the pills?' from community_routines where source_id = 'ivy1';

-- The admin hides the post (not the comment).
select test_login('88888888-0000-0000-0000-000000000021');
select public.community_set_post_hidden((select id from community_routines where source_id = 'ivy1'), true);

-- Max knows the post's id (from a fork, or from before it was hidden).
reset role;
create temporary table hidden_post as select id from community_routines where source_id = 'ivy1';
grant select on hidden_post to authenticated;
set role authenticated;
select test_login('b1b1b1b1-0000-0000-0000-000000000024');

do $$ begin
  if (select count(*) from community_comments where post_id = (select id from hidden_post)) <> 0 then
    raise exception 'Max can read the comments of a hidden post';
  end if;
  raise notice 'ok - the comments of a hidden post disappear with it';
end $$;

do $$ begin
  insert into community_comments (post_id, author_name, body) select id, 'Max', 'still here' from hidden_post;
  raise exception 'Max commented on a hidden post';
exception when insufficient_privilege then
  raise notice 'ok - nobody can comment on a hidden post';
end $$;

do $$ begin
  insert into community_votes (post_id) select id from hidden_post;
  raise exception 'Max upvoted a hidden post';
exception when insufficient_privilege then
  raise notice 'ok - nobody can upvote a hidden post';
end $$;

-- Pat still sees (and can delete) their own comment; Ivy, the author, still
-- sees the comments under their hidden post; the admin sees everything.
select test_login('a1a1a1a1-0000-0000-0000-000000000023');
do $$ begin
  if (select count(*) from community_comments where author_name = 'Pat') <> 1 then
    raise exception 'Pat should still see their own comment';
  end if;
  raise notice 'ok - you always see your own comment';
end $$;
select test_login('99999999-0000-0000-0000-000000000022');
do $$ begin
  if (select count(*) from community_comments where post_id = (select id from hidden_post)) <> 1 then
    raise exception 'Ivy should still see the comments on their hidden post';
  end if;
  raise notice 'ok - the author of a hidden post still sees its comments';
end $$;
select test_login('88888888-0000-0000-0000-000000000021');
do $$ begin
  if (select count(*) from community_comments where post_id = (select id from hidden_post)) <> 1 then
    raise exception 'the admin should see the comments of a hidden post';
  end if;
  raise notice 'ok - admins still see the comments of a hidden post';
end $$;

-- Un-hiding brings everything back.
select public.community_set_post_hidden((select id from hidden_post), false);
select test_login('b1b1b1b1-0000-0000-0000-000000000024');
insert into community_votes (post_id) select id from hidden_post;
do $$ begin
  if (select count(*) from community_comments where post_id = (select id from hidden_post)) <> 1 then
    raise exception 'Max should see the comments again once the post is back';
  end if;
  raise notice 'ok - un-hiding a post brings back its comments and votes';
end $$;

reset role;
drop table hidden_post;
delete from auth.users where id in (
  '88888888-0000-0000-0000-000000000021', '99999999-0000-0000-0000-000000000022',
  'a1a1a1a1-0000-0000-0000-000000000023', 'b1b1b1b1-0000-0000-0000-000000000024');
