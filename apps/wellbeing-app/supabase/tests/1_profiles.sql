-- Real-database tests for the profiles rules (added 2026-12-19).
-- Run from the repo root:  tools/supabase-test/run.sh apps/wellbeing-app
-- Files run in alphabetical order and share one database, so each file
-- uses its own pretend people. Here: Ana (a...), Ben (b...) and Cleo (c...).

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'ana@test.co'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'ben@test.co'),
  ('cccccccc-0000-0000-0000-000000000003', 'cleo@test.co');

set role authenticated;
select test_login('aaaaaaaa-0000-0000-0000-000000000001');
insert into profiles (id, username, display_name, bio) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'ana', 'Ana', 'I like running');

do $$ begin
  if (select count(*) from profiles) <> 1 then raise exception 'Ana should see her profile'; end if;
  raise notice 'ok - Ana can create her own profile';
end $$;

do $$ begin
  insert into profiles (id, username) values ('bbbbbbbb-0000-0000-0000-000000000002', 'fakeben');
  raise exception 'Ana created a profile for Ben';
exception when insufficient_privilege then
  raise notice 'ok - Ana cannot create a profile for someone else';
end $$;

select test_login('bbbbbbbb-0000-0000-0000-000000000002');
insert into profiles (id, username, display_name) values ('bbbbbbbb-0000-0000-0000-000000000002', 'ben', 'Ben');

do $$ begin
  if (select username from profiles where id = 'aaaaaaaa-0000-0000-0000-000000000001') <> 'ana' then
    raise exception 'Ben should find Ana by username';
  end if;
  raise notice 'ok - a logged-in user can find another person by username (to add them as a friend)';
end $$;

do $$
declare changed integer;
begin
  update profiles set display_name = 'hacked' where id = 'aaaaaaaa-0000-0000-0000-000000000001';
  get diagnostics changed = row_count;
  if changed <> 0 then raise exception 'Ben edited Ana''s profile'; end if;
  delete from profiles where id = 'aaaaaaaa-0000-0000-0000-000000000001';
  get diagnostics changed = row_count;
  if changed <> 0 then raise exception 'Ben deleted Ana''s profile'; end if;
  raise notice 'ok - Ben cannot edit or delete Ana''s profile';
end $$;

do $$
declare changed integer;
begin
  delete from profiles where id = 'bbbbbbbb-0000-0000-0000-000000000002';
  get diagnostics changed = row_count;
  if changed <> 0 then raise exception 'Ben deleted his own profile row directly'; end if;
  raise notice 'ok - a profile cannot be deleted on its own (only with the whole account)';
end $$;

do $$ begin
  update profiles set id = 'cccccccc-0000-0000-0000-000000000003' where id = 'bbbbbbbb-0000-0000-0000-000000000002';
  raise exception 'Ben moved his profile onto Cleo''s account';
exception when insufficient_privilege then
  raise notice 'ok - Ben cannot move his profile onto someone else''s account';
end $$;

do $$ begin
  update profiles set display_name = 'Benny' where id = 'bbbbbbbb-0000-0000-0000-000000000002';
  if (select display_name from profiles where id = 'bbbbbbbb-0000-0000-0000-000000000002') <> 'Benny' then
    raise exception 'Ben should be able to edit his own profile';
  end if;
  raise notice 'ok - Ben can edit his own profile';
end $$;

do $$ begin
  update profiles set username = 'ana' where id = 'bbbbbbbb-0000-0000-0000-000000000002';
  raise exception 'two people got the same username';
exception when unique_violation then
  raise notice 'ok - two people can never have the same username';
end $$;

do $$ begin
  update profiles set username = 'Bad Name!' where id = 'bbbbbbbb-0000-0000-0000-000000000002';
  raise exception 'a username with spaces and capitals was accepted';
exception when check_violation then
  raise notice 'ok - usernames must follow the lowercase letters/digits/_ rule';
end $$;

do $$ begin
  update profiles set avatar_url = 'javascript:alert(1)' where id = 'bbbbbbbb-0000-0000-0000-000000000002';
  raise exception 'a javascript: avatar address was accepted';
exception when check_violation then
  raise notice 'ok - avatar addresses must start with https://';
end $$;

-- Current behaviour, kept on purpose for now (see "needs his choice" in the
-- report): RLS opens whole rows, so the bio is readable by every logged-in
-- user, not only friends.
do $$ begin
  if (select bio from profiles where id = 'aaaaaaaa-0000-0000-0000-000000000001') <> 'I like running' then
    raise exception 'expected Ben to see Ana''s bio (current behaviour)';
  end if;
  raise notice 'ok - (current behaviour) any logged-in user can read every profile''s bio, not only friends';
end $$;
reset role;
