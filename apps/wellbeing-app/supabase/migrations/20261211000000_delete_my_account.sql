-- Delete my account (2026-12-11). Run AFTER the earlier files.
--
-- Before this, the only way to delete an account was to ask whoever runs the
-- app. Now the app's "Delete my account" button calls this function.
--
-- Why a function? Normal users are never allowed to touch auth.users (the
-- login table), and that's good. "security definer" makes this one function
-- run with the owner's rights, so it CAN delete the login. It is safe because
-- it only ever deletes auth.uid(), the person calling it, never anyone else.
-- "set search_path = ''" stops a trick where someone makes a fake table with
-- the same name in another schema: every name below is written in full.
--
-- What goes with it: profiles, habits, checkins and habit_entries all point at
-- the account with "on delete cascade", and friendships and shared streaks
-- cascade from profiles and habits. So one delete removes everything.
--
-- Same function as in apps/media-log. "create or replace" means running both
-- files on the same Supabase project is fine.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'You need to be logged in to delete your account.';
  end if;
  delete from auth.users where id = me;
end;
$$;

-- Only logged-in people may call it (never logged-out visitors).
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
