-- Tests for habits, check-ins and habit entries: all three are owner-only.
-- Pretend people: Dee (d...) and Eli (e...).

reset role;
insert into auth.users (id, email) values
  ('dddddddd-0000-0000-0000-000000000004', 'dee@test.co'),
  ('eeeeeeee-0000-0000-0000-000000000005', 'eli@test.co');

set role authenticated;
select test_login('dddddddd-0000-0000-0000-000000000004');
-- user_id is left out on purpose: the default (auth.uid()) fills it in.
insert into habits (id, name, type) values ('d1000000-0000-0000-0000-000000000001', 'Stretch', 'checkbox');
insert into checkins (id, date, mood, gratitude, journal_text)
values ('d2000000-0000-0000-0000-000000000001', '2026-12-01', 2, '{"my sister"}', 'Dee''s secret journal');
insert into habit_entries (habit_id, date, value) values ('d1000000-0000-0000-0000-000000000001', '2026-12-01', 1);

do $$ begin
  if (select count(*) from habits) <> 1 or (select count(*) from checkins) <> 1
     or (select count(*) from habit_entries) <> 1 then
    raise exception 'Dee should see her habit, check-in and entry';
  end if;
  if (select user_id from checkins) <> 'dddddddd-0000-0000-0000-000000000004' then
    raise exception 'user_id should be Dee automatically';
  end if;
  raise notice 'ok - Dee can save a habit, a check-in (with journal) and a habit entry';
end $$;

do $$ begin
  insert into checkins (date, mood) values ('2026-12-01', 4);
  raise exception 'Dee saved two check-ins on the same day';
exception when unique_violation then
  raise notice 'ok - one check-in per person per day';
end $$;

do $$
declare changed integer;
begin
  delete from habits;
  get diagnostics changed = row_count;
  if changed <> 0 then raise exception 'Dee deleted a habit (they should be archived)'; end if;
  raise notice 'ok - habits cannot be deleted, only archived (history is kept)';
end $$;

-- ---------- Eli goes looking ----------
select test_login('eeeeeeee-0000-0000-0000-000000000005');
insert into habits (id, name, type, target) values ('e1000000-0000-0000-0000-000000000001', 'Read', 'minutes', 20);
insert into checkins (id, date, mood) values ('e2000000-0000-0000-0000-000000000001', '2026-12-01', 4);
insert into habit_entries (habit_id, date, value) values ('e1000000-0000-0000-0000-000000000001', '2026-12-01', 25);

do $$ begin
  if exists (select 1 from habits where user_id = 'dddddddd-0000-0000-0000-000000000004')
     or exists (select 1 from checkins where user_id = 'dddddddd-0000-0000-0000-000000000004')
     or exists (select 1 from habit_entries where user_id = 'dddddddd-0000-0000-0000-000000000004') then
    raise exception 'Eli can see Dee''s data';
  end if;
  raise notice 'ok - Eli cannot read Dee''s habits, check-ins (mood, journal) or habit entries';
end $$;

do $$
declare changed integer;
begin
  update checkins set journal_text = 'hacked' where id = 'd2000000-0000-0000-0000-000000000001';
  get diagnostics changed = row_count;
  if changed <> 0 then raise exception 'Eli edited Dee''s check-in'; end if;
  update habits set name = 'hacked' where id = 'd1000000-0000-0000-0000-000000000001';
  get diagnostics changed = row_count;
  if changed <> 0 then raise exception 'Eli edited Dee''s habit'; end if;
  update habit_entries set value = 99 where habit_id = 'd1000000-0000-0000-0000-000000000001';
  get diagnostics changed = row_count;
  if changed <> 0 then raise exception 'Eli edited Dee''s habit entry'; end if;
  raise notice 'ok - Eli cannot edit Dee''s habits, check-ins or entries';
end $$;

do $$
declare changed integer;
begin
  delete from checkins where id = 'd2000000-0000-0000-0000-000000000001';
  get diagnostics changed = row_count;
  if changed <> 0 then raise exception 'Eli deleted Dee''s check-in'; end if;
  delete from habit_entries where habit_id = 'd1000000-0000-0000-0000-000000000001';
  get diagnostics changed = row_count;
  if changed <> 0 then raise exception 'Eli deleted Dee''s habit entry'; end if;
  raise notice 'ok - Eli cannot delete Dee''s check-ins or entries';
end $$;

do $$ begin
  insert into checkins (user_id, date, journal_text) values ('dddddddd-0000-0000-0000-000000000004', '2026-12-02', 'fake');
  raise exception 'Eli wrote a check-in as Dee';
