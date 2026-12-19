-- Logged-out visitors (the "anon" role) get nothing at all.

reset role;
set role anon;
select test_login(null);

do $$
declare t text;
begin
  foreach t in array array['profiles', 'habits', 'checkins', 'habit_entries', 'friendships', 'shared_streaks'] loop
    begin
      execute format('select count(*) from public.%I', t);
      raise exception 'logged-out visitors can read %', t;
    exception when insufficient_privilege then
      null;
    end;
  end loop;
  raise notice 'ok - logged-out visitors cannot read any table';
end $$;

do $$ begin
  insert into checkins (user_id, date, journal_text) values ('dddddddd-0000-0000-0000-000000000004', '2026-12-05', 'spam');
  raise exception 'a logged-out visitor wrote a check-in';
exception when insufficient_privilege then
  raise notice 'ok - logged-out visitors cannot write anything';
end $$;

do $$ begin
  perform public.shared_streak_days('55000000-0000-0000-0000-000000000001', '2026-12-01', '2026-12-31');
  raise exception 'a logged-out visitor called shared_streak_days';
exception when insufficient_privilege then
  raise notice 'ok - logged-out visitors cannot call shared_streak_days';
end $$;

do $$ begin
  perform public.delete_my_account();
  raise exception 'a logged-out visitor called delete_my_account';
exception when insufficient_privilege then
  raise notice 'ok - logged-out visitors cannot call delete_my_account';
end $$;

-- Even with the "logged in" role, a request with no user id is refused.
reset role;
set role authenticated;
select test_login(null);
do $$ begin
  perform public.delete_my_account();
  raise exception 'delete_my_account ran without a user id';
exception when raise_exception then
  if sqlerrm not like 'You need to be logged in%' then raise; end if;
  raise notice 'ok - delete_my_account refuses a request with no user id';
end $$;
reset role;
