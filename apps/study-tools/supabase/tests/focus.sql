-- Stage 3: tests for the focus sessions' security rules.
-- Files run in alphabetical order, so this one runs before rls.sql, with its
-- own pretend people: Cleo (c...) and Dan (d...).

reset role;
insert into auth.users (id, email) values
  ('cccccccc-0000-0000-0000-000000000003', 'cleo@test.co'),
  ('dddddddd-0000-0000-0000-000000000004', 'dan@test.co');

set role authenticated;
select test_login('cccccccc-0000-0000-0000-000000000003');
insert into study_courses (id, name, code) values ('c0000000-0000-0000-0000-0000000000c1', 'Chimie', 'CHM');
insert into study_focus_sessions (course_id, started_at, minutes, completed)
values ('c0000000-0000-0000-0000-0000000000c1', now() - interval '30 minutes', 25, true);
insert into study_focus_sessions (course_id, started_at, minutes) values (null, now() - interval '10 minutes', 5);

do $$ begin
  if (select count(*) from study_focus_sessions) <> 2 then raise exception 'Cleo should see her 2 sessions'; end if;
  if (select user_id from study_focus_sessions limit 1) <> 'cccccccc-0000-0000-0000-000000000003' then
    raise exception 'user_id should be Cleo automatically';
  end if;
  raise notice 'ok - Cleo can save focus sessions, with or without a course';
end $$;

do $$ begin
  insert into study_focus_sessions (started_at, minutes) values (now(), 0);
  raise exception 'a 0-minute session was accepted';
exception when check_violation then
  raise notice 'ok - sessions need at least 1 minute';
end $$;

do $$ begin
  insert into study_focus_sessions (started_at, minutes) values (now(), 600);
  raise exception 'a 10-hour session was accepted';
exception when check_violation then
  raise notice 'ok - sessions over 3 hours are refused';
end $$;

do $$ begin
  insert into study_focus_sessions (started_at, minutes) values (now() + interval '1 day', 25);
  raise exception 'a session starting tomorrow was accepted';
exception when check_violation then
  raise notice 'ok - sessions cannot start in the future';
end $$;

do $$ begin
  update study_focus_sessions set minutes = 180;
  raise exception 'Cleo edited a past session';
exception when insufficient_privilege then
  raise notice 'ok - a past session cannot be changed (no update)';
end $$;

-- ---------- Dan ----------
select test_login('dddddddd-0000-0000-0000-000000000004');
do $$
declare changed integer;
begin
  if (select count(*) from study_focus_sessions) <> 0 then raise exception 'Dan sees Cleo''s sessions'; end if;
  delete from study_focus_sessions;
  get diagnostics changed = row_count;
  if changed <> 0 then raise exception 'Dan deleted Cleo''s sessions'; end if;
  raise notice 'ok - Dan cannot see or delete Cleo''s sessions';
end $$;

do $$ begin
  insert into study_focus_sessions (course_id, started_at, minutes)
  values ('c0000000-0000-0000-0000-0000000000c1', now(), 25);
  raise exception 'Dan logged a session on Cleo''s course';
exception when insufficient_privilege then
  raise notice 'ok - Dan cannot attach a session to Cleo''s course';
end $$;

-- ---------- Logged out ----------
reset role;
set role anon;
select test_login(null);
do $$ begin
  perform count(*) from study_focus_sessions;
  raise exception 'logged-out visitors can read focus sessions';
exception when insufficient_privilege then
  raise notice 'ok - logged-out visitors get nothing';
end $$;

-- ---------- Deleting the course deletes its sessions ----------
reset role;
delete from study_courses where id = 'c0000000-0000-0000-0000-0000000000c1';
do $$ begin
  if (select count(*) from study_focus_sessions where user_id = 'cccccccc-0000-0000-0000-000000000003') <> 1 then
    raise exception 'only the course-less session should remain';
  end if;
  raise notice 'ok - deleting a course deletes its focus sessions';
end $$;
delete from auth.users where id in ('cccccccc-0000-0000-0000-000000000003', 'dddddddd-0000-0000-0000-000000000004');
reset role;
