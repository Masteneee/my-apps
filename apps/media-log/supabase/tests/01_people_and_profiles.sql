-- Media Log: real-database tests for the security rules (Dec 2026).
-- Run from the repo root:  tools/supabase-test/run.sh apps/media-log
--
-- The files in this folder run in name order on ONE database, so the later
-- files reuse the people and rows made here. Pretend people:
--   Ana  (aaaa...01)  a normal public profile
--   Ben  (bbbb...02)  another person who goes looking at Ana's things
--   Cleo (cccc...03)  switches her profile to private in 06_private_profiles.sql
--   Dan  (dddd...04)  deletes his account in 07_delete_account.sql
--   Eve  (eeee...05)  has a login but no profile

reset role;
insert into auth.users (id, email) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'ana@test.co'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'ben@test.co'),
  ('cccccccc-0000-0000-0000-000000000003', 'cleo@test.co'),
  ('dddddddd-0000-0000-0000-000000000004', 'dan@test.co'),
  ('eeeeeeee-0000-0000-0000-000000000005', 'eve@test.co');

-- Three small helpers so each check fits on a line or two. They are made by
-- the admin, but they run with the rights of whoever CALLS them, so the RLS
-- rules still apply to everything they do.

-- test_ok(true/false, sentence): prints "ok - sentence", or stops the run.
create function public.test_ok(passed boolean, sentence text) returns void
language plpgsql as $$
begin
  if passed is distinct from true then
    raise exception 'FAILED: %', sentence;
  end if;
  raise notice 'ok - %', sentence;
end $$;

-- test_rows('some sql'): runs it and says how many rows it changed.
-- "Refused" (a policy or a missing permission said no) counts as 0 rows.
create function public.test_rows(statement text) returns integer
language plpgsql as $$
declare changed integer;
begin
  execute statement;
  get diagnostics changed = row_count;
  return changed;
exception when insufficient_privilege then
  return 0;
end $$;

-- test_blocked('some sql', sentence): the sql must change nothing.
-- If it did change something, the error undoes the change and stops the run.
create function public.test_blocked(statement text, sentence text) returns void
language plpgsql as $$
begin
  perform public.test_ok(public.test_rows(statement) = 0, sentence);
end $$;

-- Everyone makes their own profile (the app does this right after sign-up).
set role authenticated;
select test_login('aaaaaaaa-0000-0000-0000-000000000001');
insert into profiles (id, username, display_name) values ('aaaaaaaa-0000-0000-0000-000000000001', 'ana', 'Ana');
select test_ok((select count(*) from profiles where username = 'ana') = 1,
  'Ana can create her own profile');
select test_blocked($$insert into profiles (id, username) values ('eeeeeeee-0000-0000-0000-000000000005', 'fake_eve')$$,
  'Ana cannot create a profile for someone else''s account');

select test_login('bbbbbbbb-0000-0000-0000-000000000002');
insert into profiles (id, username) values ('bbbbbbbb-0000-0000-0000-000000000002', 'ben');
select test_login('cccccccc-0000-0000-0000-000000000003');
insert into profiles (id, username) values ('cccccccc-0000-0000-0000-000000000003', 'cleo');
select test_login('dddddddd-0000-0000-0000-000000000004');
insert into profiles (id, username) values ('dddddddd-0000-0000-0000-000000000004', 'dan');

-- Ben goes after Ana's profile.
select test_login('bbbbbbbb-0000-0000-0000-000000000002');
select test_blocked($$update profiles set bio = 'hacked' where id = 'aaaaaaaa-0000-0000-0000-000000000001'$$,
  'Ben cannot edit Ana''s profile');
select test_blocked($$update profiles set id = 'eeeeeeee-0000-0000-0000-000000000005' where id = 'bbbbbbbb-0000-0000-0000-000000000002'$$,
  'Ben cannot move his profile onto another account''s id');
select test_blocked($$delete from profiles where id = 'aaaaaaaa-0000-0000-0000-000000000001'$$,
  'Ben cannot delete Ana''s profile');
select test_blocked($$delete from profiles where id = 'bbbbbbbb-0000-0000-0000-000000000002'$$,
  'nobody can delete a profile directly (only by deleting the whole account)');
update profiles set bio = 'Sci-fi fan' where id = 'bbbbbbbb-0000-0000-0000-000000000002';
select test_ok((select bio from profiles where id = 'bbbbbbbb-0000-0000-0000-000000000002') = 'Sci-fi fan',
  'Ben can edit his own profile');

-- Eve tries to take a username that is already used.
select test_login('eeeeeeee-0000-0000-0000-000000000005');
do $$ begin
  insert into profiles (id, username) values ('eeeeeeee-0000-0000-0000-000000000005', 'ana');
  raise exception 'Eve took the username "ana"';
exception when unique_violation then
  raise notice 'ok - two people can never have the same username';
end $$;

-- A profile picture link must be https (no "javascript:" tricks).
select test_login('aaaaaaaa-0000-0000-0000-000000000001');
do $$ begin
  update profiles set avatar_url = 'javascript:alert(1)' where id = 'aaaaaaaa-0000-0000-0000-000000000001';
  raise exception 'a javascript: avatar link was saved';
exception when check_violation then
  raise notice 'ok - a profile picture link must start with https://';
end $$;

-- Logged-out visitors.
reset role;
set role anon;
select test_login(null);
select test_ok((select count(*) from profiles) = 4,
  'logged-out visitors can read profiles (they are public /u/username pages)');
select test_blocked($$insert into profiles (id, username) values ('eeeeeeee-0000-0000-0000-000000000005', 'eve')$$,
  'logged-out visitors cannot create a profile');
select test_blocked($$update profiles set bio = 'hacked'$$,
  'logged-out visitors cannot edit any profile');
select test_blocked($$delete from profiles$$,
  'logged-out visitors cannot delete any profile');
