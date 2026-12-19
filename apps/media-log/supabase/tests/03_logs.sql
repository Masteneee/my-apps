-- Logs (the diary: what you watched/read/played, rating, review).
-- Log ids: a1 = Ana's review of Fight Club, a2 = Ana's "planned" (no review),
-- b1 = Ben's review, c1 = Cleo's review, d1 = Dan's review.

set role authenticated;
select test_login('aaaaaaaa-0000-0000-0000-000000000001');
insert into logs (id, media_item_id, rating, review_text) values
  ('f0000000-0000-0000-0000-0000000000a1', 'e0000000-0000-0000-0000-000000000001', 4.5, 'Still great.');
insert into logs (id, media_item_id, status) values
  ('f0000000-0000-0000-0000-0000000000a2', 'e0000000-0000-0000-0000-000000000002', 'planned');
select test_ok((select user_id from logs where id = 'f0000000-0000-0000-0000-0000000000a1') = 'aaaaaaaa-0000-0000-0000-000000000001',
  'a new log is saved in your own name without having to say who you are');
select test_blocked($$insert into logs (user_id, media_item_id) values ('bbbbbbbb-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000001')$$,
  'Ana cannot write a log in Ben''s name');

select test_login('bbbbbbbb-0000-0000-0000-000000000002');
insert into logs (id, media_item_id, rating, review_text) values
  ('f0000000-0000-0000-0000-0000000000b1', 'e0000000-0000-0000-0000-000000000002', 5, 'Best anime ever.');
select test_login('cccccccc-0000-0000-0000-000000000003');
insert into logs (id, media_item_id, rating, review_text) values
  ('f0000000-0000-0000-0000-0000000000c1', 'e0000000-0000-0000-0000-000000000001', 2, 'Not for me.');
select test_login('dddddddd-0000-0000-0000-000000000004');
insert into logs (id, media_item_id, rating, review_text) values
  ('f0000000-0000-0000-0000-0000000000d1', 'e0000000-0000-0000-0000-000000000003', 4, 'Long but worth it.');

select test_login('bbbbbbbb-0000-0000-0000-000000000002');
select test_ok((select count(*) from logs) = 5,
  'Ben can read everyone''s logs while their profiles are public (diaries are public)');
select test_blocked($$update logs set review_text = 'hacked' where id = 'f0000000-0000-0000-0000-0000000000a1'$$,
  'Ben cannot edit Ana''s log');
select test_blocked($$delete from logs where id = 'f0000000-0000-0000-0000-0000000000a1'$$,
  'Ben cannot delete Ana''s log');
select test_blocked($$update logs set user_id = 'aaaaaaaa-0000-0000-0000-000000000001' where id = 'f0000000-0000-0000-0000-0000000000b1'$$,
  'Ben cannot hand his own log over to Ana (an edit cannot change the owner)');
update logs set rating = 4 where id = 'f0000000-0000-0000-0000-0000000000b1';
select test_ok((select rating from logs where id = 'f0000000-0000-0000-0000-0000000000b1') = 4,
  'Ben can edit his own log');

reset role;
set role anon;
select test_login(null);
select test_ok((select count(*) from logs) = 5,
  'logged-out visitors can read the logs of public profiles');
select test_blocked($$insert into logs (user_id, media_item_id) values ('aaaaaaaa-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000003')$$,
  'logged-out visitors cannot write a log');
select test_blocked($$update logs set rating = 0.5$$,
  'logged-out visitors cannot edit any log');
select test_blocked($$delete from logs$$,
  'logged-out visitors cannot delete any log');
