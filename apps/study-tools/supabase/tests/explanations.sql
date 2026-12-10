-- PLAN 5.7: card explanations. Runs first (alphabetical), with its own
-- pretend people: Gus (a1...) and Hana (a2...).
reset role;
insert into auth.users (id, email) values
  ('a1a1a1a1-0000-0000-0000-000000000007', 'gus@test.co'),
  ('a2a2a2a2-0000-0000-0000-000000000008', 'hana@test.co');

set role authenticated;
select test_login('a1a1a1a1-0000-0000-0000-000000000007');
insert into study_courses (id, name, code) values ('c0000000-0000-0000-0000-0000000000a1', 'Bio', 'BIO');
insert into study_decks (id, course_id, name) values ('d0000000-0000-0000-0000-0000000000a1', 'c0000000-0000-0000-0000-0000000000a1', 'Cellule');
insert into study_cards (id, deck_id, front, back) values ('e0000000-0000-0000-0000-0000000000a1', 'd0000000-0000-0000-0000-0000000000a1', 'ATP ?', 'Énergie');

do $$ begin
  if (select explain_quick || explain_standard || explain_detailed from study_cards) <> '' then
    raise exception 'a new card should have empty explanations';
  end if;
  update study_cards set explain_detailed = 'Étape 1 : ...';
  if (select explain_detailed from study_cards) <> 'Étape 1 : ...' then raise exception 'Gus could not write an explanation'; end if;
  raise notice 'ok - explanations start empty and the owner can write them';
end $$;

do $$ begin
  update study_cards set explain_standard = repeat('x', 4001);
  raise exception 'a 4001-character explanation was accepted';
exception when check_violation then
  raise notice 'ok - explanations are at most 4000 characters';
end $$;

select test_login('a2a2a2a2-0000-0000-0000-000000000008');
do $$
declare changed integer;
begin
  update study_cards set explain_quick = 'hacked';
  get diagnostics changed = row_count;
  if changed <> 0 or (select count(*) from study_cards) <> 0 then raise exception 'Hana reached Gus''s card'; end if;
  raise notice 'ok - Hana cannot read or change Gus''s explanations';
end $$;
reset role;
