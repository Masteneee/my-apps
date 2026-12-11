-- Rep Book: "Delete my account" (2026-12-11). Run AFTER the earlier files.
--
-- The Account card calls this function. Normal users can never touch
-- auth.users (the login table), and that's good. "security definer" makes
-- this ONE function run with the owner's rights, so it can delete the login.
-- It's safe because it only ever deletes auth.uid(): the person calling it.
-- "set search_path = ''" blocks a trick with look-alike tables in another
-- schema: every name below is written in full.
--
-- What goes with it: workout_routines, workout_logs and every community
-- table point at auth.users with "on delete cascade". forked_from uses "on
-- delete set null", so other people's forks of your posts stay, unlinked.
--
-- Same function as in apps/media-log, apps/wellbeing-app and
-- apps/study-tools: "create or replace" means running several of these files
-- on the same Supabase project is fine. CAREFUL: if the apps share one
-- Supabase project, deleting your account in one app deletes that login
-- everywhere, with its data in every app.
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
