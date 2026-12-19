-- "Delete my account" (delete_my_account) and the admin-rights functions.
-- Dan gets one of everything, other people interact with him, then he deletes
-- his account. Everything of his must go, and nothing of anyone else's.

set role authenticated;
select test_login('dddddddd-0000-0000-0000-000000000004');
insert into lists (id, title) values ('c1000000-0000-0000-0000-000000000005', 'Dan''s list');
insert into list_items (list_id, media_item_id) values
  ('c1000000-0000-0000-0000-000000000005', 'e0000000-0000-0000-0000-000000000001');
insert into follows (following_id) values ('aaaaaaaa-0000-0000-0000-000000000001');
insert into review_likes (log_id) values ('f0000000-0000-0000-0000-0000000000a1');
select test_login('aaaaaaaa-0000-0000-0000-000000000001');
insert into follows (following_id) values ('dddddddd-0000-0000-0000-000000000004');
insert into review_likes (log_id) values ('f0000000-0000-0000-0000-0000000000d1');

-- Count everything as the admin (no RLS), split into "Dan's" and "everyone else's".
reset role;
create temporary table counts_before as
select
  (select count(*) from auth.users where id <> 'dddddddd-0000-0000-0000-000000000004') as users,
  (select count(*) from profiles where id <> 'dddddddd-0000-0000-0000-000000000004') as profiles,
  (select count(*) from logs where user_id <> 'dddddddd-0000-0000-0000-000000000004') as logs,
  (select count(*) from lists where user_id <> 'dddddddd-0000-0000-0000-000000000004') as lists,
  (select count(*) from list_items i join lists l on l.id = i.list_id
     where l.user_id <> 'dddddddd-0000-0000-0000-000000000004') as list_items,
  (select count(*) from follows
     where 'dddddddd-0000-0000-0000-000000000004' not in (follower_id, following_id)) as follows,
  (select count(*) from review_likes r join logs g on g.id = r.log_id
     where 'dddddddd-0000-0000-0000-000000000004' not in (r.user_id, g.user_id)) as likes,
  (select count(*) from media_items) as media_items;
select test_ok(
  (select count(*) from logs where user_id = 'dddddddd-0000-0000-0000-000000000004') = 1
  and (select count(*) from lists where user_id = 'dddddddd-0000-0000-0000-000000000004') = 1
  and (select count(*) from follows where 'dddddddd-0000-0000-0000-000000000004' in (follower_id, following_id)) = 2
  and (select count(*) from review_likes where user_id = 'dddddddd-0000-0000-0000-000000000004'
         or log_id = 'f0000000-0000-0000-0000-0000000000d1') = 2,
  'before: Dan has a log, a list, follows both ways and likes both ways');

-- Checks on the function itself.
select test_ok((select pronargs from pg_proc where proname = 'delete_my_account') = 0,
  'delete_my_account takes no account id, so it can only ever delete the caller');
select test_ok(
  (select array_agg(p.proname::text order by p.proname) from pg_proc p
     join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prosecdef) = array['delete_my_account'],
  'delete_my_account is the only function here that runs with admin rights');
select test_ok(
  (select bool_and(coalesce(array_to_string(p.proconfig, ','), '') like '%search_path=%') from pg_proc p
     join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname in ('delete_my_account', 'can_see_user')),
  'the app''s functions pin their search_path (no fake-table tricks)');
select test_ok(
  not exists (select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
              where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
  'every table in the app has Row Level Security turned on');

set role anon;
select test_login(null);
do $$ begin
  perform public.delete_my_account();
  raise exception 'a logged-out visitor could call delete_my_account';
exception when insufficient_privilege then
  raise notice 'ok - logged-out visitors cannot call delete_my_account';
end $$;

reset role;
set role authenticated;
select test_login(null);
do $$ begin
  perform public.delete_my_account();
  raise exception 'delete_my_account ran without anyone logged in';
exception when raise_exception then
  if sqlerrm not like 'You need to be logged in%' then raise; end if;
  raise notice 'ok - delete_my_account refuses when nobody is logged in';
end $$;

-- Dan deletes his account.
select test_login('dddddddd-0000-0000-0000-000000000004');
select public.delete_my_account();

reset role;
select test_ok(
  not exists (select 1 from auth.users where id = 'dddddddd-0000-0000-0000-000000000004')
  and not exists (select 1 from profiles where id = 'dddddddd-0000-0000-0000-000000000004')
  and not exists (select 1 from logs where user_id = 'dddddddd-0000-0000-0000-000000000004')
  and not exists (select 1 from lists where user_id = 'dddddddd-0000-0000-0000-000000000004')
  and not exists (select 1 from list_items where list_id = 'c1000000-0000-0000-0000-000000000005')
  and not exists (select 1 from follows where 'dddddddd-0000-0000-0000-000000000004' in (follower_id, following_id))
  and not exists (select 1 from review_likes where user_id = 'dddddddd-0000-0000-0000-000000000004'
                    or log_id = 'f0000000-0000-0000-0000-0000000000d1'),
  'delete_my_account removed Dan''s login, profile, logs, lists, follows and likes (and the likes on his reviews)');
select test_ok(
  (select users from counts_before) = (select count(*) from auth.users)
  and (select profiles from counts_before) = (select count(*) from profiles)
  and (select logs from counts_before) = (select count(*) from logs)
  and (select lists from counts_before) = (select count(*) from lists)
  and (select list_items from counts_before) = (select count(*) from list_items)
  and (select follows from counts_before) = (select count(*) from follows)
  and (select likes from counts_before) = (select count(*) from review_likes)
  and (select media_items from counts_before) = (select count(*) from media_items),
  'delete_my_account left everyone else''s data, and the shared titles, untouched');
