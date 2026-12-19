-- delete_my_account removes exactly the caller's data and nothing else.
-- Runs last (alphabetical order), so everyone from the earlier files is
-- still in the database and must survive.
-- Pretend people: Ivy (1a...) who deletes her account, and Jon (2b...), her friend.

reset role;
insert into auth.users (id, email) values
  ('1a1a1a1a-0000-0000-0000-000000000009', 'ivy@test.co'),
  ('2b2b2b2b-0000-0000-0000-000000000010', 'jon@test.co');

set role authenticated;
select test_login('1a1a1a1a-0000-0000-0000-000000000009');
insert into profiles (id, username) values ('1a1a1a1a-0000-0000-0000-000000000009', 'ivy');
insert into habits (id, name, type) values ('1a000000-0000-0000-0000-000000000001', 'Walk', 'checkbox');
insert into habit_entries (habit_id, date, value) values ('1a000000-0000-0000-0000-000000000001', '2026-12-01', 1);
insert into checkins (date, mood, journal_text) values ('2026-12-01', 3, 'Ivy''s journal');

select test_login('2b2b2b2b-0000-0000-0000-000000000010');
insert into profiles (id, username) values ('2b2b2b2b-0000-0000-0000-000000000010', 'jon');
insert into habits (id, name, type) values ('2b000000-0000-0000-0000-000000000001', 'Walk', 'checkbox');
insert into habit_entries (habit_id, date, value) values ('2b000000-0000-0000-0000-000000000001', '2026-12-01', 1);
insert into checkins (date, mood, journal_text) values ('2026-12-01', 4, 'Jon''s journal');
insert into friendships (id, user_b) values ('2f000000-0000-0000-0000-000000000001', '1a1a1a1a-0000-0000-0000-000000000009');

select test_login('1a1a1a1a-0000-0000-0000-000000000009');
update friendships set status = 'accepted' where id = '2f000000-0000-0000-0000-000000000001';
insert into shared_streaks (id, friendship_id, habit_name, user_b, habit_a)
values ('5f000000-0000-0000-0000-000000000001', '2f000000-0000-0000-0000-000000000001', 'Walk',
        '2b2b2b2b-0000-0000-0000-000000000010', '1a000000-0000-0000-0000-000000000001');

-- Take a count of everyone else's rows before the delete (as the database
-- owner, who sees every row).
reset role;
create temporary table before_counts as
select
  (select count(*) from auth.users where id <> '1a1a1a1a-0000-0000-0000-000000000009') as users,
  (select count(*) from public.profiles where id <> '1a1a1a1a-0000-0000-0000-000000000009') as profiles,
  (select count(*) from public.habits where user_id <> '1a1a1a1a-0000-0000-0000-000000000009') as habits,
  (select count(*) from public.checkins where user_id <> '1a1a1a1a-0000-0000-0000-000000000009') as checkins,
  (select count(*) from public.habit_entries where user_id <> '1a1a1a1a-0000-0000-0000-000000000009') as entries;

set role authenticated;
select test_login('1a1a1a1a-0000-0000-0000-000000000009');
select public.delete_my_account();

reset role;
do $$
declare ivy uuid := '1a1a1a1a-0000-0000-0000-000000000009';
begin
  if exists (select 1 from auth.users where id = ivy)
     or exists (select 1 from public.profiles where id = ivy)
     or exists (select 1 from public.habits where user_id = ivy)
     or exists (select 1 from public.checkins where user_id = ivy)
     or exists (select 1 from public.habit_entries where user_id = ivy)
     or exists (select 1 from public.friendships where ivy in (user_a, user_b))
     or exists (select 1 from public.shared_streaks where ivy in (user_a, user_b)) then
    raise exception 'some of Ivy''s data survived delete_my_account';
  end if;
  raise notice 'ok - delete_my_account removes the login, profile, habits, check-ins, entries, friendships and shared streaks';
end $$;

do $$ begin
  if (select row(users, profiles, habits, checkins, entries) from before_counts) is distinct from
     row((select count(*) from auth.users), (select count(*) from public.profiles),
         (select count(*) from public.habits), (select count(*) from public.checkins),
         (select count(*) from public.habit_entries)) then
    raise exception 'delete_my_account removed someone else''s data';
  end if;
  if (select journal_text from public.checkins where user_id = '2b2b2b2b-0000-0000-0000-000000000010') <> 'Jon''s journal' then
    raise exception 'Jon''s check-in changed';
  end if;
  raise notice 'ok - delete_my_account leaves everyone else''s data alone (including Ivy''s friend Jon)';
end $$;

-- The function takes no user id, so there is no way to aim it at someone
-- else: Jon calling it only deletes Jon.
do $$ begin
  if exists (select 1 from pg_proc where proname = 'delete_my_account' and pronargs <> 0) then
    raise exception 'delete_my_account takes an argument (could target someone else)';
  end if;
  raise notice 'ok - delete_my_account takes no user id, so it can only ever delete the caller';
end $$;
