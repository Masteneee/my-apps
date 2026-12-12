-- Media Log: only the server may add titles to the shared media_items table.
--
-- RUN THIS ONLY AFTER SUPABASE_SECRET_KEY is set where the app runs
-- (.env.local and Vercel), see docs/SETUP-NEEDED.md. Before that, logging a title
-- nobody has logged yet would fail.
--
-- Why: until now any logged-in user could insert a row with any title and
-- cover, and everyone would see the first copy saved ("cache poisoning").
-- Now /api/media/cache checks the title with its source (TMDB, AniList...)
-- and saves it with the secret key, which skips these rules. Users can still
-- READ every title, as before.
--
-- Safe to run twice.

drop policy if exists "Logged-in users can cache media items" on public.media_items;
revoke insert on public.media_items from authenticated;
revoke insert on public.media_items from anon;

-- Nothing else changes: "Media items are readable by everyone" stays, and
-- there is still no update or delete policy for users.
