-- Task 5.1: tests for the community table's security rules.
-- Run from the repo root:  tools/supabase-test/run.sh apps/workout-app
-- Files in supabase/tests run in alphabetical order, so this one runs before
-- rls.sql: it uses its own pretend people, Cleo (c...) and Dan (d...).

reset role;
insert into auth.users (id, email) values
  ('cccccccc-0000-0000-0000-000000000003', 'cleo@test.co'),
  ('dddddddd-0000-0000-0000-000000000004', 'dan@test.co');
-- Since task 5.5 the community is members-only (18+ confirmed).
insert into community_members (user_id) values ('cccccccc-0000-0000-0000-000000000003'), ('dddddddd-0000-0000-0000-000000000004');

-- ---------- Cleo shares a routine ----------
set role authenticated;
select test_login('cccccccc-0000-0000-0000-000000000003');

-- Sending your own date (to stay on top of "New" forever) is refused: since
-- task 5.2 the app may only send the columns it really uses.
do $$ begin
  insert into community_routines (source_id, title, author_name, routine, created_at)
  values ('r1', 'Push day for beginners', 'Cleo', '{"name": "Push", "exercises": []}', '2030-01-01');
  raise exception 'Cleo picked her own created_at';
exception when insufficient_privilege then
  raise notice 'ok - Cleo cannot choose the date of her post';
end $$;

insert into community_routines (source_id, title, author_name, routine)
values ('r1', 'Push day for beginners', 'Cleo', '{"name": "Push", "exercises": []}');

do $$ begin
  if (select user_id from community_routines where source_id = 'r1') <> 'cccccccc-0000-0000-0000-000000000003' then
    raise exception 'user_id should be Cleo automatically';
  end if;
  if (select created_at from community_routines where source_id = 'r1') > now() + interval '1 minute' then
    raise exception 'the date should come from the database';
  end if;
  raise notice 'ok - Cleo can share, and the date comes from the database';
end $$;

-- Sharing the same routine again updates the post (the app's upsert).
insert into community_routines (user_id, source_id, title, author_name, routine)
values ('cccccccc-0000-0000-0000-000000000003', 'r1', 'Push day v2', 'Cleo', '{"name": "Push", "exercises": []}')
on conflict (user_id, source_id) do update set title = excluded.title;
do $$ begin
  if (select count(*) from community_routines) <> 1 then raise exception 'sharing again made a second post'; end if;
  if (select title from community_routines) <> 'Push day v2' then raise exception 'the post was not updated'; end if;
  raise notice 'ok - sharing again updates the same post';
end $$;

-- ---------- Dan reads it, but can't change it ----------
select test_login('dddddddd-0000-0000-0000-000000000004');

do $$
declare changed integer;
begin
  if (select count(*) from community_routines) <> 1 then raise exception 'Dan should see Cleo''s post'; end if;
  update community_routines set title = 'hacked';
  get diagnostics changed = row_count;
  if changed <> 0 then raise exception 'Dan edited Cleo''s post'; end if;
  delete from community_routines;
  get diagnostics changed = row_count;
  if changed <> 0 then raise exception 'Dan deleted Cleo''s post'; end if;
  raise notice 'ok - Dan can read Cleo''s post but not edit or delete it';
end $$;

do $$ begin
  insert into community_routines (user_id, source_id, title, author_name, routine)
  values ('cccccccc-0000-0000-0000-000000000003', 'r9', 'Fake', 'Cleo', '{"exercises": []}');
  raise exception 'Dan posted in Cleo''s name';
exception when insufficient_privilege then
  raise notice 'ok - Dan cannot post as Cleo';
end $$;

-- ---------- Shape checks ----------
do $$ begin
  insert into community_routines (source_id, title, author_name, routine) values ('r2', '   ', 'Dan', '{"exercises": []}');
  raise exception 'a blank title was accepted';
exception when check_violation then
  raise notice 'ok - blank titles are refused';
end $$;

do $$ begin
  insert into community_routines (source_id, title, author_name, routine) values ('r2', 'Legs', 'dan@test.co', '{"exercises": []}');
  raise exception 'an email as the shown name was accepted';
exception when check_violation then
  raise notice 'ok - an email address cannot be the shown name';
end $$;

do $$ begin
  insert into community_routines (source_id, title, author_name, routine) values ('r2', 'Legs', 'Dan', '[1, 2]');
  raise exception 'a JSON list was accepted as a routine';
exception when check_violation then
  raise notice 'ok - the routine must be an object with an exercises list';
end $$;

do $$ begin
  insert into community_routines (source_id, title, author_name, routine)
  values ('r2', 'Legs', 'Dan', jsonb_build_object('exercises', '[]'::jsonb, 'name', repeat('x', 25000)));
  raise exception 'a 25 KB routine was accepted';
exception when check_violation then
  raise notice 'ok - posts over 20 KB are refused';
end $$;

-- ---------- 50 posts per account ----------
insert into community_routines (source_id, title, author_name, routine)
select 'cap' || n, 'Post ' || n, 'Dan', '{"exercises": []}' from generate_series(1, 50) as n;

do $$ begin
  insert into community_routines (source_id, title, author_name, routine) values ('cap51', 'One too many', 'Dan', '{"exercises": []}');
  raise exception 'the 51st post was accepted';
exception when raise_exception then
  if sqlerrm not like 'Too many shared routines%' then raise; end if;
  raise notice 'ok - the 51st post is refused';
end $$;

insert into community_routines (user_id, source_id, title, author_name, routine)
values ('dddddddd-0000-0000-0000-000000000004', 'cap1', 'Post 1, edited', 'Dan', '{"exercises": []}')
on conflict (user_id, source_id) do update set title = excluded.title;
do $$ begin
  if (select title from community_routines where source_id = 'cap1') <> 'Post 1, edited' then
    raise exception 'a full account could not edit its post';
  end if;
  raise notice 'ok - a full account can still edit its posts';
end $$;

-- ---------- Logged out ----------
reset role;
set role anon;
select test_login(null);
do $$ begin
  perform count(*) from community_routines;
  raise exception 'logged-out visitors can read the posts';
exception when insufficient_privilege then
  raise notice 'ok - logged-out visitors cannot read posts';
end $$;

-- ---------- Deleting an account deletes its posts ----------
reset role;
delete from auth.users where id = 'cccccccc-0000-0000-0000-000000000003';
do $$ begin
  if exists (select 1 from community_routines where user_id = 'cccccccc-0000-0000-0000-000000000003') then
    raise exception 'Cleo''s posts survived her account being deleted';
  end if;
  raise notice 'ok - deleting an account deletes its posts';
end $$;
reset role;
