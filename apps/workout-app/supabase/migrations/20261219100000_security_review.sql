-- Rep Book (workout-app): security review, December 2026.
-- Run this AFTER 20261211100000_delete_my_account.sql, same project.
--
-- THE HOLE: hiding a post (moderation) only hid the post itself. Everything
-- attached to it stayed open:
--   * its comments were still readable by every member who knew the post's
--     id. Ids are easy to get: a fork of the hidden post keeps it in
--     forked_from, and anyone who saw the post before it was hidden has it.
--     So a hidden "buy pills here" post could keep its whole conversation
--     (with the link quoted in replies) visible to everyone.
--   * members could still add new comments and upvotes to a hidden post.
--
-- THE FIX: a comment, a new comment and a new vote now also need the POST to
-- be visible to you. "exists (select 1 from community_routines ...)" runs
-- with the post table's own rules (the "Members read posts" policy), so it
-- is true only when you are allowed to see that post: it isn't hidden, or
-- it's yours, or you're an admin. We reuse that rule instead of copying it,
-- so the two can never disagree.
--
-- What stays the same: you always see your own comments (so you can still
-- delete them), admins see everything, and the author of a hidden post still
-- sees it and its comments (the app tells them it was hidden).
-- Tested in supabase/tests/security_review.sql.

-- ---------- Reading comments ----------
drop policy "Members read comments" on public.community_comments;
create policy "Members read comments" on public.community_comments
  for select to authenticated using (
    (select public.community_is_member())
    and (
      (select auth.uid()) = user_id
      or (select public.community_is_admin())
      or (
        not hidden
        -- The post this comment is under must be visible to you too.
        and exists (select 1 from public.community_routines p where p.id = community_comments.post_id)
      )
    )
  );

-- ---------- Writing comments ----------
drop policy "Members comment as themselves" on public.community_comments;
create policy "Members comment as themselves" on public.community_comments
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and (select public.community_is_member())
    and exists (select 1 from public.community_routines p where p.id = community_comments.post_id)
  );

-- ---------- Voting ----------
drop policy "Members vote as themselves" on public.community_votes;
create policy "Members vote as themselves" on public.community_votes
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and (select public.community_is_member())
    and exists (select 1 from public.community_routines p where p.id = community_votes.post_id)
  );
