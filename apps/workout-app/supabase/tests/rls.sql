-- Task 4.3: tests for the security rules, run on a real (local) Postgres.
-- Run from the repo root:  tools/supabase-test/run.sh apps/workout-app
-- Each DO block raises an error (and stops the run) if a rule is broken.
-- Two pretend people: Ana (a...) and Ben (b...).

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'ana@test.co'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'ben@test.co');

-- ---------- Ana saves her own data ----------
set role authenticated;
select test_login('aaaaaaaa-0000-0000-0000-000000000001');

insert into workout_routines (id, data) values ('r1', '{"id": "r1", "name": "Push"}');
insert into workout_logs (id, data) values ('w1', '{"id": "w1", "date": "2026-12-04"}');

do $$ begin
  if (select count(*) from workout_routines) <> 1 then raise exception 'Ana should see her 1 routine'; end if;
  if (select user_id from workout_routines where id = 'r1') <> 'aaaaaaaa-0000-0000-0000-000000000001' then
    raise exception 'user_id should be filled in with Ana''s id automatically';
  end if;
  raise notice 'ok - Ana can save and read her own routine and workout';
end $$;

-- Ana can't give her row to Ben (that would plant data in his account).
do $$ begin
  update workout_routines set user_id = 'bbbbbbbb-0000-0000-0000-000000000002' where id = 'r1';
  raise exception 'Ana moved her row into Ben''s account';
exception when insufficient_privilege then
  raise notice 'ok - Ana cannot move a row to Ben';
end $$;

-- ---------- Ben can't touch Ana's data ----------
select test_login('bbbbbbbb-0000-0000-0000-000000000002');

do $$
declare changed integer;
begin
  if (select count(*) from workout_routines) <> 0 then raise exception 'Ben can see Ana''s routines'; end if;
  if (select count(*) from workout_logs) <> 0 then raise exception 'Ben can see Ana''s workouts'; end if;
  update workout_routines set data = '{"id": "r1", "name": "hacked"}' where id = 'r1';
  get diagnostics changed = row_count;
  if changed <> 0 then raise exception 'Ben edited Ana''s routine'; end if;
  delete from workout_logs where id = 'w1';
  get diagnostics changed = row_count;
  if changed <> 0 then raise exception 'Ben deleted Ana''s workout'; end if;
  raise notice 'ok - Ben cannot see, edit or delete Ana''s rows';
end $$;

do $$ begin
  insert into workout_routines (user_id, id, data)
  values ('aaaaaaaa-0000-0000-0000-000000000001', 'r2', '{"id": "r2"}');
  raise exception 'Ben added a routine to Ana''s account';
exception when insufficient_privilege then
  raise notice 'ok - Ben cannot add rows to Ana''s account';
end $$;

-- An upsert of the same id from Ben makes his OWN row; Ana's stays untouched.
insert into workout_routines (user_id, id, data)
values ('bbbbbbbb-0000-0000-0000-000000000002', 'r1', '{"id": "r1", "name": "Ben push"}')
on conflict (user_id, id) do update set data = excluded.data;

-- ---------- Logged out ----------
reset role;
set role anon;
select test_login(null);

do $$ begin
  perform count(*) from workout_routines;
  raise exception 'logged-out visitors can read the table';
exception when insufficient_privilege then
  raise notice 'ok - logged-out visitors get no access';
end $$;

-- A logged-in token with no user id (shouldn't happen) sees nothing either.
reset role;
set role authenticated;
select test_login(null);
do $$ begin
  if (select count(*) from workout_routines) <> 0 then raise exception 'no user id should see nothing'; end if;
  raise notice 'ok - a token without a user sees nothing';
end $$;

-- ---------- Shape checks ----------
select test_login('aaaaaaaa-0000-0000-0000-000000000001');

do $$ begin
  insert into workout_routines (id, data) values ('a,b', '{"id": "a,b"}');
  raise exception 'an id with a comma was accepted';
exception when check_violation then
  raise notice 'ok - odd ids are refused';
end $$;

do $$ begin
  insert into workout_routines (id, data) values ('r3', '{"id": "other"}');
  raise exception 'data.id different from the row id was accepted';
exception when check_violation then
  raise notice 'ok - data.id must match the row id';
end $$;

do $$ begin
  insert into workout_routines (id, data) values ('r4', '[1, 2, 3]');
  raise exception 'a JSON list was accepted as a routine';
exception when check_violation then
  raise notice 'ok - data must be a JSON object';
end $$;

do $$ begin
  insert into workout_routines (id, data)
  values ('r5', jsonb_build_object('id', 'r5', 'name', repeat('x', 60000)));
  raise exception 'a 60 KB routine was accepted';
exception when check_violation then
  raise notice 'ok - rows over 50 KB are refused';
end $$;

-- ---------- Row cap ----------
-- Ana already has 1 routine; fill up to the 500 cap.
insert into workout_routines (id, data)
select 'cap' || n, jsonb_build_object('id', 'cap' || n) from generate_series(1, 499) as n;

do $$ begin
  insert into workout_routines (id, data) values ('one-too-many', '{"id": "one-too-many"}');
  raise exception 'the 501st routine was accepted';
exception when raise_exception then
  if sqlerrm not like 'Too many rows%' then raise; end if;
  raise notice 'ok - the 501st routine is refused';
end $$;

-- ...but she can still edit what she has (the app's upsert).
insert into workout_routines (user_id, id, data)
values ('aaaaaaaa-0000-0000-0000-000000000001', 'r1', '{"id": "r1", "name": "Push v2"}')
on conflict (user_id, id) do update set data = excluded.data;
do $$ begin
  if (select data ->> 'name' from workout_routines where id = 'r1') <> 'Push v2' then
    raise exception 'a full account could not edit its routine';
  end if;
  raise notice 'ok - a full account can still edit';
end $$;

-- ---------- Deleting an account deletes its data ----------
reset role;
delete from auth.users where id = 'aaaaaaaa-0000-0000-0000-000000000001';
do $$ begin
  if exists (select 1 from workout_routines where user_id = 'aaaaaaaa-0000-0000-0000-000000000001') then
    raise exception 'Ana''s routines survived her account being deleted';
  end if;
  if (select data ->> 'name' from workout_routines where id = 'r1') <> 'Ben push' then
    raise exception 'Ben''s routine should still be there';
  end if;
  raise notice 'ok - deleting an account deletes only that account''s rows';
end $$;
