-- Tests for friends and shared streaks. The privacy promise: friends see only
-- WHO and WHICH DAY for a shared streak, never journal text, moods, values or
-- other habits.
-- Pretend people: Fay (f0...), Gus (60...) and Hal (70..., a stranger).

reset role;
insert into auth.users (id, email) values
  ('f0f0f0f0-0000-0000-0000-000000000006', 'fay@test.co'),
  ('60606060-0000-0000-0000-000000000007', 'gus@test.co'),
  ('70707070-0000-0000-0000-000000000008', 'hal@test.co');

set role authenticated;
select test_login('f0f0f0f0-0000-0000-0000-000000000006');
insert into profiles (id, username) values ('f0f0f0f0-0000-0000-0000-000000000006', 'fay');
insert into habits (id, name, type) values
  ('fa000000-0000-0000-0000-000000000001', 'Stretch', 'checkbox'),
  ('fa000000-0000-0000-0000-000000000002', 'Therapy', 'checkbox');
insert into habit_entries (habit_id, date, value) values
  ('fa000000-0000-0000-0000-000000000001', '2026-12-01', 1),
  ('fa000000-0000-0000-0000-000000000001', '2026-12-02', 1),
  ('fa000000-0000-0000-0000-000000000002', '2026-12-01', 1);
insert into checkins (date, mood, journal_text) values ('2026-12-01', 1, 'Fay''s private journal');

select test_login('60606060-0000-0000-0000-000000000007');
insert into profiles (id, username) values ('60606060-0000-0000-0000-000000000007', 'gus');
insert into habits (id, name, type, target) values ('9b000000-0000-0000-0000-000000000001', 'Read', 'minutes', 20);
insert into habits (id, name, type) values ('9b000000-0000-0000-0000-000000000002', 'Meds', 'checkbox');
insert into habit_entries (habit_id, date, value) values
  ('9b000000-0000-0000-0000-000000000001', '2026-12-01', 25), -- goal met: done
  ('9b000000-0000-0000-0000-000000000001', '2026-12-02', 10), -- under the goal: not done
  ('9b000000-0000-0000-0000-000000000002', '2026-12-03', 1);
insert into checkins (date, mood, journal_text) values ('2026-12-01', 5, 'Gus''s private journal');

select test_login('70707070-0000-0000-0000-000000000008');
insert into profiles (id, username) values ('70707070-0000-0000-0000-000000000008', 'hal');

-- ---------- Friend requests ----------
select test_login('f0f0f0f0-0000-0000-0000-000000000006');
do $$ begin
  insert into friendships (user_a, user_b) values ('70707070-0000-0000-0000-000000000008', '60606060-0000-0000-0000-000000000007');
  raise exception 'Fay sent a friend request in Hal''s name';
exception when insufficient_privilege then
  raise notice 'ok - Fay cannot send a friend request in someone else''s name';
end $$;

do $$ begin
  insert into friendships (user_b, status) values ('60606060-0000-0000-0000-000000000007', 'accepted');
  raise exception 'Fay created an already-accepted friendship';
exception when insufficient_privilege then
  raise notice 'ok - nobody can create an already-accepted friendship';
end $$;

do $$ begin
  insert into friendships (user_b) values ('f0f0f0f0-0000-0000-0000-000000000006');
  raise exception 'Fay befriended herself';
exception when check_violation then
  raise notice 'ok - nobody can befriend themselves';
end $$;

insert into friendships (id, user_b) values ('f5000000-0000-0000-0000-000000000001', '60606060-0000-0000-0000-000000000007');

do $$
declare changed integer;
begin
  update friendships set status = 'accepted' where id = 'f5000000-0000-0000-0000-000000000001';
  get diagnostics changed = row_count;
  if changed <> 0 then raise exception 'Fay accepted her own request'; end if;
  raise notice 'ok - the person who asked cannot accept their own request';
end $$;

-- A shared streak needs an ACCEPTED friendship.
do $$ begin
  insert into shared_streaks (id, friendship_id, habit_name, user_b, habit_a)
  values ('55000000-0000-0000-0000-000000000001', 'f5000000-0000-0000-0000-000000000001', 'Stretch',
          '60606060-0000-0000-0000-000000000007', 'fa000000-0000-0000-0000-000000000001');
  raise exception 'Fay shared a streak before Gus accepted';
exception when insufficient_privilege then
  raise notice 'ok - no shared streak until the friend request is accepted';
end $$;

select test_login('70707070-0000-0000-0000-000000000008');
do $$
declare changed integer;
begin
  if (select count(*) from friendships) <> 0 then raise exception 'Hal sees Fay and Gus''s request'; end if;
  update friendships set status = 'accepted';
  get diagnostics changed = row_count;
  if changed <> 0 then raise exception 'Hal accepted a request meant for Gus'; end if;
  delete from friendships;
  get diagnostics changed = row_count;
  if changed <> 0 then raise exception 'Hal deleted someone else''s request'; end if;
  raise notice 'ok - a stranger cannot see, accept or delete someone else''s friend request';
