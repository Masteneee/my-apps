-- Security review (December 19, 2026). Run AFTER all the earlier media-log files.
-- Safe to run twice.
--
-- THE PROBLEM
-- review_likes was readable by everyone with "using (true)"
-- (20261105030000_review_likes.sql, policy "Review likes are readable by everyone").
-- Private profiles (20261211000000) hide a person's logs, but NOT the likes on
-- them. So anyone, even a logged-out visitor, could ask the database for every
-- row of review_likes and see who liked a private person's reviews, when, and
-- how many: activity that "private" is supposed to hide.
--
-- THE FIX
-- A like is now readable only if you can read the review it is on, or if it
-- is your own like (so you can always see and remove it).
-- The trick: "exists (select 1 from public.logs ...)" runs with YOUR rights, so
-- the logs policy (can_see_user) is applied inside it. A log you are not
-- allowed to see doesn't exist for you, so its likes don't either.
-- The app only ever reads likes of logs it already shows, so nothing visible
-- changes for normal use (lib/media/supabase.ts, withSocial()).

drop policy if exists "Review likes are readable by everyone" on public.review_likes;
drop policy if exists "Likes on reviews you can see are readable" on public.review_likes;
create policy "Likes on reviews you can see are readable"
  on public.review_likes for select
  to anon, authenticated
  using (
    user_id = (select auth.uid())
    or exists (select 1 from public.logs l where l.id = log_id)
  );
