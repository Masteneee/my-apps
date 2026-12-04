-- Security hardening (2026-12-04 security check). Run AFTER the earlier files.
--
-- avatar_url had no rule, unlike cover_url. The app doesn't show avatars yet,
-- but when it does, a "javascript:..." or plain http address must never be
-- stored. Same rule as cover_url: https only, and a sane length.
-- "not valid" + "validate": old rows are checked too, without locking the table long.
alter table public.profiles drop constraint if exists profiles_avatar_url_https;
alter table public.profiles add constraint profiles_avatar_url_https
  check (avatar_url is null or (avatar_url like 'https://%' and char_length(avatar_url) <= 500)) not valid;
alter table public.profiles validate constraint profiles_avatar_url_https;
