-- Private profiles (20261211000000) and the likes fix (20261219000000).
-- While Cleo is still public: she makes a public list, Ben likes her review,
-- Ana follows her, and Cleo likes Ana's review. Then Cleo goes private.

set role authenticated;
select test_login('cccccccc-0000-0000-0000-000000000003');
insert into lists (id, title) values ('c1000000-0000-0000-0000-000000000004', 'Cleo''s favourites');
insert into list_items (list_id, media_item_id) values
  ('c1000000-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-000000000002');
insert into review_likes (log_id) values ('f0000000-0000-0000-0000-0000000000a1');
select test_login('bbbbbbbb-0000-0000-0000-000000000002');
insert into review_likes (log_id) values ('f0000000-0000-0000-0000-0000000000c1');
select test_login('aaaaaaaa-0000-0000-0000-000000000001');
insert into follows (following_id) values ('cccccccc-0000-0000-0000-000000000003');

select test_blocked($$update profiles set is_private = true where id = 'cccccccc-0000-0000-0000-000000000003'$$,
  'Ana cannot switch Cleo''s profile to private (only Cleo can)');
select test_login('cccccccc-0000-0000-0000-000000000003');
update profiles set is_private = true where id = 'cccccccc-0000-0000-0000-000000000003';
select test_ok((select is_private from profiles where id = 'cccccccc-0000-0000-0000-000000000003'),
  'Cleo can switch her own profile to private');

-- Ben looks.
select test_login('bbbbbbbb-0000-0000-0000-000000000002');
select test_ok((select count(*) from logs where user_id = 'cccccccc-0000-0000-0000-000000000003') = 0,
  'once Cleo is private, Ben cannot see her logs, ratings or reviews');
select test_ok((select count(*) from lists where user_id = 'cccccccc-0000-0000-0000-000000000003') = 0,
  'once Cleo is private, Ben cannot see her lists, even the ones marked public');
select test_ok((select count(*) from list_items where list_id = 'c1000000-0000-0000-0000-000000000004') = 0,
  'Ben cannot see the titles in a private person''s list, even knowing its id');
select test_ok((select count(*) from review_likes where log_id = 'f0000000-0000-0000-0000-0000000000c1') = 1
           and (select user_id from review_likes where log_id = 'f0000000-0000-0000-0000-0000000000c1') = 'bbbbbbbb-0000-0000-0000-000000000002',
  'Ben still sees his own like on Cleo''s review (so he can remove it), and nobody else''s');
select test_blocked($$update profiles set is_private = false where id = 'cccccccc-0000-0000-0000-000000000003'$$,
  'Ben cannot switch Cleo back to public');
select test_blocked($$update logs set review_text = 'hacked' where id = 'f0000000-0000-0000-0000-0000000000c1'$$,
  'Ben cannot edit a private person''s log');

-- Ana follows Cleo, but following does not unlock anything.
select test_login('aaaaaaaa-0000-0000-0000-000000000001');
select test_ok((select count(*) from logs where user_id = 'cccccccc-0000-0000-0000-000000000003') = 0,
  'following Cleo does not unlock her private logs');
select test_ok((select count(*) from review_likes where log_id = 'f0000000-0000-0000-0000-0000000000c1') = 0,
  'Ana cannot see who liked Cleo''s private review');
select test_blocked($$insert into review_likes (log_id) values ('f0000000-0000-0000-0000-0000000000c1')$$,
  'Ana cannot like a private person''s review, even knowing its id');
select test_ok((select username from profiles where id = 'cccccccc-0000-0000-0000-000000000003') = 'cleo',
  'a private person''s profile (username) can still be found');

-- Cleo herself.
select test_login('cccccccc-0000-0000-0000-000000000003');
select test_ok((select count(*) from logs where user_id = 'cccccccc-0000-0000-0000-000000000003') = 1
           and (select count(*) from lists where user_id = 'cccccccc-0000-0000-0000-000000000003') = 1
           and (select count(*) from list_items where list_id = 'c1000000-0000-0000-0000-000000000004') = 1,
  'Cleo still sees all of her own logs, lists and list titles');
select test_ok((select count(*) from review_likes where log_id = 'f0000000-0000-0000-0000-0000000000c1') = 1,
  'Cleo still sees the likes on her own reviews');
select test_ok(public.can_see_user('cccccccc-0000-0000-0000-000000000003'),
  'can_see_user always says yes for your own account');

-- Logged-out visitors.
reset role;
set role anon;
select test_login(null);
select test_ok((select count(*) from logs where user_id = 'cccccccc-0000-0000-0000-000000000003') = 0
           and (select count(*) from lists where user_id = 'cccccccc-0000-0000-0000-000000000003') = 0
           and (select count(*) from list_items where list_id = 'c1000000-0000-0000-0000-000000000004') = 0
           and (select count(*) from review_likes where log_id = 'f0000000-0000-0000-0000-0000000000c1') = 0,
  'logged-out visitors see none of a private person''s logs, lists or review likes');
-- For a logged-out visitor can_see_user gives "null" (unknown) instead of
-- false for a private person, because auth.uid() is null. A policy treats
-- null like "no", so that is still safe; "is not true" checks exactly that.
select test_ok(public.can_see_user('cccccccc-0000-0000-0000-000000000003') is not true
           and public.can_see_user('aaaaaaaa-0000-0000-0000-000000000001'),
  'can_see_user says no for a private person and yes for a public one');

-- CURRENT BEHAVIOUR, kept on purpose for now (see the report: his choice).
-- 1) Who follows a private person stays public (chosen in 20261211000000).
select test_ok(exists (select 1 from follows where following_id = 'cccccccc-0000-0000-0000-000000000003'),
  'current behaviour: who follows a private person stays public');
-- 2) The likes a private person GIVES on public reviews stay visible.
select test_ok(exists (select 1 from review_likes where user_id = 'cccccccc-0000-0000-0000-000000000003'),
  'current behaviour: the likes a private person gives on public reviews stay visible');