end $$;

select test_login('60606060-0000-0000-0000-000000000007');
do $$ begin
  insert into friendships (user_b) values ('f0f0f0f0-0000-0000-0000-000000000006');
  raise exception 'a second friendship for the same pair was accepted';
exception when unique_violation then
  raise notice 'ok - only one friendship per pair, whichever direction';
end $$;

update friendships set status = 'accepted' where id = 'f5000000-0000-0000-0000-000000000001';
do $$ begin
  if (select status from friendships where id = 'f5000000-0000-0000-0000-000000000001') <> 'accepted' then
    raise exception 'Gus should be able to accept';
  end if;
  raise notice 'ok - the person asked can accept a friend request';
end $$;

do $$ begin
  update friendships set user_a = '70707070-0000-0000-0000-000000000008' where id = 'f5000000-0000-0000-0000-000000000001';
  raise exception 'Gus swapped a person in the friendship';
exception when insufficient_privilege then
  raise notice 'ok - nobody can swap the people in a friendship (only status can change)';
end $$;

-- ---------- Shared streak invites ----------
select test_login('f0f0f0f0-0000-0000-0000-000000000006');
do $$ begin
  insert into shared_streaks (friendship_id, habit_name, user_b, habit_a)
  values ('f5000000-0000-0000-0000-000000000001', 'Read', '60606060-0000-0000-0000-000000000007',
          '9b000000-0000-0000-0000-000000000001');
  raise exception 'Fay shared Gus''s habit as hers';
exception when foreign_key_violation or insufficient_privilege then
  raise notice 'ok - Fay cannot share a habit that is not hers';
end $$;

do $$ begin
  insert into shared_streaks (friendship_id, habit_name, user_b, habit_a)
  values ('f5000000-0000-0000-0000-000000000001', 'Stretch', '70707070-0000-0000-0000-000000000008',
          'fa000000-0000-0000-0000-000000000001');
  raise exception 'Fay invited Hal, who is not her friend';
exception when insufficient_privilege then
  raise notice 'ok - Fay cannot invite a non-friend, even with another friendship''s id';
end $$;

do $$ begin
  insert into shared_streaks (friendship_id, habit_name, user_b, habit_a, habit_b, status)
  values ('f5000000-0000-0000-0000-000000000001', 'Stretch', '60606060-0000-0000-0000-000000000007',
          'fa000000-0000-0000-0000-000000000001', '9b000000-0000-0000-0000-000000000001', 'active');
  raise exception 'Fay created an already-active shared streak';
exception when insufficient_privilege then
  raise notice 'ok - nobody can create an already-active shared streak (the friend must accept)';
end $$;

insert into shared_streaks (id, friendship_id, habit_name, user_b, habit_a) values
  ('55000000-0000-0000-0000-000000000001', 'f5000000-0000-0000-0000-000000000001', 'Stretch',
   '60606060-0000-0000-0000-000000000007', 'fa000000-0000-0000-0000-000000000001'),
  ('55000000-0000-0000-0000-000000000002', 'f5000000-0000-0000-0000-000000000001', 'Therapy',
   '60606060-0000-0000-0000-000000000007', 'fa000000-0000-0000-0000-000000000002');

do $$
declare changed integer;
begin
  update shared_streaks set habit_b = 'fa000000-0000-0000-0000-000000000002', status = 'active'
  where id = '55000000-0000-0000-0000-000000000001';
  get diagnostics changed = row_count;
  if changed <> 0 then raise exception 'Fay accepted her own invite'; end if;
  raise notice 'ok - the person who invited cannot accept their own shared streak invite';
end $$;

do $$ begin
  if (select count(*) from shared_streak_days('55000000-0000-0000-0000-000000000002', '2026-12-01', '2026-12-31')) <> 0 then
    raise exception 'a pending shared streak gave out days';
  end if;
  raise notice 'ok - a pending shared streak shares no days yet';
end $$;

select test_login('70707070-0000-0000-0000-000000000008');
do $$ begin
  insert into shared_streaks (friendship_id, habit_name, user_a, user_b, habit_a)
  values ('f5000000-0000-0000-0000-000000000001', 'x', '70707070-0000-0000-0000-000000000008',
          '60606060-0000-0000-0000-000000000007', 'fa000000-0000-0000-0000-000000000001');
  raise exception 'Hal used Fay and Gus''s friendship to make a streak';
exception when insufficient_privilege or foreign_key_violation then
  raise notice 'ok - a stranger cannot use someone else''s friendship to make a shared streak';
end $$;

