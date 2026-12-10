-- Révise, PLAN 5.7: explanation levels on your own cards.
-- Run this AFTER 20261205100000_study_slots.sql, in the same Supabase project.
--
-- Each card can hold an optional explanation in up to three versions:
-- quick (Rapide), standard, and detailed (Pas à pas). '' = not written.
-- The table's existing rules (only your own cards) already cover these
-- columns, and so do its grants: nothing else to change.
alter table public.study_cards
  add column if not exists explain_quick text not null default '' check (char_length(explain_quick) <= 4000),
  add column if not exists explain_standard text not null default '' check (char_length(explain_standard) <= 4000),
  add column if not exists explain_detailed text not null default '' check (char_length(explain_detailed) <= 4000);
