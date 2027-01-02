-- What "Ramener une sauvegarde" and "Annuler" need from the database:
-- rows with our own ids and dates, and deleting one answer.
reset role;
insert into auth.users (id, email) values
  ('aaaaaaaa-0000-0000-0000-0000000000b1', 'ana-backup@test.co'),
  ('bbbbbbbb-0000-0000-0000-0000000000b2', 'ben-backup@test.co');

set role authenticated;
select test_login('aaaaaaaa-0000-0000-0000-0000000000b1');
insert into study_courses (id, name, code, exam_dates) values ('c0000000-0000-0000-0000-0000000000b1', 'Chimie', '', '{2027-05-20}');
insert into study_decks (id, course_id, name) values ('d0000000-0000-0000-0000-0000000000b1', 'c0000000-0000-0000-0000-0000000000b1', 'Moles');
insert into study_cards (id, deck_id, front, back, explain_quick, explain_standard, explain_detailed, created_at)
  values ('e0000000-0000-0000-0000-0000000000b1', 'd0000000-0000-0000-0000-0000000000b1', 'q', 'r', 'note', '', '', '2026-12-01T12:00:00Z');
insert into study_reviews (id, card_id, grade, reviewed_at, interval_days, ease)
  values ('f0000000-0000-0000-0000-0000000000b1', 'e0000000-0000-0000-0000-0000000000b1', 3, '2026-12-02T12:00:00Z', 1, 2.5);

do $$ begin
  if (select reviewed_at from study_reviews where id = 'f0000000-0000-0000-0000-0000000000b1') <> '2026-12-02T12:00:00Z' then
    raise exception 'the old date was lost';
  end if;
  raise notice 'ok - a backup keeps its dates';
end $$;

select test_login('bbbbbbbb-0000-0000-0000-0000000000b2');
do $$
declare changed integer;
begin
  delete from study_reviews where id = 'f0000000-0000-0000-0000-0000000000b1';
  get diagnostics changed = row_count;
  if changed <> 0 then raise exception 'Ben took back Ana''s answer'; end if;
  raise notice 'ok - Ben cannot take back Ana''s answer';
end $$;

select test_login('aaaaaaaa-0000-0000-0000-0000000000b1');
do $$
declare changed integer;
begin
  delete from study_reviews where id = 'f0000000-0000-0000-0000-0000000000b1';
  get diagnostics changed = row_count;
  if changed <> 1 then raise exception 'Ana cannot take back her answer'; end if;
  raise notice 'ok - Ana can take back her own answer';
end $$;
reset role;
