-- Real-database tests for the study_ security rules (added 2026-12-04).
-- Run from the repo root:  tools/supabase-test/run.sh apps/study-tools

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'ana@test.co'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'ben@test.co');

set role authenticated;
select test_login('aaaaaaaa-0000-0000-0000-000000000001');
insert into study_courses (id, name, code) values ('c0000000-0000-0000-0000-000000000001', 'Calcul 2', 'MAT-203');
insert into study_decks (id, course_id, name) values ('d0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'Intégrales');
insert into study_cards (id, deck_id, front, back) values ('e0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'x^2 ?', 'x^3/3');
insert into study_reviews (card_id, grade) values ('e0000000-0000-0000-0000-000000000001', 3);

do $$ begin
  if (select count(*) from study_cards) <> 1 then raise exception 'Ana should see her card'; end if;
  raise notice 'ok - Ana can make a course, deck, card and review';
end $$;

select test_login('bbbbbbbb-0000-0000-0000-000000000002');
do $$
declare changed integer;
begin
  if (select count(*) from study_courses) + (select count(*) from study_decks)
     + (select count(*) from study_cards) + (select count(*) from study_reviews) <> 0 then
    raise exception 'Ben can see Ana''s study data';
  end if;
  update study_cards set back = 'hacked';
  get diagnostics changed = row_count;
  if changed <> 0 then raise exception 'Ben edited Ana''s card'; end if;
  delete from study_courses;
  get diagnostics changed = row_count;
  if changed <> 0 then raise exception 'Ben deleted Ana''s course'; end if;
  raise notice 'ok - Ben cannot see, edit or delete Ana''s data';
end $$;

-- The parent check: Ben guesses Ana's deck id and tries to add a card to it.
do $$ begin
  insert into study_cards (deck_id, front, back) values ('d0000000-0000-0000-0000-000000000001', 'spam', 'spam');
  raise exception 'Ben added a card to Ana''s deck';
exception when insufficient_privilege then
  raise notice 'ok - Ben cannot add a card to Ana''s deck, even knowing its id';
end $$;

do $$ begin
  insert into study_reviews (card_id, grade) values ('e0000000-0000-0000-0000-000000000001', 1);
  raise exception 'Ben reviewed Ana''s card';
exception when insufficient_privilege then
  raise notice 'ok - Ben cannot add reviews to Ana''s cards';
end $$;

reset role;
set role anon;
select test_login(null);
do $$ begin
  perform count(*) from study_cards;
  raise exception 'logged-out visitors can read cards';
exception when insufficient_privilege then
  raise notice 'ok - logged-out visitors get no access';
end $$;
