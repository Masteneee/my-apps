-- Follows (who follows whom) and review likes.

set role authenticated;
select test_login('bbbbbbbb-0000-0000-0000-000000000002');
insert into follows (following_id) values ('aaaaaaaa-0000-0000-0000-000000000001');
select test_ok(exists (select 1 from follows where follower_id = 'bbbbbbbb-0000-0000-0000-000000000002'
                                              and following_id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  'Ben can follow Ana');
select test_blocked($$insert into follows (follower_id, following_id) values ('aaaaaaaa-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000003')$$,
  'Ben cannot make Ana follow someone');
select test_ok(test_rows($$delete from follows where following_id = 'aaaaaaaa-0000-0000-0000-000000000001'$$) = 1,
  'Ben can unfollow Ana');
insert into follows (following_id) values ('aaaaaaaa-0000-0000-0000-000000000001');
do $$ begin
  insert into follows (following_id) values ('bbbbbbbb-0000-0000-0000-000000000002');
  raise exception 'Ben followed himself';
exception when check_violation then
  raise notice 'ok - nobody can follow themselves';
end $$;

select test_login('aaaaaaaa-0000-0000-0000-000000000001');
select test_blocked($$delete from follows where follower_id = 'bbbbbbbb-0000-0000-0000-000000000002'$$,
  'Ana cannot delete Ben''s follow (only Ben can unfollow)');
select test_blocked($$update follows set follower_id = 'aaaaaaaa-0000-0000-0000-000000000001', following_id = 'bbbbbbbb-0000-0000-0000-000000000002'$$,
  'nobody can edit a follow (you unfollow and follow again instead)');

-- Likes. a1 = Ana's review, a2 = Ana's log WITHOUT a review, b1 = Ben's review.
select test_login('bbbbbbbb-0000-0000-0000-000000000002');
insert into review_likes (log_id) values ('f0000000-0000-0000-0000-0000000000a1');
select test_ok((select count(*) from review_likes where log_id = 'f0000000-0000-0000-0000-0000000000a1') = 1,
  'Ben can like Ana''s review');
select test_blocked($$insert into review_likes (user_id, log_id) values ('aaaaaaaa-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-0000000000b1')$$,
  'Ben cannot add a like in Ana''s name');
select test_blocked($$insert into review_likes (log_id) values ('f0000000-0000-0000-0000-0000000000b1')$$,
  'Ben cannot like his own review');
select test_blocked($$insert into review_likes (log_id) values ('f0000000-0000-0000-0000-0000000000a2')$$,
  'nobody can like a log that has no review');
select test_ok(test_rows($$delete from review_likes where log_id = 'f0000000-0000-0000-0000-0000000000a1'$$) = 1,
  'Ben can take his like back');
insert into review_likes (log_id) values ('f0000000-0000-0000-0000-0000000000a1');

select test_login('aaaaaaaa-0000-0000-0000-000000000001');
select test_blocked($$delete from review_likes where user_id = 'bbbbbbbb-0000-0000-0000-000000000002'$$,
  'Ana cannot remove Ben''s like');
select test_blocked($$update review_likes set user_id = 'aaaaaaaa-0000-0000-0000-000000000001'$$,
  'nobody can edit a like (it can only be added or removed)');

reset role;
set role anon;
select test_login(null);
select test_ok((select count(*) from follows) = 1 and (select count(*) from review_likes) = 1,
  'logged-out visitors can see follows and the likes on public reviews');
select test_blocked($$insert into follows (follower_id, following_id) values ('aaaaaaaa-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000002')$$,
  'logged-out visitors cannot follow anyone');
select test_blocked($$delete from follows$$,
  'logged-out visitors cannot remove a follow');
select test_blocked($$insert into review_likes (user_id, log_id) values ('aaaaaaaa-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-0000000000b1')$$,
  'logged-out visitors cannot like a review');
select test_blocked($$delete from review_likes$$,
  'logged-out visitors cannot remove a like');
