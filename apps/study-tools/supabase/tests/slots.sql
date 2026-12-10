-- PLAN 5.5: tests for the study slots' security rules.
-- Files run in alphabetical order (after rls.sql), with their own pretend
-- people: Eve (e...) and Finn (f...).

reset role;
insert into auth.users (id, email) values
  ('eeeeeeee-0000-0000-0000-000000000005', 'eve@test.co'),
  ('ffffffff-0000-0000-0000-000000000006', 'finn@test.co');

set role authenticated;
select test_login('eeeeeeee-0000-0000-0000-000000000005');
insert into study_courses (id, name, code) values ('c0000000-0000-0000-0000-0000000000e1', 'Physique', 'PHY');
insert into study_slots (course_id, weekday, start_time, minutes, place)
values ('c0000000-0000-0000-0000-0000000000e1', 2, '16:00', 45, 'Bibliothèque');
insert into study_slots (weekday, start_time, minutes) values (4, '19:30', 30);

do $$ begin
  if (select count(*) from study_slots) <> 2 then raise exception 'Eve should see her 2 slots'; end if;
  if (select user_id from study_slots limit 1) <> 'eeeeeeee-0000-0000-0000-000000000005' then
    raise exception 'user_id should be Eve automatically';
  end if;
  raise notice 'ok - Eve can plan slots, with or without a course';
end $$;

do $$ begin
  insert into study_slots (weekday, start_time, minutes) values (8, '10:00', 30);
  raise exception 'day 8 was accepted';
exception when check_violation then
  raise notice 'ok - the day must be 1 to 7';
end $$;

do $$ begin
  insert into study_slots (weekday, start_time, minutes) values (1, '10:00', 5);
  raise exception 'a 5-minute slot was accepted';
exception when check_violation then
  raise notice 'ok - slots last 15 to 240 minutes';
end $$;

do $$ begin
  insert into study_slots (weekday, start_time, minutes, place) values (1, '10:00', 30, repeat('x', 61));
  raise exception 'a 61-character place was accepted';
exception when check_violation then
  raise notice 'ok - the place is at most 60 characters';
end $$;

do $$ begin
  insert into study_slots (user_id, weekday, start_time, minutes) values ('ffffffff-0000-0000-0000-000000000006', 1, '10:00', 30);
  raise exception 'Eve chose a user_id';
exception when insufficient_privilege then
  raise notice 'ok - the app cannot pick user_id';
end $$;

do $$
declare changed integer;
begin
  update study_slots set minutes = 60;
  raise exception 'a slot was updated';
exception when insufficient_privilege then
  raise notice 'ok - slots cannot be changed (no update)';
end $$;

-- 30 slots at most.
insert into study_slots (weekday, start_time, minutes) select 1 + n % 7, '08:00', 30 from generate_series(1, 28) as n;
do $$ begin
  insert into study_slots (weekday, start_time, minutes) values (1, '09:00', 30);
  raise exception 'the 31st slot was accepted';
exception when raise_exception then
  if sqlerrm not like 'Too many study slots%' then raise; end if;
  raise notice 'ok - at most 30 slots per account';
end $$;

-- ---------- Finn ----------
select test_login('ffffffff-0000-0000-0000-000000000006');
do $$
declare changed integer;
begin
  if (select count(*) from study_slots) <> 0 then raise exception 'Finn sees Eve''s slots'; end if;
  delete from study_slots;
  get diagnostics changed = row_count;
  reset role;
  if (select count(*) from study_slots where user_id = 'eeeeeeee-0000-0000-0000-000000000005') <> 30 then raise exception 'Finn deleted Eve''s slots'; end if;
  raise notice 'ok - Finn cannot see or delete Eve''s slots';
end $$;

set role authenticated;
select test_login('ffffffff-0000-0000-0000-000000000006');
do $$ begin
  insert into study_slots (course_id, weekday, start_time, minutes) values ('c0000000-0000-0000-0000-0000000000e1', 1, '10:00', 30);
  raise exception 'Finn used Eve''s course';
exception when insufficient_privilege then
  raise notice 'ok - Finn cannot attach a slot to Eve''s course';
end $$;

-- ---------- Logged out ----------
reset role;
set role anon;
select test_login(null);
do $$ begin
  perform count(*) from study_slots;
  raise exception 'logged-out visitors can read slots';
exception when insufficient_privilege then
  raise notice 'ok - logged-out visitors get nothing';
end $$;

-- ---------- Deleting the course deletes its slots ----------
reset role;
delete from study_courses where id = 'c0000000-0000-0000-0000-0000000000e1';
do $$ begin
  if (select count(*) from study_slots where user_id = 'eeeeeeee-0000-0000-0000-000000000005') <> 29 then
    raise exception 'the course''s slot survived';
  end if;
  raise notice 'ok - deleting a course deletes its slots';
end $$;
reset role;
