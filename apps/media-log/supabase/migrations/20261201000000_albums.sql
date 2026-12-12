-- Albums: a seventh media type ("album"), found through MusicBrainz ("musicbrainz").
--
-- How to use: run the earlier files first, then: Supabase dashboard > SQL Editor >
-- New query > paste this whole file > Run. Running it twice is safe.
--
-- The original media_items table only allowed 6 types and 4 sources (its `check` rules).
-- Postgres named those inline checks itself: <table>_<column>_check. We drop them
-- and add them back with the new values. Albums have no progress unit (like
-- movies, you log an album as a whole), so `logs` doesn't change.
-- KEEP IN SYNC with MEDIA_TYPES / MEDIA_SOURCES in lib/media/types.ts.

alter table public.media_items drop constraint if exists media_items_type_check;
alter table public.media_items add constraint media_items_type_check
  check (type in ('movie', 'series', 'anime', 'manga', 'book', 'game', 'album'));

alter table public.media_items drop constraint if exists media_items_source_check;
alter table public.media_items add constraint media_items_source_check
  check (source in ('tmdb', 'anilist', 'openlibrary', 'igdb', 'musicbrainz'));