exception when insufficient_privilege then
  raise notice 'ok - Eli cannot write a check-in in Dee''s name';
end $$;

do $$ begin
  insert into habits (user_id, name, type) values ('dddddddd-0000-0000-0000-000000000004', 'Fake', 'checkbox');
  raise exception 'Eli made a habit for Dee';
exception when insufficient_privilege then
  raise notice 'ok - Eli cannot create a habit in Dee''s name';
end $$;

do $$ begin
  insert into habit_entries (habit_id, user_id, date, value)
  values ('d1000000-0000-0000-0000-000000000001', 'dddddddd-0000-0000-0000-000000000004', '2026-12-02', 1);
  raise exception 'Eli logged an entry as Dee';
exception when insufficient_privilege then
  raise notice 'ok - Eli cannot log a habit entry in Dee''s name';
end $$;

do $$ begin
  -- His own user_id, but Dee's habit: the composite foreign key says no.
  insert into habit_entries (habit_id, date, value) values ('d1000000-0000-0000-0000-000000000001', '2026-12-02', 1);
  raise exception 'Eli logged an entry on Dee''s habit';
exception when foreign_key_violation then
  raise notice 'ok - Eli cannot log an entry on Dee''s habit, even knowing its id';
end $$;

do $$ begin
  update checkins set user_id = 'dddddddd-0000-0000-0000-000000000004' where id = 'e2000000-0000-0000-0000-000000000001';
  raise exception 'Eli moved his check-in to Dee';
exception when insufficient_privilege then
  raise notice 'ok - Eli cannot move his check-in into Dee''s account';
end $$;

do $$ begin
  update habits set user_id = 'dddddddd-0000-0000-0000-000000000004' where id = 'e1000000-0000-0000-0000-000000000001';
  raise exception 'Eli moved his habit to Dee';
exception when insufficient_privilege then
  raise notice 'ok - Eli cannot move his habit into Dee''s account';
end $$;

do $$ begin
  update habit_entries set user_id = 'dddddddd-0000-0000-0000-000000000004' where habit_id = 'e1000000-0000-0000-0000-000000000001';
  raise exception 'Eli moved his entry to Dee';
exception when insufficient_privilege then
  raise notice 'ok - Eli cannot move his habit entry into Dee''s account';
end $$;

do $$ begin
  update habit_entries set habit_id = 'd1000000-0000-0000-0000-000000000001', date = '2026-12-03'
  where habit_id = 'e1000000-0000-0000-0000-000000000001';
  raise exception 'Eli moved his entry onto Dee''s habit';
exception when foreign_key_violation then
  raise notice 'ok - Eli cannot move his entry onto Dee''s habit';
end $$;

-- Current behaviour, kept for now (see "needs his choice" in the report).
-- The primary key is (habit_id, date), shared by everyone. So someone who
-- KNOWS a habit's id (only a shared-streak friend, now or in the past, ever
-- sees one) can tell from the error whether that habit has an entry on a day:
-- "duplicate key" = yes, "foreign key" = no. Nothing is written or read, and
-- the value never leaks, but it can show days under the goal, and it keeps
-- working after unfriending.
do $$
declare has_entry_dec1 boolean; has_entry_dec2 boolean;
begin
  begin
    insert into habit_entries (habit_id, date, value) values ('d1000000-0000-0000-0000-000000000001', '2026-12-01', 1);
  exception
    when unique_violation then has_entry_dec1 := true;
    when foreign_key_violation then has_entry_dec1 := false;
  end;
  begin
    insert into habit_entries (habit_id, date, value) values ('d1000000-0000-0000-0000-000000000001', '2026-12-02', 1);
  exception
    when unique_violation then has_entry_dec2 := true;
    when foreign_key_violation then has_entry_dec2 := false;
  end;
  if not (has_entry_dec1 and not has_entry_dec2) then
    raise exception 'expected the error to reveal Dee''s Dec 1 entry (current behaviour)';
  end if;
  raise notice 'ok - (current behaviour) knowing a habit id, the insert error shows whether it has an entry on a day';
end $$;

-- Dee's data is untouched after all that.
select test_login('dddddddd-0000-0000-0000-000000000004');
do $$ begin
  if (select journal_text from checkins) <> 'Dee''s secret journal'
     or (select name from habits) <> 'Stretch'
     or (select count(*) from habit_entries) <> 1 then
    raise exception 'Dee''s data changed';
  end if;
  raise notice 'ok - after all of Eli''s tries, Dee''s data is exactly as she left it';
end $$;
reset role;
