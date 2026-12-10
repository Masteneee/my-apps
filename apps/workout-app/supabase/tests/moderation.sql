-- Task 5.5: tests for the 18+ rule, reports and admins. Its own pretend
-- people: Kai (5..., the admin), Lou (6..., a member) and Max (7..., logged
-- in but never joined the community).

reset role;
insert into auth.users (id, email) values
  ('55555555-0000-0000-0000-000000000011', 'kai@test.co'),
  ('66666666-0000-0000-0000-000000000012', 'lou@test.co'),
  ('77777777-0000-0000-0000-000000000013', 'max@test.co');
-- Kai becomes admin the only way possible: as the owner (the SQL Editor).
insert into community_admins (user_id) values ('55555555-0000-0000-0000-000000000011');

-- ---------- Joining ----------
set role authenticated;
select test_login('66666666-0000-0000-0000-000000000012');
do $$ begin
  if public.community_is_member() then raise exception 'Lou is a member before joining'; end if;
end $$;
insert into community_members (user_id) values ('66666666-0000-0000-0000-000000000012');
do $$ begin
  if not public.community_is_member() then raise exception 'joining did not work'; end if;
  raise notice 'ok - confirming 18+ makes you a member';
end $$;

do $$ begin
  insert into community_members (user_id) values ('77777777-0000-0000-0000-000000000013');
  raise exception 'Lou signed Max up';
exception when insufficient_privilege then
  raise notice 'ok - nobody can join for someone else';
end $$;

do $$ begin
  insert into community_admins (user_id) values ('66666666-0000-0000-0000-000000000012');
  raise exception 'Lou made herself admin';
exception when insufficient_privilege then
  raise notice 'ok - nobody can make themselves admin from the app';
end $$;

insert into community_routines (source_id, title, author_name, routine)
values ('l1', 'Lou''s plan', 'Lou', '{"exercises": []}');
insert into community_comments (post_id, author_name, body)
select id, 'Lou', 'Buy cheap pills at example.com' from community_routines where source_id = 'l1';

-- ---------- Not a member: sees nothing, can't post ----------
select test_login('77777777-0000-0000-0000-000000000013');
do $$ begin
  if (select count(*) from community_routines) <> 0 then raise exception 'Max sees posts without joining'; end if;
  if (select count(*) from community_comments) <> 0 then raise exception 'Max sees comments without joining'; end if;
  raise notice 'ok - not joined: no posts, no comments';
end $$;
do $$ begin
  insert into community_routines (source_id, title, author_name, routine) values ('m1', 'Max', 'Max', '{"exercises": []}');
  raise exception 'Max posted without joining';
exception when insufficient_privilege then
  raise notice 'ok - not joined: cannot post';
end $$;

-- ---------- Reports ----------
select test_login('55555555-0000-0000-0000-000000000011');
-- Kai is admin but must still join to take part, like everyone.
insert into community_members (user_id) values ('55555555-0000-0000-0000-000000000011');
insert into community_reports (comment_id, reason, note)
select id, 'spam', 'selling pills' from community_comments where body like 'Buy cheap%';

do $$ begin
  insert into community_reports (comment_id, reason)
  select id, 'spam' from community_comments where body like 'Buy cheap%';
  raise exception 'the same person reported the same comment twice';
exception when unique_violation then
  raise notice 'ok - one report per person per thing';
end $$;

do $$ begin
  insert into community_reports (reason) values ('spam');
  raise exception 'a report about nothing was accepted';
exception when check_violation then
  raise notice 'ok - a report must be about a post or a comment';
end $$;

do $$ begin
  insert into community_reports (post_id, reason) select id, 'because' from community_routines where source_id = 'l1';
  raise exception 'an unknown reason was accepted';
exception when check_violation then
  raise notice 'ok - only the listed reasons are accepted';
end $$;

-- Lou can't see Kai's report, nor hide anything.
select test_login('66666666-0000-0000-0000-000000000012');
do $$ begin
  if (select count(*) from community_reports) <> 0 then raise exception 'Lou can see who reported her'; end if;
  raise notice 'ok - reports are private (only the reporter and admins see them)';
end $$;
do $$ begin
  perform public.community_set_comment_hidden((select id from community_comments limit 1), true);
  raise exception 'Lou hid a comment without being admin';
exception when insufficient_privilege then
  raise notice 'ok - only admins can hide things';
end $$;
do $$ begin
  update community_routines set hidden = true where source_id = 'l1';
  raise exception 'Lou changed hidden by hand';
exception when insufficient_privilege then
  raise notice 'ok - nobody can change hidden by hand';
end $$;

-- ---------- The admin hides the spam ----------
select test_login('55555555-0000-0000-0000-000000000011');
do $$ begin
  if (select count(*) from community_reports) <> 1 then raise exception 'the admin should see the report'; end if;
end $$;
select public.community_set_comment_hidden((select comment_id from community_reports limit 1), true);
select public.community_set_post_hidden((select id from community_routines where source_id = 'l1'), true);
delete from community_reports;
do $$ begin
  if (select count(*) from community_comments where hidden) <> 1 then raise exception 'the admin should still see the hidden comment'; end if;
  if exists (select 1 from community_reports) then raise exception 'the report was not dismissed'; end if;
  raise notice 'ok - the admin sees reports, hides things and dismisses the report';
end $$;

-- A member who isn't the author no longer sees them.
reset role;
insert into community_members (user_id) values ('77777777-0000-0000-0000-000000000013');
set role authenticated;
select test_login('77777777-0000-0000-0000-000000000013');
do $$ begin
  if (select count(*) from community_routines where source_id = 'l1') <> 0 then raise exception 'Max sees the hidden post'; end if;
  if (select count(*) from community_comments) <> 0 then raise exception 'Max sees the hidden comment'; end if;
  raise notice 'ok - hidden posts and comments disappear for other members';
end $$;

-- The author still sees their own (the app tells them it was hidden).
select test_login('66666666-0000-0000-0000-000000000012');
do $$ begin
  if (select count(*) from community_routines where source_id = 'l1' and hidden) <> 1 then raise exception 'Lou should see her hidden post'; end if;
  raise notice 'ok - the author still sees their hidden post';
end $$;

-- ---------- Logged out ----------
reset role;
set role anon;
select test_login(null);
do $$ begin
  perform count(*) from community_reports;
  raise exception 'logged-out visitors can read reports';
exception when insufficient_privilege then
  raise notice 'ok - logged-out visitors cannot read reports';
end $$;
do $$ begin
  perform public.community_set_post_hidden('00000000-0000-0000-0000-000000000000', true);
  raise exception 'logged-out visitors can call the admin function';
exception when insufficient_privilege then
  raise notice 'ok - logged-out visitors cannot call admin functions';
end $$;

reset role;
delete from auth.users where id in ('55555555-0000-0000-0000-000000000011', '66666666-0000-0000-0000-000000000012', '77777777-0000-0000-0000-000000000013');
