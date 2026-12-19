-- The shared catalog of titles (media_items). Since 20261211010000 only the
-- server, with the secret key (the "service_role"), may add titles. Everyone
-- may read them.

reset role;
set role service_role;
insert into media_items (id, type, source, source_id, title, year) values
  ('e0000000-0000-0000-0000-000000000001', 'movie', 'tmdb', '550', 'Fight Club', 1999),
  ('e0000000-0000-0000-0000-000000000002', 'anime', 'anilist', '1', 'Cowboy Bebop', 1998),
  ('e0000000-0000-0000-0000-000000000003', 'book', 'openlibrary', 'OL893415W', 'Dune', 1965);
select test_ok((select count(*) from media_items) = 3,
  'the server (secret key) can add titles to the shared catalog');

reset role;
set role authenticated;
select test_login('aaaaaaaa-0000-0000-0000-000000000001');
select test_ok((select count(*) from media_items) = 3,
  'logged-in people can read every title');
select test_blocked($$insert into media_items (type, source, source_id, title) values ('movie', 'tmdb', '1', 'Fake title')$$,
  'a logged-in person cannot add a title directly (only the server can, after checking it)');
select test_blocked($$update media_items set title = 'Hacked', cover_url = 'https://evil.example/x.png'$$,
  'a logged-in person cannot change a shared title or its cover');
select test_blocked($$delete from media_items$$,
  'a logged-in person cannot delete a shared title');

reset role;
set role anon;
select test_login(null);
select test_ok((select count(*) from media_items) = 3,
  'logged-out visitors can read every title');
select test_blocked($$insert into media_items (type, source, source_id, title) values ('movie', 'tmdb', '2', 'Fake title')$$,
  'logged-out visitors cannot add a title');
select test_blocked($$update media_items set title = 'Hacked'$$,
  'logged-out visitors cannot change a title');
select test_blocked($$delete from media_items$$,
  'logged-out visitors cannot delete a title');
