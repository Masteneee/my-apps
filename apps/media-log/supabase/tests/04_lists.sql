-- Lists and the titles in them (list_items).
-- L1 = Ana's public list, L2 = Ana's PRIVATE list, L3 = Ben's public list.

set role authenticated;
select test_login('aaaaaaaa-0000-0000-0000-000000000001');
insert into lists (id, title, is_public) values
  ('c1000000-0000-0000-0000-000000000001', 'Sci-fi starter pack', true),
  ('c1000000-0000-0000-0000-000000000002', 'Guilty pleasures', false);
insert into list_items (list_id, media_item_id) values
  ('c1000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001'),
  ('c1000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000002');
select test_ok((select count(*) from lists) = 2 and (select count(*) from list_items) = 2,
  'Ana sees both of her lists and their titles, the private one too');
select test_blocked($$insert into lists (user_id, title) values ('bbbbbbbb-0000-0000-0000-000000000002', 'Fake list')$$,
  'Ana cannot make a list in Ben''s name');

select test_login('bbbbbbbb-0000-0000-0000-000000000002');
insert into lists (id, title) values ('c1000000-0000-0000-0000-000000000003', 'Ben picks');
insert into list_items (list_id, media_item_id) values
  ('c1000000-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-000000000003');
select test_ok((select count(*) from lists where user_id = 'aaaaaaaa-0000-0000-0000-000000000001') = 1,
  'Ben sees Ana''s public list but not her private one');
select test_ok((select count(*) from list_items where list_id = 'c1000000-0000-0000-0000-000000000001') = 1,
  'Ben can see the titles in Ana''s public list');
select test_ok((select count(*) from list_items where list_id = 'c1000000-0000-0000-0000-000000000002') = 0,
  'Ben cannot see the titles in Ana''s private list, even knowing its id');
select test_blocked($$update lists set title = 'hacked' where user_id = 'aaaaaaaa-0000-0000-0000-000000000001'$$,
  'Ben cannot rename Ana''s lists');
select test_blocked($$update lists set is_public = true where id = 'c1000000-0000-0000-0000-000000000002'$$,
  'Ben cannot make Ana''s private list public');
select test_blocked($$delete from lists where user_id = 'aaaaaaaa-0000-0000-0000-000000000001'$$,
  'Ben cannot delete Ana''s lists');
select test_blocked($$update lists set user_id = 'aaaaaaaa-0000-0000-0000-000000000001' where id = 'c1000000-0000-0000-0000-000000000003'$$,
  'Ben cannot hand his own list over to Ana');
select test_blocked($$insert into list_items (list_id, media_item_id) values ('c1000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000003')$$,
  'Ben cannot add a title to Ana''s list');
select test_blocked($$update list_items set note = 'hacked', position = 9 where list_id = 'c1000000-0000-0000-0000-000000000001'$$,
  'Ben cannot edit or reorder the titles in Ana''s list');
select test_blocked($$delete from list_items where list_id = 'c1000000-0000-0000-0000-000000000001'$$,
  'Ben cannot remove titles from Ana''s list');
select test_blocked($$update list_items set list_id = 'c1000000-0000-0000-0000-000000000001' where list_id = 'c1000000-0000-0000-0000-000000000003'$$,
  'Ben cannot move a title from his list into Ana''s list');
update list_items set note = 'Start here' where list_id = 'c1000000-0000-0000-0000-000000000003';
select test_ok((select note from list_items where list_id = 'c1000000-0000-0000-0000-000000000003') = 'Start here',
  'Ben can edit the titles in his own list');

reset role;
set role anon;
select test_login(null);
select test_ok((select count(*) from lists) = 2 and (select count(*) from list_items) = 2,
  'logged-out visitors see public lists and their titles, never private lists');
select test_blocked($$insert into lists (user_id, title) values ('aaaaaaaa-0000-0000-0000-000000000001', 'Fake')$$,
  'logged-out visitors cannot make a list');
select test_blocked($$update lists set title = 'hacked'$$,
  'logged-out visitors cannot rename any list');
select test_blocked($$delete from lists$$,
  'logged-out visitors cannot delete any list');
select test_blocked($$insert into list_items (list_id, media_item_id) values ('c1000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000002')$$,
  'logged-out visitors cannot add a title to a list');
select test_blocked($$update list_items set note = 'hacked'$$,
  'logged-out visitors cannot edit the titles in a list');
select test_blocked($$delete from list_items$$,
  'logged-out visitors cannot remove titles from a list');