-- ---------- Gus accepts ----------
select test_login('60606060-0000-0000-0000-000000000007');
do $$ begin
  update shared_streaks set habit_b = 'fa000000-0000-0000-0000-000000000002', status = 'active'
  where id = '55000000-0000-0000-0000-000000000001';
  raise exception 'Gus accepted with Fay''s habit';
exception when foreign_key_violation or insufficient_privilege then
  raise notice 'ok - the friend can only accept with one of their own habits';
end $$;

update shared_streaks set habit_b = '9b000000-0000-0000-0000-000000000001', status = 'active'
where id = '55000000-0000-0000-0000-000000000001';

do $$ begin
  update shared_streaks set habit_a = 'fa000000-0000-0000-0000-000000000002' where id = '55000000-0000-0000-0000-000000000001';
  raise exception 'Gus changed which of Fay''s habits is shared';
exception when insufficient_privilege then
  raise notice 'ok - nobody can switch which habit the other person shares';
end $$;

-- ---------- What friends can and cannot see ----------
do $$ begin
  if (select count(*) from shared_streak_days('55000000-0000-0000-0000-000000000001', '2026-12-01', '2026-12-31')) <> 3 then
    raise exception 'Gus should get 3 done days (Fay Dec 1 and 2, Gus Dec 1)';
  end if;
  if exists (select 1 from shared_streak_days('55000000-0000-0000-0000-000000000001', '2026-12-01', '2026-12-31')
             where day = '2026-12-02' and user_id = '60606060-0000-0000-0000-000000000007') then
    raise exception 'a day under the goal counted as done';
  end if;
  if exists (select 1 from shared_streak_days('55000000-0000-0000-0000-000000000001', '2026-12-01', '2026-12-31')
             where day = '2026-12-03') then
    raise exception 'a day from another habit (Meds) leaked into the shared streak';
  end if;
  raise notice 'ok - a shared streak gives each friend the done days of the two shared habits only';
end $$;

do $$ begin
  if pg_get_function_result('public.shared_streak_days(uuid, date, date)'::regprocedure) <> 'TABLE(user_id uuid, day date)' then
    raise exception 'shared_streak_days returns more than who and which day';
  end if;
  raise notice 'ok - shared_streak_days returns only who and which day (no values, no goals)';
end $$;

do $$ begin
  if exists (select 1 from checkins where user_id = 'f0f0f0f0-0000-0000-0000-000000000006')
     or exists (select 1 from habits where user_id = 'f0f0f0f0-0000-0000-0000-000000000006')
     or exists (select 1 from habit_entries where user_id = 'f0f0f0f0-0000-0000-0000-000000000006') then
    raise exception 'Gus can read Fay''s check-ins, habits or entries';
  end if;
  raise notice 'ok - an accepted friend still cannot read the other''s journal, mood, habits or entries';
end $$;

select test_login('f0f0f0f0-0000-0000-0000-000000000006');
do $$ begin
  if (select count(*) from shared_streak_days('55000000-0000-0000-0000-000000000001', '2026-12-01', '2026-12-31')) <> 3 then
    raise exception 'Fay should get the same 3 days';
  end if;
  if exists (select 1 from checkins where user_id = '60606060-0000-0000-0000-000000000007') then
    raise exception 'Fay can read Gus''s check-ins';
  end if;
  raise notice 'ok - both people in the shared streak see the same days, and nothing else of each other';
end $$;

select test_login('70707070-0000-0000-0000-000000000008');
do $$
declare changed integer;
begin
  if (select count(*) from shared_streaks) <> 0 then raise exception 'Hal sees Fay and Gus''s shared streaks'; end if;
  if (select count(*) from shared_streak_days('55000000-0000-0000-0000-000000000001', '2026-12-01', '2026-12-31')) <> 0 then
    raise exception 'Hal got the days of a streak he is not in';
  end if;
  delete from shared_streaks;
  get diagnostics changed = row_count;
  if changed <> 0 then raise exception 'Hal deleted someone else''s shared streak'; end if;
  raise notice 'ok - a stranger cannot see a shared streak, its days, or delete it, even knowing its id';
end $$;

-- ---------- Unfriending ----------
select test_login('60606060-0000-0000-0000-000000000007');
delete from friendships where id = 'f5000000-0000-0000-0000-000000000001';
do $$ begin
  if (select count(*) from shared_streaks) <> 0 then raise exception 'the shared streaks outlived the friendship'; end if;
  if (select count(*) from shared_streak_days('55000000-0000-0000-0000-000000000001', '2026-12-01', '2026-12-31')) <> 0 then
    raise exception 'days still shared after unfriending';
  end if;
  if (select count(*) from habit_entries) <> 3 then raise exception 'Gus lost his own entries when unfriending'; end if;
  raise notice 'ok - unfriending ends the shared streaks and stops sharing days, but keeps your own data';
end $$;
reset role;
