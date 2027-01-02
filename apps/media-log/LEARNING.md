# LEARNING.md: Media Log

## Stage 1: Skeleton + accounts (2026-11-05)

### What we built
A Next.js app with a dark, responsive layout and a nav bar. You can sign up with email and password,
pick a username, and see your (empty) profile at `/u/username`. Login and logout work, and a "Continue
with Google" button is wired to Supabase. Because there is no Supabase project yet, the app has two
backends behind one interface: the real Supabase one (used when the keys are in `.env.local`) and a
fake "demo mode" one that saves everything in your browser. A SQL file creates the `profiles` table
with Row Level Security, ready to paste into Supabase. A GitHub Actions workflow runs lint, tests and
the build on every push.

### New concepts

**Next.js and the App Router.** Next.js is a framework on top of React. With the App Router, folders in
`app/` become URLs: `app/login/page.tsx` is `/login`. `app/layout.tsx` wraps every page, which is why
the nav bar shows up everywhere without being repeated in each page.

**Dynamic routes.** A folder name in square brackets, like `app/u/[username]/`, matches any value.
Visiting `/u/filmfan` runs that one page with `params.username = "filmfan"`. That's how every user gets
a profile page without us making a file per user.

**Server Components vs Client Components.** By default a component runs on the server and is sent to
the browser as plain HTML (fast, no JavaScript). A file starting with `"use client"` also runs in the
browser, so it can use clicks, typing, `useState` and `localStorage`. Our forms, the nav bar and the
profile view are client components because they need the login session, which lives in the browser.

**React state, effects and context.** `useState` stores a value that, when changed, redraws the
component (like the text in an input). `useEffect` runs code after the component appears, for things
like "load this profile" or "redirect to /login". `createContext` + `useAuth()` (in
`components/AuthProvider.tsx`) share "who is logged in" with every component, instead of passing it
down by hand through each one.

**An interface with two implementations.** `lib/auth/types.ts` defines `AuthService`: a list of
functions (sign up, sign in, create profile...) without saying how they work. `mock.ts` and
`supabase.ts` both follow that list. `lib/auth/index.ts` picks one, and the pages only ever call
`getAuthService()`. So when you add your Supabase keys, no page needs to change. Stage 3 uses the same
idea for search sources (it's called the adapter pattern).

**Supabase Auth.** Supabase is a hosted Postgres database plus a login system. It stores passwords
safely (hashed), handles "confirm your email" links and Google login, and gives the browser a session
token. We never see or store passwords ourselves in Supabase mode.

**Row Level Security (RLS).** The browser talks to the database directly using a public "anon" key, so
anybody could copy that key. RLS is what keeps data safe anyway: with it on, every row is locked unless
a *policy* allows the action. Our policies say "anyone can read profiles" and "you can only insert or
update the row whose `id` equals your own user id (`auth.uid()`)". The checks in our TypeScript are
just for friendly messages; RLS is the real lock.

**Environment variables.** Settings that change between computers (like API keys) live in `.env.local`,
which git ignores, so secrets never end up on GitHub. `.env.example` lists the names with no values.
Variables starting with `NEXT_PUBLIC_` are copied into the browser code, so only put public values
there (the anon key is public by design; the `service_role` key never is).

**localStorage.** A small key-value store built into every browser. The demo backend saves a JSON
"database" under one key (`media-log:mock-db`). It survives reloads but stays in that one browser.
You can see it in DevTools > Application > Local Storage.

**Tests with a fake storage (dependency injection).** `createMockAuthService(storage)` receives the
storage as an argument instead of grabbing `window.localStorage` itself. In the browser we pass
localStorage; in tests we pass `createMemoryStorage()`, a plain JavaScript `Map`. That's why the tests
run in Node in a fraction of a second, with no browser.

**ESLint and GitHub Actions.** ESLint reads the code and flags common mistakes (like breaking React's
hook rules). GitHub Actions is a free computer at GitHub that runs `npm ci`, lint, tests and build each
time you push, and shows a red X on the commit if something broke.

### New dependencies (and why)
- `next`, `react`, `react-dom`: the framework and the UI library (the default stack).
- `@supabase/supabase-js`: talks to Supabase (login, sessions, database). Writing this ourselves would
  mean handling tokens, refresh and Google's OAuth flow by hand.
- `typescript`, `@types/node`, `@types/react`, `@types/react-dom` (dev only): type checking.
- `tailwindcss` + `@tailwindcss/postcss` (dev only): the styling classes, plugged into the build.
- `eslint` + `eslint-config-next` (dev only): `npm run lint` with Next.js's recommended rules.
- `vitest` (dev only): runs the tests.

We did NOT add `@supabase/ssr` (server-side sessions). Everything that needs the session runs in the
browser, which keeps this stage simpler. We may add it later if we need server-side pages.

### Files and what each one does
- `package.json` / `package-lock.json` dependencies and the `npm run ...` scripts.
- `tsconfig.json` TypeScript settings; `@/` means "the app folder" in imports.
- `next.config.ts` Next.js settings (empty for now).
- `postcss.config.mjs` plugs Tailwind into the build.
- `eslint.config.mjs` lint rules.
- `vitest.config.mts` tells Vitest to run `lib/**/*.test.ts` in Node.
- `.gitignore` keeps `node_modules/`, `.next/` and `.env.local` out of git.
- `.env.example` the two Supabase settings, empty.
- `supabase/migrations/20261105000000_profiles.sql` the `profiles` table, its rules and RLS policies.
- `lib/auth/types.ts` the `AuthService` interface and the `AuthUser` / `Profile` types.
- `lib/auth/validation.ts` username, display name, email and password checks, plus username suggestions.
- `lib/auth/mock.ts` the demo backend (localStorage).
- `lib/auth/supabase.ts` the real backend, plus turning Supabase errors into friendly sentences.
- `lib/auth/index.ts` picks the backend from the environment variables.
- `lib/auth/*.test.ts` 39 tests for the files above.
- `app/layout.tsx` the frame around every page (banner, nav bar, `<main>`).
- `app/globals.css` loads Tailwind and sets the dark colour scheme.
- `app/icon.svg` the browser tab icon.
- `app/page.tsx` home page.
- `app/signup/page.tsx`, `app/login/page.tsx` the two account pages.
- `app/onboarding/page.tsx` "pick a username", or forwards you to your profile.
- `app/u/[username]/page.tsx` the public profile route.
- `app/not-found.tsx` the 404 page.
- `components/AuthProvider.tsx` shares the logged-in user and their profile with every component.
- `components/NavBar.tsx` top bar with Log in / Sign up or My profile / Log out.
- `components/DemoBanner.tsx` the yellow "demo mode" strip.
- `components/AuthForm.tsx` the email + password form used by both login and sign up.
- `components/GoogleButton.tsx` "Continue with Google" (disabled in demo mode).
- `components/UsernameForm.tsx` username + display name form with live validation.
- `components/ProfileView.tsx` the profile page content (avatar letter, name, counters, empty state).
- `../../.github/workflows/media-log.yml` the CI workflow.

### Most important lines
```ts
return url?.trim() && anonKey?.trim() ? "supabase" : "mock";
```
In `lib/auth/index.ts`: both Supabase values filled in means the real backend, anything else means demo
mode. This single line is why the app works with zero setup.

```sql
with check ((select auth.uid()) = id);
```
In the SQL file: a new profile row is only accepted if its `id` is the id of the person sending the
request. Nobody can create a profile for someone else, even with the public key.

```ts
const profileIsCurrent = loaded !== null && loaded.userId === userId;
```
In `AuthProvider.tsx`: we remember which user a loaded profile belongs to, so after logging out and in
as someone else we never show the previous person's profile for a split second.

### Decisions
- Usernames are stored lowercase and checked by the same rule in TypeScript and in SQL
  (`^[a-z][a-z0-9_]{2,19}$`), so `/u/FilmFan` and `/u/filmfan` are the same page.
- Every sign in (email or Google) lands on `/onboarding`, which decides: pick a username, or go to your
  profile. One place for that logic instead of three.
- Profiles are loaded in the browser, not on the server, because in demo mode the data only exists in
  the browser. The cost: the profile page shows "Loading..." for a moment.
- Dark theme only for now (no toggle), as the plan asks for "dark theme".
- Demo mode stores passwords in plain text in localStorage. That's acceptable only because it's a
  throwaway local demo; Supabase mode never stores passwords in the app.

### Practice exercise
Add `"movies"` to the reserved usernames in `lib/auth/validation.ts`. Then add a test in
`lib/auth/validation.test.ts` that checks `validateUsername("Movies")` is not ok, and run `npm test`.
Bonus: in the browser (demo mode), open DevTools > Application > Local Storage, find
`media-log:mock-db`, and read the JSON. Can you spot your profile? Why is it a bad idea to keep real
passwords there?

### Quiz
1. Why is it safe that the Supabase anon key is visible in the browser code?
2. What would break if `app/u/[username]` were named `app/u/username` (no brackets)?
3. Why does `createMockAuthService` take `storage` as an argument?

Answers
1. The anon key can only do what the RLS policies allow: read profiles, and create or edit only your own.
2. It would only match the exact URL `/u/username`, not `/u/filmfan`.
3. So tests can give it a fake in-memory storage and run without a browser.

## Stage 2: Database + movies (2026-11-05)

### What we built
You can now search for a movie, log it with a status (Want to watch, Watched, Dropped...), a rating
from half a star to 5 stars, a review, a "watched on" date and a rewatch flag, then see it in a poster
grid on your profile. The Movies counter on the profile is real. A second SQL file creates the rest of
the data model from PLAN.md (`media_items`, `logs`, `lists`, `list_items`, `follows`), every table with
Row Level Security. Lists and follows have no screens yet (Stage 5), but their tables and rules exist.

Same trick as Stage 1, used twice:
- **Logs** go through a `MediaStore` interface with a Supabase version and a localStorage demo version.
- **Movie search** goes through a `MovieSearch` interface with a real TMDB version (when a TMDB key is
  set) and a "saved sample" version (about a dozen famous movies, used when no key is set). The search
  page shows a yellow "Sample data" note in that case.

### New concepts

**Tables that point to each other (foreign keys).** A log doesn't copy the movie's title; it stores
`media_item_id`, the id of a row in `media_items`. `references public.media_items (id)` makes Postgres
refuse a log that points to a movie that doesn't exist. `on delete cascade` means "if the thing I point
to is deleted, delete me too", so deleting an account cleans up its profile, logs, lists and follows.

**Constraints: letting the database say no.** `unique (source, type, source_id)` means the same TMDB
movie is cached only once, no matter how many people log it. `check (...)` rules refuse bad values even
if our TypeScript has a bug: the rating must be between 0.5 and 5 and `rating * 2` must be a whole
number (that's "half steps" in math form). A primary key made of two columns, like
`primary key (follower_id, following_id)`, means "you can follow someone only once".

**Indexes.** An index is like the index at the back of a book: instead of reading every log to find
yours, Postgres jumps straight to them. We add one for "this user's logs, newest first" (the profile
page) and one for "all logs of this movie" (needed for average ratings in Stage 4).

**RLS, part 2: `using` vs `with check`, and policies that look at another table.** Stage 1 explained
RLS (every row locked unless a policy allows it). Two new ideas: `using (...)` decides which EXISTING
rows you may see, update or delete; `with check (...)` decides whether a NEW or CHANGED row is allowed.
The update policy on `logs` has both, so you can't edit someone else's log, and you can't edit yours
to hand it to someone else. `list_items` has no `user_id`, so its policies ask "does this item's list
belong to you?" with `exists (select 1 from lists l where l.id = list_id and l.user_id = auth.uid())`.
Lists also show a policy that depends on the data: `is_public or auth.uid() = user_id` (public lists
for everyone, private ones only for you).

**Route Handlers: code that only runs on the server.** `app/api/movies/search/route.ts` is a URL that
returns JSON instead of a page. The browser calls `/api/movies/search?q=interstellar`; our server then
calls TMDB with the key and sends back the results. The key lives in `process.env.TMDB_READ_ACCESS_TOKEN`
(no `NEXT_PUBLIC_` prefix), so Next.js never copies it into browser code. `import "server-only"` in
`lib/tmdb/server.ts` is a safety net: the build fails if a browser component ever imports that file.

**Converting outside data into our own type.** TMDB says `release_date: "2014-11-05"` and
`poster_path: "/abc.jpg"`; our app wants `year: 2014` and a full `coverUrl`. `lib/tmdb/convert.ts` is the
only file that knows TMDB's field names. The sample search returns data in TMDB's exact shape and goes
through the same converter, so the sample really tests the real path. This is the start of the adapter
pattern that Stage 3 builds on (one converter per source, all producing `MediaResult`).

**Don't trust data from the internet: `unknown` and type guards.** `convertTmdbSearchResponse` takes
`json: unknown`, which forces us to check before using it. `looksLikeMovie(value): value is TmdbMovie` is
a "type guard": it checks the value at runtime, and if it returns true, TypeScript treats the value as a
`TmdbMovie`. Broken entries are skipped instead of crashing the page.

**Caching only what's used.** We never copy TMDB's catalog. The first time anyone logs a movie, we save
a small copy (`media_items`) so profiles load without asking TMDB again. The Supabase store first looks
for the cached copy, and only inserts if there is none (and if two people insert at the same moment,
the unique rule makes one fail with code `23505`, and that one just reads the other's copy).

**Fake `fetch` in tests.** `createTmdbMovieSearch(credentials, fetchFn)` takes `fetch` as a parameter
(dependency injection again, like the storage in Stage 1). Tests pass `vi.fn(...)`, a fake that answers
with the saved sample, and can check which URL was called. No internet, no key, same result every time.

**Numbers with decimals are tricky.** In JavaScript `0.1 + 0.2` is `0.30000000000000004`, because
computers store numbers in binary and 0.1 has no exact binary form (like 1/3 in decimal). Halves are
safe (0.5 is exactly 1/2 in binary), so `Number.isInteger(value * 2)` is an exact "is it a half step?"
check. If we ever wanted 0.1 steps, this trick would break and we'd compare with a small tolerance
instead. The SQL rule is written the same way (`rating * 2 = floor(rating * 2)`), so both sides agree.

**Local date vs UTC.** `new Date().toISOString()` gives the date in London's time zone (UTC). At 9 p.m. in
Montreal that's already "tomorrow", so the "watched on" field would default to the wrong day.
`localToday()` builds the date from `getFullYear()`, `getMonth()` and `getDate()`, which use your own
time zone.

**`useRef` for "which answer is the latest?"** If you search "matrix" then quickly "parasite", the
answers can come back in the wrong order. `MovieSearch` numbers each request in a `useRef` (a value React
keeps between renders without redrawing) and ignores any answer that isn't for the latest number.

### New dependencies
None. `server-only` is handled by Next.js itself, and Vitest's `vi.fn` was already installed.

### Files and what each one does
- `supabase/migrations/20261105010000_media_logs_lists_follows.sql` the 5 new tables, their rules,
  indexes and RLS policies. Run it after the profiles file.
- `lib/media/types.ts` `MediaResult` (a search result), `MediaItem` and `Log` (database rows), and the
  `MediaStore` interface.
- `lib/media/validation.ts` rating check, `validateLogInput` (all form rules in one place), dates.
- `lib/media/display.ts` stars text, status words, "newest log per movie", counts per type.
- `lib/media/mock.ts` the demo store (localStorage key `media-log:mock-media`).
- `lib/media/supabase.ts` the real store, plus friendly database error messages.
- `lib/media/index.ts` picks the store (same rule as auth).
- `lib/supabase/client.ts` the ONE Supabase client, now shared by auth and the media store.
- `lib/auth/supabase.ts`, `lib/auth/index.ts` changed to use that shared client instead of making their own.
- `lib/tmdb/types.ts` the shape of TMDB's search answer.
- `lib/tmdb/convert.ts` TMDB answer -> `MediaResult[]`.
- `lib/tmdb/search.ts` the `MovieSearch` interface, the real TMDB search, the sample search, and
  building the TMDB request (token in a header, or API key in the URL).
- `lib/tmdb/sample-search-response.json` the saved sample: 13 movies in TMDB's exact format.
- `lib/tmdb/server.ts` server-only: reads the TMDB key from the environment and picks real or sample.
- `lib/**/*.test.ts` 54 new tests (93 in total): converter, TMDB request + fake fetch, sample search,
  rating and log validation, the demo store, display helpers.
- `app/api/movies/search/route.ts` the route handler `GET /api/movies/search?q=...`.
- `app/search/page.tsx` the `/search` page.
- `components/MovieSearch.tsx` search box, sample-data note, results, success message.
- `components/LogMovieForm.tsx` status, rating, date, rewatch, review.
- `components/Poster.tsx` a poster image that falls back to the title if it can't load.
- `components/PosterGrid.tsx` the profile's poster grid.
- `components/ProfileView.tsx` now loads the user's logs: real counters and the grid.
- `components/NavBar.tsx` new "Search" link. `components/DemoBanner.tsx` mentions logs.
- `.env.example` new `TMDB_READ_ACCESS_TOKEN` and `TMDB_API_KEY`.

### Most important lines
```sql
rating numeric check (rating between 0.5 and 5 and rating * 2 = floor(rating * 2)),
```
In the migration: the database itself refuses 3.3 stars or 7 stars, whatever the browser sends.

```ts
return credentials ? createTmdbMovieSearch(credentials) : createSampleMovieSearch();
```
In `lib/tmdb/server.ts`: one line decides real TMDB or the sample. The page never knows the difference,
except for the `usesSample` flag that shows the note.

```ts
const LOG_WITH_MEDIA_COLUMNS = `${LOG_COLUMNS}, media:media_items(${MEDIA_COLUMNS})`;
```
In `lib/media/supabase.ts`: one request gets the logs AND the movie each one points to (Supabase follows
the foreign key for us), instead of one extra request per poster.

### Decisions
- `media_items` is unique on `(source, type, source_id)`, not `(source, source_id)` as PLAN.md says,
  because TMDB numbers movies and series separately (movie 550 and series 550 are different things).
- Logging the same movie twice makes two diary entries (that's what a rewatch is). The poster grid and
  the counter show each movie once, using the newest log.
- You can't rate a movie marked "Want to watch". The watched date and rewatch flag are only kept for
  "Watched".
- Logs and follows are readable by everyone (public diaries, like Letterboxd). Private lists are only
  readable by their owner.
- Any logged-in user may add to `media_items`, but nobody can edit or delete a cached item, since other
  people's logs point to it.
- `creators` is empty for movies for now: TMDB's search answer has no director (it needs a second
  request per movie). Stage 3 or 4 can fill it.
- Posters use a plain `<img>`, not Next.js's `<Image>`, to avoid extra config. Stage 7 is the
  performance pass.
- The sample's numbers (popularity, votes) are approximate, and the overviews are written by us.
  The poster addresses are real TMDB paths as far as we know, but couldn't be checked offline; a broken
  one just shows the title.
- TMDB's terms ask for a credit line, so the search page has one.

### Practice exercise
Add a movie to the sample: in `lib/tmdb/sample-search-response.json`, copy one movie block and change it
to *Amélie* (`"id": 194`, `"title": "Amélie"`, `"original_title": "Le Fabuleux Destin d'Amélie Poulain"`,
`"release_date": "2001-04-25"`, `"original_language": "fr"`, `"poster_path": null`). Don't forget the
comma between blocks and update `total_results`. Then add a test in `lib/tmdb/search.test.ts` checking
that searching `amelie` (no accent!) finds it, and run `npm test`. Bonus: why does the poster show the
title instead of an image? (Look at `posterUrl` and `Poster.tsx`.)

### Quiz
1. Why does the browser call `/api/movies/search` instead of calling TMDB directly?
2. A hacker sends `insert into logs (user_id, ...) values ('<your id>', ...)` with their own login.
   What stops it?
3. Why does the sample search go through `convertTmdbSearchResponse` instead of returning
   `MediaResult`s directly?

Answers
1. Calling TMDB from the browser would need the key in the browser, where anyone can read it. The route
   handler keeps it on the server.
2. The insert policy on `logs`: `with check ((select auth.uid()) = user_id)`. Their `auth.uid()` isn't
   your id, so the row is refused.
3. So the sample exercises the exact same code as the real API. If the converter breaks, sample mode
   breaks too, and the tests catch it.

## Stage 3: Unified search (2026-11-05)

### What we built
One search bar for everything. Type `dune` and you get the Dune movie, the Dune book and the Dune games in
one list; chips filter it to one type (All, Movies, Series, Anime, Manga, Books, Games). Four sources are
behind it: TMDB (movies and series), AniList (anime and manga), Open Library (books) and IGDB (games).
When the same thing is found twice (Spirited Away is a TMDB movie AND an AniList anime) it shows once.
You can log any result: the form says "Want to read / Reading / Read" for books, "Want to play / Playing /
Finished" for games, and the profile shows one poster section per type.

Every source also has a **saved sample** of its real answers. TMDB and IGDB use it when their key is
missing; AniList and Open Library (no key needed) use it when the live call fails; and
`MEDIA_LOG_USE_SAMPLES=1` forces it everywhere. The search page lists which sources use samples, and why.

### The plan we followed
1. Move the Stage 2 TMDB code into `lib/sources/`, add series (`/search/tv`), and move the helpers every
   source needs (cleaning text, friendly HTTP errors) into `shared.ts`.
2. Write one `SourceAdapter` contract, then `anilist.ts`, `openlibrary.ts`, `igdb.ts`, each with a live
   version and a sample version that go through the same converter.
3. Write the merge rules as pure functions (`merge.ts`): take turns between types, merge duplicates, best
   title matches first.
4. Run all sources at once (`unified.ts`), choose live/sample from the env (`setup.ts`, `server.ts`), and
   replace `/api/movies/search` with `/api/search`.
5. Make the search page, the log form and the profile work for every type.
6. Tests for every adapter (saved samples, fake `fetch`), the merging and the setup; then the docs.

### New concepts

**The adapter pattern (the big one).** A travel adapter lets a Canadian plug fit a European socket
without changing either. Our adapters do the same with data: each one knows ONE outside API and converts
its answers into our ONE shape, `MediaResult`. TMDB says `release_date`, IGDB says `first_release_date` in
seconds, Open Library says `first_publish_year`; after the adapter, it's just `year` for everyone.

**Why the adapter pattern matters HERE.** Without it, the search page, the merge rules, the log form and
the database code would all need `if TMDB ... else if AniList ...` everywhere, and adding a fifth source
(say, podcasts) would mean touching all of them. With it, everything after the adapters only knows
`MediaResult`, and a new source = one new adapter file + one line in `setup.ts`. It also keeps each API's
weirdness in one place: when IGDB changes a field name, only `igdb.ts` changes. And because every adapter
has the same shape (`source`, `types`, `mode`, `search()`), the unified search can treat them all the same
way, including the sample versions, which are just more adapters.

**Interfaces as contracts (again).** `SourceAdapter` in `lib/sources/types.ts` is the same idea as
`AuthService` (Stage 1) and `MediaStore` (Stage 2): a list of what something must offer, without saying
how. TypeScript refuses an adapter that forgets `types` or returns the wrong thing from `search()`.

**GraphQL (AniList).** A normal ("REST") API has one address per question (`/search/movie`,
`/search/tv`). GraphQL has ONE address, and you POST a query listing exactly the fields you want; the
answer has the same shape as the query. Two GraphQL tricks we use: **aliases** (`anime: Page(...)` and
`manga: Page(...)` ask two questions in one request) and **variables** (`$search`), so the search text is
never glued into the query text.

**Escaping (and why gluing text is dangerous).** IGDB's query language puts the search text between
double quotes: `search "zelda";`. If someone searches `say "hi"`, the quote in the middle would end the
text early and break the query (or worse, add instructions of their own; that's how "injection" attacks
work). `buildIgdbQuery` escapes it (`\"`). AniList avoids the problem entirely with variables, and
`URLSearchParams` does the same job for TMDB and Open Library addresses.

**Running things in parallel, and surviving failures.** `Promise.all([...])` starts all the searches at
once and waits for all of them, so a search takes as long as the SLOWEST source, not the sum of all four.
But `Promise.all` gives up as soon as one promise fails, so `searchOneSource` catches every error itself
and returns it as a status instead. Result: if IGDB is down, you still get movies and books, plus a red
"IGDB: ..." line.

**Fallbacks ("graceful degradation").** When something fails, do the next best thing instead of showing
nothing. AniList and Open Library fall back to their samples when the live call fails. TMDB and IGDB do
NOT fall back when a key is set but wrong: hiding that would make you think your key works. The yellow
note always says which sources use samples and why, so you're never fooled by fake-looking results.

**Timeouts.** `AbortSignal.timeout(8000)` cancels a request after 8 seconds. Without it, one source that
never answers would keep the whole search spinning forever.

**Caching a token in memory (IGDB).** IGDB needs a temporary "access token" from Twitch, valid for about
60 days. Asking for a new one on every search would be slow and rude. `createTwitchTokenProvider` keeps it
in a variable and only asks again a minute before it expires. `server.ts` creates the provider OUTSIDE the
request function, so it lives as long as the server process (a module is loaded once).

**Your own Error class.** `class SourceError extends Error` is an Error with one extra field, `kind`
("refused", "rate-limited", ...). `extends` means "everything an Error has, plus this". The IGDB adapter
checks `err.kind === "refused"` to forget a bad token, which is safer than searching the message text
(someone could reword the message one day).

**Deduplication: deciding "same thing".** Two results are the same item if they share a title (ignoring
case, accents, punctuation; the original title counts too), their types can match (same type, or anime vs
TMDB movie/series), and they have the same year. Remakes (Dune 1984 vs 2021) differ by year, so both stay.
When a year is missing we only merge with a shared creator (same author). When merging, the anime version
wins (it has the episode count and studio) and blanks are filled from the other copy.

**Ranking with a stable sort.** `matchScore` gives 3 for an exact title, 2 for "starts with", 1 for "has
the word", 0 otherwise. Sorting by score keeps equal scores in their previous order (JavaScript's sort is
"stable"), and that previous order is the type-by-type interleaving, so no source can flood the top.

### New dependencies
None. GraphQL is just a POST with JSON (no GraphQL library needed), and everything else uses `fetch`.

### Files and what each one does
- `lib/sources/types.ts` the `SourceAdapter` contract, search filters, `SourceStatus`, `UnifiedSearchResponse`.
- `lib/sources/shared.ts` helpers every adapter uses: `cleanQuery`, `normalizeText`, `cleanYear` (follows the
  database's 1800-2200 rule), `stripHtml`, `fetchJson` (friendly errors + timeout), `SourceError`.
- `lib/sources/tmdb.ts` TMDB adapter: movies AND series now (was `lib/tmdb/` in Stage 2, moved and merged).
- `lib/sources/anilist.ts` AniList adapter (GraphQL): anime and manga.
- `lib/sources/openlibrary.ts` Open Library adapter: books.
- `lib/sources/igdb.ts` IGDB adapter: games, plus the Twitch token step and its memory.
- `lib/sources/samples/*.json` saved answers in each API's real shape: `tmdb-search-movie.json` (16 movies),
  `tmdb-search-tv.json` (10 series), `anilist-search.json` (9 anime + 6 manga), `openlibrary-search.json`
  (12 books), `igdb-games.json` (11 games).
- `lib/sources/merge.ts` interleave by type, dedupe, rank by title match (pure functions).
- `lib/sources/unified.ts` runs the right sources in parallel, handles failures and fallbacks, merges.
- `lib/sources/setup.ts` env variables -> which version of each source (live, sample, fallback).
- `lib/sources/server.ts` server-only: reads the env, keeps the IGDB token between searches.
- `lib/sources/*.test.ts` tests for each adapter (saved samples + fake `fetch`, no live calls), shared
  helpers, merging, the unified search and the setup.
- `app/api/search/route.ts` `GET /api/search?q=...&type=...` (replaces `/api/movies/search`).
- `components/MediaSearch.tsx` (was `MovieSearch.tsx`) filter chips, search box, sample/error notes,
  results with type, creators and episodes/chapters/pages.
- `components/LogMediaForm.tsx` (was `LogMovieForm.tsx`) the same form, with words for each type.
- `components/ProfileView.tsx` one poster section per type. `components/PosterGrid.tsx` per-type status words.
- `app/search/page.tsx` uses `MediaSearch`.
- `lib/media/display.ts` `TYPE_LABELS`, `wordsFor`, `statusLabel`, `unitsLabel`, `groupByType` (replace
  `MOVIE_STATUS_LABELS`). `lib/media/validation.ts` messages no longer say "watched" only.
- `lib/media/*.test.ts` tests for the new helpers, and a demo-store test logging all six types.
- `.env.example` new `IGDB_CLIENT_ID`, `IGDB_CLIENT_SECRET`, `MEDIA_LOG_USE_SAMPLES`.
- Removed: `lib/tmdb/` (moved into `lib/sources/`), `app/api/movies/search/route.ts`.

Tests: 185 in 14 files (93 before this stage).

### Most important lines
```ts
search(query: string, options: SourceSearchOptions): Promise<MediaResult[]>;
```
In `lib/sources/types.ts`: the whole adapter pattern in one line. Whatever the API, the answer is a list
of OUR type.

```ts
const answers = await Promise.all(active.map(({ entry, types }) => searchOneSource(entry, query, { types, limit }, warn)));
```
In `lib/sources/unified.ts`: all sources at once, and `searchOneSource` never throws, so one broken
source can't hide the others.

```ts
if (a.year !== null && b.year !== null) return a.year === b.year;
```
In `lib/sources/merge.ts`: the line that keeps Dune (1984) and Dune (2021) apart while merging Spirited
Away (2001) from TMDB and AniList.

### Decisions
- **Anime beats movie/series when merging.** Spirited Away appears once, as anime (AniList has the episode
  count and studio). To log it as a movie instead, pick the **Movies** chip: AniList isn't asked then.
- **A manga and its anime are never merged**, nor a book and its film: they're different things to log.
- **Light novels are skipped from AniList** (`format_not: NOVEL`): they're books, and Open Library covers
  books, so they'd be listed twice with different types.
- **Keyed sources don't fall back on errors.** A wrong TMDB/IGDB key shows a red error instead of quietly
  showing samples, so you notice and fix it.
- **8 results per type with "All", 20 with one type**, so "All" stays readable.
- **Years before 1800 become "unknown"** (the database refuses them): Don Quixote (1605) can still be
  logged. Counts of 0 become unknown too (the database wants more than 0).
- **Adult content is filtered where the API allows it:** AniList is asked `isAdult: false`, TMDB `include_adult=false`,
  IGDB excludes the "Erotic" theme. Open Library has no such flag.
- **Creators:** anime = main studio, manga = writer/artist (not translators), books = authors, games = the
  developer (not the publisher). TMDB still has none (its search has no director).
- **Sample data is from memory, not downloaded** (the build had no internet). The shapes follow each
  API's documentation; ids, cover addresses and numbers may be slightly off, and the descriptions are
  written by us. A broken cover just shows the title.
- **Live calls are written but untested against the real APIs** (no internet here). They're tested with
  fake `fetch` answers in the real shapes; try them once with internet and keys (see docs/SETUP-NEEDED.md).
- The old `/api/movies/search` route was removed rather than kept next to the new one: only our own page
  used it.

### Practice exercise
Improve the merge rules: right now `isSameItem` thinks "The Hobbit" and "Hobbit" (same year, same author)
are different books. In `lib/sources/merge.ts`, write a small function `withoutLeadingArticle`
that turns `"the witcher"` into `"witcher"` (also `"a "` and `"an "`), and use it inside `titleKeys`. Then
add a test in `merge.test.ts`: `isSameItem` of two books "The Hobbit" (1937, Tolkien) and "Hobbit" (1937,
Tolkien) should be `true`. Run `npm test`. Bonus: does `matchScore("the hobbit", ...)` still give 3 for
"The Hobbit"? Why?

### Quiz
1. Adding a podcast source next month: which files must change, and which must NOT?
2. Why does `searchOneSource` catch errors instead of letting `Promise.all` see them?
3. Why does the IGDB secret never appear in the request to `api.igdb.com`?

Answers
1. A new `lib/sources/podcasts.ts` adapter (+ its sample and tests), one line in `setup.ts`, and `"podcast"`
   in `MEDIA_TYPES`/`MEDIA_SOURCES` (+ the database `check` rules and the words in `display.ts`). The
   search page, the merge rules and the stores don't change: they only know `MediaResult`.
2. `Promise.all` fails as a whole as soon as ONE promise fails, so one broken source would hide every
   other source's results. Caught errors become a status line instead.
3. The secret is only sent to Twitch to get a temporary token. IGDB receives the client id and that token.
   If the token leaked, it would expire; the secret would not.

## Stage 4: Tracking + diary (2026-11-05)

### What we built
- **Progress tracking.** A log can now say how far you are: "Episode 7/24" (series, anime), "Chapter 120/?"
  (manga, total unknown), "Page 270/604 (44%)" or "45%" (books, your choice), "12.5 hours" (games). Movies
  have none. The log form has a progress box when it makes sense, and posters show it while you're in the
  middle of something.
- **Item page** `/media/<type>/<source>-<id>` (e.g. `/media/anime/anilist-16498`): cover, info, everyone's
  average rating, and **My log** with a progress tracker: a quick **+1 ep** button (saved right away), a
  status menu and a progress box. Reaching the last episode marks it "Watched" by itself. **Log it again**
  adds a new diary entry (older ones move under "Earlier").
- **Diary** `/u/<username>/diary`: every log as a timeline grouped by month, newest first. A log goes on the
  day you finished it ("Watched on"), or else the day you logged it.
- Everything works in demo mode (localStorage) AND with Supabase, through the same `MediaStore` interface.

### The plan we followed
1. Add `progress_unit` to the `Log` type and three store methods: `getMediaItem`, `getLogsForItem`, `updateLog`.
2. Write the progress math as pure functions (`lib/media/progress.ts`), plus `planLogUpdate` (the tracker's rules).
3. Write the diary grouping (`diary.ts`), the average rating (`display.ts`) and the item URLs (`links.ts`).
4. Implement the three methods in both stores, and add a NEW migration for the database.
5. Build the pages: progress box in the form, the tracker, the item page, the diary, links from posters.
6. Tests for every rule, then click through the whole thing in a real (headless) browser in demo mode.

### New concepts

**Storing a number AND its unit.** `progress = 45` means nothing alone: 45 pages? 45%? So a log stores two
columns, `progress` and `progress_unit`. We can't guess the unit from the type, because a book can be
tracked in pages (paper) or percent (e-reader). The total (24 episodes) is NOT copied onto the log: it
already lives on the item (`total_units`), and copying it would mean two places that can disagree.

**Migrations only move forward.** We changed the database by adding a new file
(`20261105020000_progress_units.sql`) instead of editing the Stage 2 one. A database that already ran Stage
2 never re-reads that file, so edits there would silently never happen. `alter table ... add column` adds
the unit, and `alter column progress type numeric using progress::numeric` changes whole numbers into
numbers with decimals (for 12.5 hours), telling Postgres how to convert the existing values.

**Checks across columns (and their limits).** A `check` can compare columns of the SAME row: "progress and
progress_unit are both set or both empty", "percent is at most 100", "only hours may have a decimal". But it
can't look at another table, so "episode 30 of a 24-episode anime" is checked by the app
(`validateProgress`), not the database. Knowing which layer can enforce which rule is a big part of design.

**Floats aren't exact.** Computers store decimals in binary, so `0.1 + 0.2` is `0.30000000000000004`. For
hours we round to one decimal (`Math.round(x * 10) / 10`) instead of refusing the value. For percentages we
use `Math.floor`, so 23/24 shows 95% and only 24/24 shows 100% (rounding would show "100%" too early).

**Derived data: compute it, don't store it.** "Everyone's average rating" is not a column: `averageRating()`
works it out from the logs each time. Nothing can go out of date. Each PERSON counts once with their most
recent rating (a `Map` from user id to rating), otherwise someone who logs a movie ten times would count ten
times. Later, with thousands of logs, the database could do this sum for us (see Decisions).

**Time zones and "which day is it?".** `created_at` is stored in UTC (`2026-11-05T02:30:00Z`). In Montreal
that's still Nov 4, 9:30 pm. `diaryDate()` turns it into YOUR calendar day with `localToday()`, so the diary
doesn't put evening logs on the next day. The tests use times at noon UTC, which is the same date in every
time zone from UTC-11 to UTC+11, so they pass on any computer.

**Grouping sorted data in one pass.** `groupDiaryByMonth` first sorts the entries newest first. Then a single
loop only has to ask "is this the same month as the previous one?": if yes, add it to the last group;
if not, start a new group. "YYYY-MM-DD" text sorts like dates, so `localeCompare` is enough.

**Two dynamic segments, and `notFound()`.** The folder `app/media/[type]/[id]/` catches `/media/anime/anilist-16498`
and Next.js gives both parts in `params`. `parseMediaItemParams` checks them (known type? known source?);
if the address is wrong, `notFound()` stops the page and shows `app/not-found.tsx`. The diary is a
**nested** route: `app/u/[username]/diary/` adds `/diary` after a profile.

**Custom hooks.** The profile and the diary both need "this username's profile and logs". Instead of copying
the loading code, it moved into `useProfileLogs()` (`components/useProfileLogs.ts`). A hook is just a
function whose name starts with `use` and that uses other hooks (`useState`, `useEffect`) inside.

**Resetting a component with `key`.** The tracker copies the saved log into its own state when it starts.
`<ProgressTracker key={current.id} ...>` tells React "a different id = a different tracker": when you log
something again, the old tracker is thrown away and a fresh one starts from the new log, instead of keeping
stale numbers.

**A text box for a number.** The progress box keeps its value as TEXT (`"7"`, or `""` for empty).
`parseProgressText()` turns `""` into `null` (no progress), `"12,5"` into 12.5, and junk into `NaN`, which
`validateProgress` refuses with a clear sentence. Storing a number directly would make "empty" impossible.

**Debugging with a theory (rule 9).** Clicking through the app showed a bug: a finished, rated game set to
"Want to play" became "Playing" instead of showing the "can't rate" error. Theory: the rule "Want to play +
progress = Playing" fired because the box was pre-filled with the saved 60.5 hours, before the rating check.
Evidence: two new tests reproducing it failed. Fix (root cause): the automatic status changes now only happen
when you CHANGE the progress. Both tests pass, and the same fix lets you set a 25/25 anime back to "Watching".

### New dependencies
None. (The browser click-through used the Chrome already on the machine, driven by a throwaway script that
is not part of the app.)

### Files and what each one does
- `lib/media/progress.ts` (new) units per type, `validateProgress`, `formatProgress` ("Episode 7/24"),
  `progressPercent`, the "+" button (`progressStep`, `stepLabel`, `incrementProgress`), `reachedEnd`,
  `parseProgressText`, `progressFieldLabel`. Tests: `progress.test.ts`.
- `lib/media/diary.ts` (new) `diaryDate`, `monthLabel`, `formatShortDate`, `groupDiaryByMonth`. Tests: `diary.test.ts`.
- `lib/media/links.ts` (new) `mediaItemPath` and `parseMediaItemParams` for `/media/[type]/[id]`. Tests: `links.test.ts`.
- `lib/media/types.ts` `PROGRESS_UNITS`, `progress_unit` on `Log`, optional progress on `NewLogInput`,
  `LogUpdateInput`, `MediaItemRef`, and the 3 new `MediaStore` methods.
- `lib/media/validation.ts` progress in `validateLogInput`, `planLogUpdate` (the tracker's rules), `mediaItemToResult`.
- `lib/media/display.ts` `logProgressLabel`, `averageRating`, `formatAverage`.
- `lib/media/mock.ts` and `lib/media/supabase.ts` `getMediaItem`, `getLogsForItem`, `updateLog` (both
  stores); the demo store reads pre-Stage-4 saves; Supabase converts `numeric` progress and explains a
  missing Stage 4 migration.
- `supabase/migrations/20261105020000_progress_units.sql` (new) `progress_unit`, `progress` as numeric, checks.
- `app/media/[type]/[id]/page.tsx` (new) checks the address, then shows `MediaItemView`.
- `app/u/[username]/diary/page.tsx` (new) shows `DiaryView`.
- `components/MediaItemView.tsx` (new) the item page. `components/ProgressTracker.tsx` (new) status, box, "+1".
  `components/ProgressField.tsx` (new) the progress box (used by the form and the tracker).
  `components/ProgressBar.tsx` (new) the bar. `components/DiaryView.tsx` (new) the diary.
  `components/useProfileLogs.ts` (new) the shared loading hook.
- `components/LogMediaForm.tsx` progress box, `cancelLabel`. `components/ProfileView.tsx` uses the hook,
  links to the diary. `components/PosterGrid.tsx` posters link to item pages and show progress.
  `components/MediaSearch.tsx` "Open its page" link after logging.
- Tests updated: `display.test.ts`, `validation.test.ts`, `mock.test.ts`.

Tests: 259 in 17 files (185 in 14 before this stage).

### Most important lines
```ts
const progressChanged = progress !== log.progress || progress_unit !== log.progress_unit;
```
In `planLogUpdate` (`lib/media/validation.ts`): the bug fix. Automatic status changes only happen when you
actually moved the progress, not just because the box still shows the saved number.

```ts
if (log.rating === null || latestByUser.has(log.user_id)) continue;
```
In `averageRating` (`lib/media/display.ts`): logs come newest first, so the FIRST rating we meet per person
is their latest, and every later one is skipped. One person, one vote.

```ts
return log.finished_at ?? localToday(new Date(log.created_at));
```
In `diaryDate` (`lib/media/diary.ts`): the date you gave wins; otherwise the day YOU logged it, in your time zone.

### Decisions
- **Item URLs use the source's id** (`anilist-16498`), not our database id: it's the same in demo mode and
  Supabase, so links can be shared, and it matches the database's unique rule.
- **The item page only shows items someone has logged** (the cached copy). Adapters can only search, not look
  up one id, and PLAN.md says not to copy catalogs. Others show "Not in Media Log yet" with a search link.
- **Progress past the total is refused** (episode 30 of 24): it catches typos. Downside: a cached total can
  be out of date (a running series gains episodes). Refreshing old cached items is for later (Stage 7 cache work).
- **Movies have no progress**, books use pages OR percent, games use hours with one decimal.
- **Auto status only in the tracker, only when the progress changes**: "Want to watch" + progress -> Watching,
  the last episode or 100% -> Watched (dated today). Dropped and Paused are never changed for you. The log form
  never changes the status you picked.
- **The log form asks for progress only while it's unfinished** (Watching/Paused/Dropped), and for games also
  when finished ("hours played"). A finished series doesn't need "24/24" typed in.
- **The average is computed in the browser from all logs of the item.** Fine for a hobby app; with thousands
  of logs per item we'd ask Postgres for it (a view or function using `avg()`).
- **`started_at` is still unused**: the diary uses the finished date or the logging day.
- **Logs saved in demo mode before Stage 4 still load** (no `progress_unit` = no unit).
- **With Supabase, the Stage 4 migration is required**: until it runs, saving says "Run the Stage 4
  migration". Not tested against a real Supabase project (no internet here); demo mode was clicked through
  in a headless browser.

### Practice exercise
Add a **"−1"** button to undo a wrong "+1". In `lib/media/progress.ts`, write
`decrementProgress(progress, unit)`: one step less (`progressStep(unit)`), never below 0, and for hours
rounded to one decimal like `incrementProgress`. Add tests in `progress.test.ts` (7 episodes -> 6, 0 -> 0,
5 pages -> 0, 12.5 hours -> 11.5). Then in `components/ProgressTracker.tsx`, add a button next to "+1 ep" that
calls `save({ status: log.status, progress: decrementProgress(...), progressUnit: savedUnit })`, shown only
when the progress is above 0. Run `npm test`, then try it on an item page. Bonus: what does `planLogUpdate` do
with the status when you go from 25/25 (Watched) down to 24? Is that what you'd want?

### Quiz
1. Why does `progress_unit` exist, when the media type already tells us "anime = episodes"?
2. Why can't the database itself refuse "episode 30" for a 24-episode anime?
3. Ana rated Dune 2, then 5 on a reread; Ben rated it 3. What does the item page show, and why not 3.3?

Answers
1. Books can be tracked in two ways (pages or percent), so the type alone isn't enough. Storing the unit also
   makes each log self-explaining: `45` + `percent` can't be misread as 45 pages.
2. A `check` constraint only sees the row being saved, and the total lives in another table (`media_items`).
   The app checks it in `validateProgress` (a database "trigger" could, but that's more advanced).
3. "★ 4.0 average from 2 ratings": each person counts once with their LATEST rating, so (5 + 3) / 2 = 4.
   3.3 would be (2 + 5 + 3) / 3, counting Ana twice.

## Stage 5: Social (2026-11-05)

### What we built
- **Follows.** A Follow button and "3 followers · 1 following" on every profile, and a "People to follow" list
  on the feed page.
- **Home feed** `/feed` (the **Feed** link in the nav bar): what the people you follow logged and reviewed,
  newest first ("Aiko watched Frieren ★★★★★", "Leo is watching Severance · Episode 6"), with their reviews.
- **Likes on reviews.** A ♡ under every review, in the feed and in a new **Reviews** section on item pages.
  You can't like your own review, or a log without a review.
- **Lists** `/u/<username>/lists` and `/lists/<id>`: make a public or private list ("Best anime for people
  who don't watch anime"), add items with the search box on the list page or "Add to list" on an item page,
  reorder by **dragging** a row or with the **↑ ↓** buttons (phones and keyboard), remove items, delete the list.
- **Demo people.** In demo mode the feed page has an "Add demo people" button: 3 made-up, clearly labeled
  people (`demo_aiko`, `demo_leo`, `demo_sam`) with logs, reviews, likes and a list, so you have someone to follow.
- Everything works in demo mode (localStorage) AND with Supabase, through the same `MediaStore` interface.

### The plan we followed
1. A new migration for the one missing table, `review_likes`, with RLS (`follows`, `lists`, `list_items` exist since Stage 2).
2. New `MediaStore` methods for follows, feed, likes and lists, plus `listProfiles` on `AuthService`.
3. The logic as pure functions: the feed (`feed.ts`), the ordering (`reorder.ts`), list checks (`lists.ts`).
4. Both stores implement the methods; the demo store mirrors every RLS rule.
5. The demo people seed (`lib/demo/seed.ts`), behind a labeled button.
6. The pages: feed, follow button, likes, reviews, lists, drag-to-reorder.
7. Tests for every rule, then a click-through in a headless browser (31 checks, all passing).

### New concepts

**Join tables (many-to-many).** One person follows many people, and is followed by many. That can't be one
column, so `follows` is a table of pairs: `(follower_id, following_id)`. `review_likes` (who liked which review)
and `list_items` (which item is in which list) are the same idea. Their primary key is the PAIR, which is how
the database says "you can follow someone only once".

**Policies that look at other tables.** In Stage 4 a `check` couldn't refuse "episode 30 of 24" because the
total is in another table. An RLS policy can: the insert policy on `review_likes` says
`exists (select 1 from logs where id = log_id and review_text is not null and user_id <> auth.uid())`, i.e.
"there is such a log, it has a review, and it isn't yours". The app checks the same rules with `likeProblem()`
to give a friendly sentence, because the database can only answer "no" (error 42501), not why.

**Building a feed ("fan-out on read").** The feed isn't stored anywhere. When you open it, we ask "logs whose
author is in the list of people I follow, newest first, 50 at most" (`.in("user_id", following)`). Big apps
like Twitter copy each post into every follower's feed when it's written ("fan-out on write") because millions
of people read at once. For us, one query with an index (`logs (user_id, created_at desc)`) is plenty.

**Avoiding one request per row (the "N+1 problem").** To show like counts for 50 feed entries, asking the
database 50 times would be slow. Instead we ask once for "all likes of these 50 logs" (`.in("log_id", ids)`)
and count them in JavaScript with `summarizeLikes()`. `attachSocial()` then glues logs, authors and likes
together, like a database "join" done by hand. Pure function, so it's tested with plain arrays.

**Optimistic updates.** When you press ♡, the count changes instantly, before the database answers. If saving
fails, we put the old count back and show the reason. The reorder does the same: the row moves at once, then
it saves. It makes the app feel fast, at the cost of a small "undo" path for errors.

**Idempotent actions.** "Idempotent" means doing it twice gives the same result as doing it once. Following
someone you already follow, or liking twice, changes nothing: the Supabase store ignores error `23505`
("already exists"), and the demo store checks first. The seed is idempotent too: the second click does nothing.
This matters because users double-click and networks retry.

**Storing an order.** A list's order lives in `list_items.position` (0, 1, 2...). To show the list we SORT by
position (`sortByPosition`), so gaps are fine: removing item 1 of 0-1-2 leaves 0-2, still in order. After a
reorder, `positionChanges()` gives the new positions 0, 1, 2... but returns only the rows that CHANGED, so
swapping two items saves two rows. It also refuses an order that doesn't match the list (changed in another tab).

**Immutable arrays.** `moveItem(items, from, to)` copies the array, then uses `splice` to cut one element out and
put it back elsewhere. It never changes the array it was given. React only redraws when it gets a NEW array
(it compares by reference), so changing the old one in place would show nothing.

**HTML drag and drop (built into browsers).** A row with `draggable` fires `dragstart` when you grab it (we
remember its index), `dragover` while something is dragged over another row (we must call `preventDefault()` to
say "you may drop here", browsers refuse drops by default), `drop` when you let go (we call `moveItem`), and
`dragend` at the end (we clear the highlight). Firefox needs `dataTransfer.setData(...)` or the drag never starts.

**Accessible alternatives.** Native drag doesn't work well on phones and can't be done with a keyboard, so each
row also has ↑ and ↓ buttons. They are real `<button>`s, so Tab + Enter works, and `aria-label="Move Arrival up"`
tells a screen reader what "↑" means. Follow and like are on/off buttons, so they say so with `aria-pressed`.

**Seed data, and a test that it doesn't drift.** The demo people's items are copied from the saved search
samples, so if you log Interstellar yourself, your log and Leo's point to the SAME cached item. A test converts
the samples with the real adapters and checks every demo item still matches: if someone edits a sample, the test
says which demo item to update. Every demo log also goes through `validateLogInput`, so it can't be something a
real user couldn't save.

### New dependencies
None. Drag-to-reorder uses the browser's own drag and drop. A library like dnd-kit would add touch dragging and
animations, but the ↑ ↓ buttons already cover phones and keyboards, so it wouldn't save real work. (The browser
click-through used the Playwright already installed on the machine, from a throwaway script outside the app.)

### Files and what each one does
- `supabase/migrations/20261105030000_review_likes.sql` (new) the `review_likes` table, its index and RLS policies.
- `lib/media/feed.ts` (new) `buildFeed`, `newestFirst`, `summarizeLikes`, `attachSocial`, `applyLikeChange`,
  `hasReview`, `likeProblem`, `feedAction` ("is reading", "rewatched"...), `displayName`. Tests: `feed.test.ts`.
- `lib/media/reorder.ts` (new) `moveItem`, `moveUp`, `moveDown`, `sortByPosition`, `nextPosition`, `sameIds`,
  `positionChanges`. Tests: `reorder.test.ts`.
- `lib/media/lists.ts` (new) `validateListInput`, `itemCountLabel`. Tests: `lists.test.ts`.
- `lib/media/types.ts` `PublicProfile`, `ReviewLike`, `SocialLog`, `MediaList`, `ListItem`, `ListWithItems`,
  `NewListInput`, and 15 new `MediaStore` methods.
- `lib/media/mock.ts` the demo store: follows, likes, lists and list items in localStorage, every RLS rule mirrored;
  loads saves from before Stage 5. Tests: `mock-social.test.ts` (new).
- `lib/media/supabase.ts` the same methods on the real tables (`author:profiles(...)` joins, one likes request per page).
- `lib/media/index.ts` gives the demo store a way to read profiles.
- `lib/auth/types.ts`, `mock.ts`, `supabase.ts` `listProfiles()` for "People to follow".
- `lib/demo/seed.ts` (new) the 3 demo people, their logs, likes, follows and list; `seedDemoPeople`, `hasDemoPeople`.
  Tests: `seed.test.ts`.
- `app/feed/page.tsx`, `app/u/[username]/lists/page.tsx`, `app/lists/[id]/page.tsx` (new) the three new pages.
- `components/FeedView.tsx` (new) the feed, People to follow, the demo box. `components/SocialLogCard.tsx` (new)
  one feed line or review. `components/LikeButton.tsx`, `FollowButton.tsx`, `Avatar.tsx` (new).
- `components/ListsView.tsx`, `NewListForm.tsx`, `ListView.tsx` (drag + ↑ ↓), `ListAddSearch.tsx`, `AddToList.tsx` (new).
- `components/ProfileView.tsx` follower counts, Follow button, Lists link. `components/MediaItemView.tsx` Reviews
  section and Add to list. `components/NavBar.tsx` Feed link.
- Tests updated: `display.test.ts` (Stage 5 error messages), `lib/auth/mock.test.ts` (`listProfiles`).

Tests: 321 in 22 files (259 in 17 before this stage).

### Most important lines
```sql
and exists (select 1 from public.logs l where l.id = log_id and l.review_text is not null and l.user_id <> (select auth.uid()))
```
In the `review_likes` insert policy: the database itself refuses likes on your own review or on a log without
one, even if someone skips our JavaScript and calls the API directly.

```ts
.filter((row) => oldPosition.get(row.media_item_id) !== row.position);
```
In `positionChanges` (`lib/media/reorder.ts`): after a reorder, only save the rows that actually moved.

```ts
if (dragIndex === null) return; // something else is dragged (a file, text...)
event.preventDefault();
```
In `ListView.tsx`: without `preventDefault()` in `dragover`, the browser never fires `drop`.

### Decisions
- **One store interface.** Follows, feed, likes and lists are new methods on `MediaStore` (not a second store),
  because they need the same logs and media items, and the pages already know `getMediaStore()`.
- **The feed is at `/feed`**, not on the home page: `/` stays the landing page for visitors. 50 newest entries,
  no "load more" yet.
- **Likes only on written reviews, never your own**, checked in three places: the button (hidden), the store
  (friendly error) and the database policy (the real lock).
- **Reorder saves one small update per moved row**, sent at the same time. It's not one atomic step: if the
  connection drops halfway, two items could share a position (still sorted, just tied). A Postgres function
  (`rpc`) could do it atomically; that's more advanced, for later. The ↑ ↓ buttons and dragging are disabled
  while saving, so two saves never overlap.
- **Removing an item leaves a gap** in positions; the next reorder closes it.
- **Demo people instead of "sign up a second account"**: one click gives a feed with reviews, likes and a list.
  Signing up a second account in the same browser still works too. They are labeled everywhere ("(demo)",
  `demo_` usernames, bio "not a real person"), only exist in demo mode, and you can log in as them
  (`aiko@demo.test`, `leo@demo.test`, `sam@demo.test`, password `demo-password`) to like YOUR reviews.
- **"People to follow" is just the 20 newest profiles.** Searching people is for later.
- **Follower counts load the id lists**: fine for a hobby app; with thousands of followers we'd ask Postgres for a count.
- **List notes**: the `note` column exists and is shown when set, but there's no way to type one yet (see the exercise).
- **Not tested against a real Supabase project** (no internet here). Demo mode was clicked through in a headless browser.

### Practice exercise
Add a **"Move to top"** button to lists. In `lib/media/reorder.ts`, write `moveToTop(items, index)` using
`moveItem`. Add tests in `reorder.test.ts`: `["a","b","c"]` with index 2 gives `["c","a","b"]`, index 0 changes
nothing, and the old array is unchanged. Then in `components/ListView.tsx`, add a `⤒` button before ↑ that calls
`saveOrder(moveToTop(items, index))`, with `aria-label={`Move ${item.media.title} to the top`}` and disabled for
the first row. Run `npm test`, then try it on one of your lists. Bonus: how many rows does `positionChanges`
save when you move the 5th of 5 items to the top? Why?

### Quiz
1. Why is the primary key of `follows` the pair `(follower_id, following_id)` instead of a separate `id`?
2. The like button is hidden on your own reviews. Why does the database policy still check it?
3. You remove the 2nd item of a 4-item list. What are the positions now, and why is the list still in the right order?

Answers
1. The pair IS what makes a follow unique: with it as the primary key, the database refuses following the same
   person twice. A separate `id` would allow duplicates unless we added a unique rule anyway.
2. The browser runs code the user controls: anyone can call the Supabase API directly with the public anon key.
   Hiding a button is for comfort; RLS is the real lock.
3. 0, 2, 3. We always sort by position, and 0 < 2 < 3 is still the right order. The gap closes at the next reorder.

## Stage 6: Stats + "bridge" recommendations (2026-11-05)

### What we built
- **Genres everywhere.** Every search result and cached item now carries its source's own genre words
  (`genres`), and one pure function turns them into **one small shared tag set** (21 tags: Space, Sci-Fi, Fantasy,
  Drama...). TMDB's "Science Fiction", AniList's "Sci-Fi" and Open Library's "Fiction, science fiction, general" all
  become `sci-fi`, so a movie and a manga can finally be compared. Item pages show the tags as chips.
- **Stats page** `/u/<username>/stats` (a **Stats** link on every profile): items per media type, a rating
  histogram with the average, top genres, and a **yearly recap** (entries, finished per type, average, top genre,
  busiest month, the 3 best-rated posters, a button per year).
- **Recommendations on the home page** (signed in): **Bridge picks** (anime, manga, games for people who mostly log
  movies, series and books) and **More for you** (any other media type). Each card says why ("Because you rated
  Interstellar 5★: shares Sci-Fi, Adventure, Drama") and has a **Log it** button.
- Works in demo mode and with Supabase, through the same `MediaStore` interface (one new method, `listMediaItems`).

### The plan we followed
1. Check the data: `MediaResult` and `media_items` had no genres. Add them to the 4 adapters, the samples and a new
   migration (old migrations stay untouched).
2. The shared tag map as a pure function (`lib/media/tags.ts`), tested first with the tricky spellings.
3. The candidate pool: database items (`listMediaItems`) + the saved samples as a catalog (`lib/sources/catalog.ts`).
4. Scoring, bridge rule and stats as pure functions (`recommend.ts`, `stats.ts`) with tests.
5. The pages: stats page with plain CSS bars, home picks, tags on item pages.
6. Lint, tests, build, then a click-through in a headless browser (17 checks, all passing). That click-through found a bad
   pick (see "Decisions"), which changed the scoring rule.

### New concepts

**Normalizing data from many sources.** Four APIs, four vocabularies, and one source (Open Library) types subjects as
free text. Instead of comparing raw words, we translate each one into a small set of tags we control: clean it
(`tagKey`: lowercase, no accents, no punctuation), cut it into pieces ("Sci-Fi & Fantasy" becomes two), then look each
piece up in an alias table. Unknown words just get no tag. It's the adapter idea from Stage 3, one level deeper.

**Store the raw data, translate when you read.** `media_items.genres` keeps the source's own words, not our tags.
If we improve the alias table later (say "Cyberpunk" should also be "Thriller"), every item already in the database
benefits right away. If we stored tags, we'd have to rewrite old rows. The cost: the translation runs on each read.
That's cheap here, a few hundred short arrays.

**Rule-based recommendations ("content-based filtering").** Big apps learn from millions of users ("people who
liked X also liked Y"). We don't have millions of users, so we compare the *content* instead: your favorites' tags against
each candidate's tags. Every pick comes from one rule you can read, so the app can always say *why*. That is the main
advantage over a black-box model, and it's what makes it testable with plain arrays.

**A scoring function.** Score = (shared tag points) × (rating − 3). Each shared tag is 1 point, a broad one (Drama,
Action, Adventure, Comedy) 0.5. A 5★ favorite multiplies by 2, a 4★ one by 1. Interstellar (5★) and Cowboy Bebop
share Sci-Fi (1) + Adventure (0.5) + Drama (0.5) = 2, times 2 = **4**. A candidate keeps its best score, and that
favorite becomes the reason shown. Ties are broken by fixed rules (more favorites matched, then A to Z), so the
order never changes randomly between reloads.

**Deterministic sorting with `||`.** `b.score - a.score || b.favoritesMatched - a.favoritesMatched || a.title.localeCompare(b.title)`:
a sort comparator returns a negative number, 0 or a positive number. `||` moves to the next rule only when the
previous one gives 0 (a tie), because 0 counts as "false" in JavaScript.

**Aggregations (counting and grouping).** Stats are "group by, then count", like SQL's `GROUP BY`, done in JavaScript
with a `Map` (tag to count) or an object with every media type set to 0 first (so "0 Games" still shows). The rule
"each item once" reuses `latestLogPerItem` from Stage 4. Pure functions again, so `stats.test.ts` checks them with
tiny made-up logs.

**Charts without a library.** A bar is a grey box with a navy box inside whose `width` is a percentage
(`style={{ width: "75%" }}`). `barPercent(count, max)` does the math; the biggest bar is 100%. Vertical bars
(the rating histogram) use `height` the same way inside a flex row with `items-end`. Inline `style` is right
here because the value is computed; Tailwind classes are for fixed values.

**Caching a computed value (memoization).** `sampleCatalog()` converts 64 sample entries with the real adapters,
then removes duplicates. It does that once and remembers the answer in a variable (`cached ??= ...`). `??=` means
"assign only if it's still null or undefined".

**Backfilling old rows.** Items cached before this stage have `genres = '{}'`. Users can't update `media_items`
(no RLS update policy, on purpose since Stage 2), so instead the app borrows genres from the samples when it reads an
old item (`fillGenres`). The demo store gives old saves `genres: []` when it loads them, like the database's default.

### New dependencies
None. The bars are plain HTML/CSS; a chart library (Recharts, Chart.js) would add 50+ KB of JavaScript for
5 simple bar charts. (The browser click-through used the Playwright already installed on the machine, from a throwaway
script outside the app.)

### Files and what each one does
- `supabase/migrations/20261105040000_media_genres.sql` (new) adds `media_items.genres text[]` (default `'{}'`) with a
  check: at most 12 words, no empty slots, no giant text.
- `lib/media/tags.ts` (new) the 21 shared tags, their labels, the alias table, `tagKey`, `genreToTags`,
  `genresToTags`, `sortTags`, `tagListLabel`. Tests: `tags.test.ts`.
- `lib/media/recommend.ts` (new) favorites, the candidate pool, `pairScore`, `scoreCandidate`, `recommend`,
  `reasonText`, the bridge rule (`bridgeAudience`), `spreadByType`, `bridgePicks`, `fillGenres`. Tests: `recommend.test.ts`.
- `lib/media/stats.ts` (new) `ratingDistribution`, `topTags`, `recapYears`, `yearlyRecap`, `barPercent`, `maxCount`.
  Tests: `stats.test.ts`.
- `lib/sources/catalog.ts` (new) `sampleCatalog()`: the saved samples through the real adapters, deduplicated.
  Tests: `catalog.test.ts`.
- `lib/sources/tmdb.ts` the genre number → name table (`TMDB_GENRES`, `tmdbGenreNames`).
- `lib/sources/anilist.ts` asks for `genres` and `tags`; `aniListGenres` keeps genres + strong, non-spoiler, known tags.
- `lib/sources/openlibrary.ts` asks for `subject`; `openLibraryGenres` keeps only subjects the tag map knows.
- `lib/sources/igdb.ts` asks for `genres.name` and `themes.name`, keeps both.
- `lib/sources/shared.ts` `cleanGenres` and `GENRES_MAX`. `lib/sources/merge.ts` a merged result keeps or borrows genres.
- `lib/sources/samples/*.json` AniList genres + tags, Open Library subjects, IGDB genres + themes (TMDB already had
  `genre_ids`). Written from memory, like the rest of the samples.
- `lib/media/types.ts` `genres` on `MediaResult` and `MediaItem`; `listMediaItems()` on `MediaStore`; `MEDIA_POOL_LIMIT`.
- `lib/media/validation.ts` genres are cached with the item. `lib/media/mock.ts` + `supabase.ts` read/write
  `genres`, implement `listMediaItems`; a friendly error when the Stage 6 migration is missing.
- `lib/demo/seed.ts` the demo items carry their genres (the seed test checks they still match the samples).
- `app/u/[username]/stats/page.tsx`, `components/StatsView.tsx` (new) the stats page.
- `components/HomePicks.tsx` (new) bridge picks + more for you; `app/page.tsx` shows it under the landing text.
- `components/MediaItemView.tsx` tag chips. `components/ProfileView.tsx` the Stats link.
- Tests updated for the new `genres` field: adapter tests, `merge`, `shared`, `mock`, `validation`, and fixtures in
  `diary`, `display`, `feed`, `mock-social`, `unified`.

Tests: 383 in 26 files (321 in 22 before this stage).

### Most important lines
```ts
const whole = tagsOfKey(tagKey(genre));
if (whole.length > 0) return sortTags(whole);
const found = genre.split(PIECE_SEPARATORS).flatMap((piece) => tagsOfKey(tagKey(piece)));
```
In `genreToTags` (`lib/media/tags.ts`): try the whole phrase first ("Detective and mystery stories" has its own meaning),
and only then cut it into pieces ("Fiction, science fiction, general" becomes 3 pieces, one of them known).

```ts
const points = sharedTags.reduce((sum, tag) => sum + tagPoints(tag), 0);
return { score: points * (favorite.rating - 3), sharedTags };
```
In `pairScore` (`lib/media/recommend.ts`): the whole recommendation engine is this one formula.

```ts
if (favorite.type === candidate.media.type) return { score: 0, sharedTags: [] };
```
The "cross-media" part: a movie never recommends another movie.

### Decisions
- **The bridge rule:** mainstream = movie, series, book; niche = anime, manga, game. You get bridge picks when
  you logged at least 3 different items and at least 75% (3 out of 4) of them are mainstream, every status counted.
  Picks come only from your mainstream 4★+ favorites, only niche candidates, and the best of each niche type comes
  first (`spreadByType`), so you see an anime, a manga and a game side by side. Below 3 items the page says how many
  you have; above 25% niche it says you don't need a bridge and shows "More for you" only.
- **Broad tags count half.** The first version gave every tag 1 point. Clicking through, an Interstellar fan got
  *Berserk* (a gory dark-fantasy manga) as a bridge pick instead of *Planetes* (a space manga), just because Berserk
  shares Adventure + Drama and won the tie. With broad tags at 0.5, one specific tag (Sci-Fi) beats two broad ones.
  A test now pins this case.
- **Candidate pool = our database + the saved samples.** No live catalog crawling (PLAN.md: never store whole
  catalogs, and there's no internet here). With Supabase, `listMediaItems` reads the 500 newest cached items. Items only
  in the samples have no item page yet, so their card has no link, but **Log it** works (that caches them).
- **"More for you" is spread over types too**, otherwise TMDB series (which TMDB tags "Sci-Fi & Fantasy") filled it.
- **TMDB lumps genres for series:** "Sci-Fi & Fantasy" gives both tags, so *The Witcher* series counts as Sci-Fi.
  We can't split what TMDB doesn't say. Movies have separate genres, and TMDB search has no "Space" (that would need
  its keywords endpoint, one more request per item), so Interstellar is Sci-Fi/Adventure/Drama, not Space.
- **Open Library and AniList tags are filtered before saving** (only words the tag map knows, AniList tags ranked
  60+/100 and not spoilers). A book can have 100+ subjects; the fixed genre lists (TMDB, AniList genres, IGDB) are kept whole.
- **Old items:** no update policy on `media_items` (unchanged since Stage 2), so items cached before Stage 6 stay
  `'{}'` in the database; the app borrows genres from the samples when it can. Live-searched items logged before
  Stage 6 (not in the samples) stay without tags: logging them again reuses the cached copy. A later stage could
  refresh them. Supabase isn't set up yet, so today that only affects demo saves.
- **Stats rules:** an item counts once (latest log) everywhere, except the recap's "entries" and "finished", which
  count diary entries (a rewatch is a new entry). "Want to" items don't count in top genres.
- **Not tested against a real Supabase project** (no internet). Demo mode was clicked through in a headless browser.

### Practice exercise
Add a **"Hours played"** line to the yearly recap. In `lib/media/stats.ts`, add `hoursPlayed: number` to `YearRecap`:
the sum of `progress` for that year's logs whose `progress_unit` is `"hour"`, counting each item once (use
`latestLogPerItem`). In `stats.test.ts`, add a test: a game finished with 22 hours and another at 31.5 hours give
53.5; a game logged twice counts only its latest log; a manga at chapter 14 adds nothing. Then show
"53.5 hours played" in `components/StatsView.tsx` when it's above 0. Bonus: why must `latestLogPerItem` get the
logs newest first?

### Quiz
1. Why do we save "Science Fiction" in `media_items.genres` instead of our own tag `sci-fi`?
2. You rated Interstellar 4★ and The Hobbit 5★. A candidate game shares Sci-Fi with Interstellar and Fantasy with
   The Hobbit. What's its score, and which reason is shown?
3. Someone logged 6 movies and 2 anime. Do they get bridge picks? And with 6 movies and 3 anime?

Answers
1. So the translation can improve later without touching the database: change the alias table and every old item
   gets the better tags the next time it's read. Our tags are a choice we might change; the source's words are facts.
2. Interstellar: 1 point × (4 − 3) = 1. The Hobbit: 1 point × (5 − 3) = 2. The best one wins: score 2, "Because you
   rated The Hobbit 5★: shares Fantasy". (favoritesMatched is 2, used only to break ties.)
3. 6 of 8 = 75%: yes, exactly on the line. 6 of 9 = 67%: no, they already log niche media, so only "More for you".

## Stage 7: Ship + portfolio (2026-11-05)

### What we built
- **Ready to deploy on Vercel.** No `vercel.json` needed (Vercel detects Next.js); the README has the exact steps
  (Root Directory `apps/media-log`), the table of environment variables, and the Supabase URL settings to change after.
  Not deployed yet: no Vercel account or internet here.
- **A demo account with real logs.** `supabase/seed/demo-account.sql` fills one account (username `demo`) with 15 logs
  of well-known titles, reviews, progress, dates over two years and a cross-media list. In demo mode, the demo person
  **Leo** got the same treatment (5 more logs, a second list), so logging in as `leo@demo.test` shows bridge picks,
  a two-year stats page and a full diary.
- **A portfolio README:** the gap statement, a feature list, 4 screenshots (`docs/screenshots/`) and a Mermaid
  architecture diagram. **`ARCHITECTURE.md`** explains every folder and follows one search end to end.
- **Performance pass:** covers through `next/image` (resized, WebP/AVIF, cached 30 days), every call to a source
  cached 1 hour by Next.js, and `/api/search` answers cached by the browser (1 minute) and Vercel's CDN (1 hour).

### The plan we followed
1. Read README, PLAN, the search route and the Poster component to see what was already there.
2. Images: one list of allowed cover hosts (`lib/media/covers.ts`, tested), `images.remotePatterns` in `next.config.ts`,
   `Poster` switched to `<Image fill sizes=...>`, each use given its real width.
3. Caching: two pure helpers in `lib/sources/cache.ts` (tested), plugged into `server.ts` and the route.
4. Seeds: more demo logs for Leo (tested: bridge picks, two years, every media type covered), and the SQL seed with a
   test that reads it and checks it against the samples and the log rules.
5. Lint, tests, build. Production server in demo mode, screenshots with Playwright, then docs.

### New concepts

**Image optimization (`next/image`).** A plain `<img>` downloads whatever file the address points to, at full size.
`<Image>` instead points the browser to our own server (`/_next/image?url=...&w=256&q=75`), which downloads the original
once, shrinks it to the width the page needs, converts it to WebP or AVIF and caches the result. The `sizes` prop tells
the browser how wide the image will be on screen (`"64px"`, or `"33vw"` = a third of the screen) so it picks the right
file from the list (`srcset`).

**Allowlists (`remotePatterns`).** If our server resized any picture from anywhere, anyone could use it as a free image
service, or make it fetch strange addresses. So Next.js only accepts the hosts we list. Any `https` address can end up in
`media_items.cover_url` (any logged-in user can cache an item), so `Poster` checks the host first and shows other covers
as a plain image (`unoptimized`) instead of a broken one.

**Caching, at three levels.** A cache keeps an answer so the next identical question doesn't redo the work. Here:
(1) the Next.js **Data Cache** keeps each source's answer for an hour (`fetch(url, { next: { revalidate: 3600 } })`),
keyed by URL, method, headers and body, and only for "200 OK" answers; (2) Vercel's **CDN** (servers close to the
visitor) keeps our `/api/search` answer for an hour; (3) the **browser** keeps it for a minute. The hard part of caching
is deciding what NOT to keep: an incomplete answer (a source failed) gets `no-store`.

**`Cache-Control` header.** The instructions a server attaches to an answer. `max-age=60` is for the browser,
`s-maxage=3600` is for shared caches like a CDN, `stale-while-revalidate=86400` lets the CDN answer with an old copy for a
day while it fetches a fresh one in the background, `public` means it's the same for everyone (our route never reads
cookies), and `no-store` means "keep it nowhere".

**Seed data.** Data you put in a database on purpose, so an app isn't empty (for demos, tests or first deploys). Our seed
is SQL run by hand in the SQL Editor, which runs as the database owner, so Row Level Security doesn't block it. It's
written to be safe to re-run (it stops if the account already has logs) and only touches one named account.

**Mermaid diagrams.** A diagram written as text (`flowchart LR`, `A --> B`) inside a ```` ```mermaid ```` block. GitHub
draws it as a picture in the README, and since it's text, it changes in the same commit as the code it describes.

**Environment variables on a host.** `.env.local` stays on your computer (it's in `.gitignore`), so Vercel needs the same
variables in its project settings. `NEXT_PUBLIC_` ones are glued into the browser code when the app is **built**, so
changing them needs a redeploy; the others are read by the server on each request.

### New dependencies
None. `next/image` is part of Next.js. The screenshots used the Playwright already installed on the machine, from a
throwaway script outside the app (it isn't in `package.json`).

### Files and what each one does
- `lib/media/covers.ts` (new) the 4 cover hosts (`COVER_HOSTS`) and `isOptimizableCover(url)`. Tests:
  `covers.test.ts` (real covers yes; other hosts, look-alike hosts, http, custom ports, junk no).
- `next.config.ts` `images.remotePatterns` built from `COVER_HOSTS`, `minimumCacheTTL` 30 days.
- `components/Poster.tsx` `<Image fill sizes unoptimized? loading>` in a `relative` 2:3 box, same title fallback.
  New props `sizes` and `eager` (the big cover on item pages loads first).
- `components/*.tsx` (10 files) each `<Poster>` now says how wide it shows (`sizes="48px"`...).
- `lib/sources/cache.ts` (new) `SOURCE_REVALIDATE_SECONDS`, `withRevalidate(fetch)`, `searchCacheControl(answer)`.
  Tests: `cache.test.ts`.
- `lib/sources/server.ts` passes `withRevalidate(fetch)` to the sources (not to the Twitch token request).
- `app/api/search/route.ts` adds the `Cache-Control` header.
- `lib/demo/seed.ts` 5 more items and 5 more logs for Leo (with `finishedDaysAgo` dates), a second list. Tests:
  `seed.test.ts` (2 new tests).
- `supabase/seed/demo-account.sql` (new) the demo account seed (17 items, 15 logs, 1 list).
- `lib/demo/sql-seed.test.ts` (new) reads that SQL file and checks it (see "Most important lines").
- `README.md` gap, features, screenshots, diagram, deploy and seed steps, Stage 7 test steps.
- `ARCHITECTURE.md` (new) every folder, the search request end to end, where data lives.
- `docs/screenshots/*.png` (new) 4 screenshots, 150 to 310 KB each.

### Most important lines
```ts
return (input, init) => fetchFn(input, { ...init, next: { ...init?.next, revalidate: seconds } });
```
`withRevalidate` in `lib/sources/cache.ts`: one wrapper, and every adapter's request is cached, without changing any
adapter. That works because since Stage 3 adapters receive `fetchFn` as a parameter instead of calling `fetch` directly.

```ts
const incomplete = answer.sources.some((s) => s.state === "error" || s.sampleReason === "live-failed");
return incomplete ? UNCACHEABLE_SEARCH : CACHEABLE_SEARCH;
```
Without this, one search while AniList is down would tell everyone "couldn't reach AniList" for an hour.

```tsx
unoptimized={!isOptimizableCover(src)}
```
In `Poster`: covers from our 4 sources are optimized, anything else is shown as-is instead of failing.

```ts
expect(item, item.title).toEqual(mediaItemFields(sample!));
```
In `sql-seed.test.ts`: a test that reads a SQL file. We can't run Postgres here, but we can check that every item the
seed caches is exactly what search returns (otherwise logging Interstellar later would create a second copy) and that
every log passes `validateLogInput`, the same rules as the form.

### Decisions
- **`next/image` instead of a plain `<img>`:** covers are most of the bytes on profile and search pages. The cost is
  Vercel's free plan limit on image optimizations per month; covers are cached 30 days, so each one is resized only
  once per width. If the limit is ever reached, `images: { unoptimized: true }` in `next.config.ts` turns it all off.
- **Exact hosts, not wildcards.** `covers.openlibrary.org` redirects to `archive.org` servers; Next.js follows up to 3
  redirects without re-checking the list, so we don't need to allow `*.archive.org`.
- **1 hour for sources.** Search results barely change; an hour saves most repeated calls while a new release still
  appears the same day. The IGDB **token** request is never cached (it carries the secret, and the token is already kept
  in memory).
- **Browser cache only 1 minute.** Long enough for "back" and retyping to be instant, short enough that adding a key and
  restarting shows the change quickly. The CDN copy is cleared on each new deployment anyway.
- **Demo account seed as plain SQL, not a script.** You can read it top to bottom and paste it in the SQL Editor; a script
  would need the `service_role` key (a secret) or a login. The account itself is created by signing up, so the seed has
  no passwords.
- **Why one row per line in the SQL:** so the test can read it with simple patterns. The test also counts the rows, so a
  row in a new format can't be skipped silently.
- **Screenshots from demo mode, offline,** so covers show their titles. I picked screens that are about text (bridge
  picks with reasons, search, stats bars, the feed) rather than poster grids. Retake them once deployed with real covers
  if you want.
- **Not deployed, and the seed was never run on a real Supabase project** (no account or internet here). The source ids
  in both seeds were written from memory.

### Practice exercise
Make the browser cache time a named setting. In `lib/sources/cache.ts`, add
`export const SEARCH_BROWSER_SECONDS = 60` and build `CACHEABLE_SEARCH` from it and `SOURCE_REVALIDATE_SECONDS` with a
template string, then add a test that changing `SEARCH_BROWSER_SECONDS` would change the header (check
`CACHEABLE_SEARCH` contains `` `max-age=${SEARCH_BROWSER_SECONDS}` ``). Then run `npm run build && npm start` and use
`curl -I` (README step 39) to see the header. Bonus: why must the header of an answer with `state: "error"` be `no-store`
and not just a shorter `max-age`?

### Quiz
1. `isOptimizableCover("https://image.tmdb.org.evil.com/x.jpg")` returns false. Why would checking
   `url.includes("image.tmdb.org")` be a mistake?
2. Two people search `dune` with "All" 10 minutes apart on the deployed site. How many calls reach TMDB?
3. You add `TMDB_READ_ACCESS_TOKEN` on Vercel but search still uses samples. What did you forget?

Answers
1. `includes` matches the text anywhere, so `image.tmdb.org.evil.com` (a host the attacker owns) would pass. Parsing
   with `new URL()` and comparing the exact `hostname` doesn't have that hole.
2. Usually zero for the second person: Vercel's CDN answers `/api/search?q=dune&type=all` from its copy (s-maxage 1 hour).
   Even if it didn't (another CDN location), the server's Data Cache already holds TMDB's answer. Only the first search
   made 2 TMDB calls (movies and series).
3. To redeploy. Variables are read when the app is deployed and started; a new value only applies to the next
   deployment (Deployments > ⋯ > Redeploy).


## Navy-ink theme (2026-12-01)

All the apps now share one palette: white + navy ink in light mode, black + navy ink in dark mode. The source of truth is `design/theme.css` at the root of the repo (see `design/README.md` for why each app keeps its own copy).

### New concepts

**CSS variables (custom properties).** A name like `--accent` that holds a colour. Every rule that says `var(--accent)` uses it, so changing one line changes the colour everywhere.

**prefers-color-scheme.** A media query that asks "is this phone or computer set to dark mode?". Inside `@media (prefers-color-scheme: dark)` we give the same variables darker values, so the whole app flips without touching any other rule.

**Contrast ratio.** How much a text colour stands out from its background, from 1 (invisible) to 21 (black on white). 4.5 or more is the WCAG rule for readable text. Navy ink on black is about 1.6, which is why dark mode uses light navy buttons instead.

### Files changed

- `app/globals.css`: the palette as CSS variables, a dark-mode block, and an `@theme inline` block that turns each variable into a Tailwind class (`bg-page`, `text-muted`, `bg-accent`...). The app was dark-only; it now has a light mode too.
- Every component: Tailwind colour classes like `bg-zinc-900` and `bg-violet-500` were swapped for the role names (`bg-card`, `bg-accent`). A component now says what a colour is for; `globals.css` decides which colour that is.
- `app/icon.svg`: the tab icon is navy instead of violet.

### Try it yourself

Add a new role, `--highlight`, in both blocks of `globals.css`, register it in `@theme inline`, and use `text-highlight` on the MediaLog logo in `components/NavBar.tsx`.


## Home screen: friends + picks per type (2026-12-01)

Once you're logged in, `/` is no longer the landing page. It's your own page, a bit like a social diary: posters of
what your friends logged lately, then one "Picked for you" row per media type.

### How the picks work (in plain words)

Every item of a type that you haven't logged yet gets points from two places:

1. **Your taste.** Take each thing you rated 4★ or more. Count the genres it shares with the item (1 point each, half
   a point for very common ones like Drama). Multiply by (your rating − 3), so a 5★ weighs twice as much as a 4★. The
   item keeps the best favorite.
2. **Your friends.** Each person you follow who rated the item 4★ or more adds (their rating − 3) × 2. Doubled because
   a friend actually finishing and loving something says more than one shared genre.

Add both, sort, done. The card shows whichever part gave more points, so you always see *why*. If a row has empty
spots (new account, no friends yet), it fills with items labeled "A good place to start", so it's never blank. It's
the same idea as Stage 6's bridge picks, with two changes: a movie may now recommend another movie, and friends count.

### New concepts

**Passing server HTML as `children` to a client component.** `app/page.tsx` is a Server Component (plain HTML), but
only the browser knows if you're logged in (demo mode keeps logins in localStorage). So `<HomeScreen>` is a client
component that receives the landing page as `children` and decides: show it, or show your dashboard instead.

**Horizontal scrolling rows.** `flex` puts the cards side by side, `shrink-0` stops them from squeezing, and
`overflow-x-auto` lets only that row scroll sideways. `-mx-4 px-4` lets the row reach the screen edge on phones while
the first card still lines up with the title.

**A bug we hit: CSS scroll snap.** The first version used `snap-x` so swiping stopped neatly on a card. But when the
rows reloaded with a NEW first card (after adding friends), the browser scrolled to keep the OLD first card in view,
hiding the new best pick. Evidence: the data was right (a test printed Parasite first) but the screen started at
Arrival, and `scrollLeft` was 144 instead of 0. Fix: no snapping.

**A weighted score.** Two signals in different units (shared genres, friends' stars) become one number by giving each a
weight. The weight (`FRIEND_WEIGHT = 2`) is a choice, not a fact: change it and the order changes. Keeping it as a
named constant makes that choice easy to find and test.

### Files and what each one does

- `lib/media/home.ts` (new): the pure rules. `friendActivity` (the poster strip), `friendFans` (who loved what),
  `bestTasteMatch`, `scoreHomePick`, `homeRows` (all six rows). No React, no database.
- `lib/media/home.test.ts` (new): 12 tests for those rules, including "a brand new account never gets an empty row".
- `components/HomeDashboard.tsx` (new): loads your logs, the feed, cached items and who you follow, then draws the
  strip and the rows. In demo mode it has a button that adds the 3 demo people AND follows them.
- `components/HomeScreen.tsx` (new): picks landing page or dashboard.
- `app/page.tsx`: wraps the landing page in `<HomeScreen>`.
- `components/HomePicks.tsx`: keeps only "Bridge picks"; its old "More for you" became the per-type rows.
- `components/Avatar.tsx`: a new tiny `xs` size for the strip.

### Practice exercise

In `lib/media/home.ts`, change `FRIEND_WEIGHT` from 2 to 0.5 and run `npm test`. Which tests fail, and why? Then put
it back. Bonus: make friends' "in progress" logs count a little too (say +1 point), and write the test first.


## Title pages, endless home, AniList + Steam import (2026-12-01)

### What we built
- **A page for every title**, like MyAnimeList: `/media/<type>/<source>-<id>` now works for anything, not only what
  someone logged. Synopsis, an Information box (studio, director, author, episodes, dates, platforms...), friends'
  ratings, reviews, related works, the same story in other formats, and more like this.
- **Home cards** show the start of the synopsis under the reason. "A good place to start" stays.
- **Endless home:** below the six rows, "Keep exploring" adds genre rows 3 at a time as you scroll.
- **Import:** `/import` brings in your AniList lists (and Mihon, through AniList tracking) and your Steam games.

### New concepts

**A "details" endpoint.** Search gives a short summary of many items; a details call gives everything about ONE.
Each source has its own way: AniList's `Media(id:)` query (with `relations` for sequels and adaptations), TMDB's
`/movie/{id}?append_to_response=credits` (credits in the same call instead of a second one), Open Library's
`/works/{id}.json` (plus one tiny call per author, because a work only has author *keys*), IGDB's `where id = N`.
All four end up in one shared shape, `MediaDetails`, same adapter idea as Stage 3.

**Infinite scroll with IntersectionObserver.** We put an invisible `<div>` under the last row and ask the browser
"tell me when this comes into view". When it does, we show 3 more rows. `rootMargin: "600px"` fires a bit early,
so you never see the page waiting. It's cheaper than listening to every scroll event.

**Importing = converting + deduplicating.** Each importer (AniList, Steam) turns the other app's data into our
`ImportEntry`. Then the shared `planImport` splits new titles from ones already in your diary, and `toLogInput`
turns each into exactly what the "Log it" form sends, so the same checks run. `cleanEntry` fixes values our rules
would refuse instead of failing the whole import (a "want to watch" can't have a rating, progress can't pass the total).

**Matching ids between services.** Steam calls Portal 2 "app 620"; IGDB calls it "game 72". IGDB keeps a table of
these links (`external_games`), so we ask it instead of guessing by title. What it doesn't know is listed, never guessed.

**Saves one at a time.** The import uses a plain `for` loop with `await` instead of `Promise.all`, so 300 titles
don't hit the database at the same moment, and the page can show "Importing 12 of 300...".

### Files and what each one does
- `lib/sources/details.ts` (+ test): the four detail fetchers, their converters, and the sample fallback.
- `app/api/details/route.ts`: `/api/details?type=anime&id=anilist-154587` for the page (keys stay on the server).
- `lib/media/title.ts` (+ test): "In other formats", "More like this", friends on an item, the synopsis start.
- `components/MediaItemView.tsx`: the title page, rebuilt around those.
- `lib/media/home.ts`: `exploreRows` (the genre rows); rows now hold up to 20 picks.
- `components/HomeDashboard.tsx`: synopsis on cards, every card links to its page, the `Explore` section.
- `lib/import/plan.ts`, `anilist.ts`, `steam.ts` (+ tests): the importers. `app/api/import/*`: their routes.
- `components/ImportView.tsx`, `app/import/page.tsx`: the import page (preview, then import).

### Practice exercise
In `lib/import/steam.ts`, change `steamStatus` so a game with more than 50 hours that you haven't played in a year
counts as "Finished" instead of "Paused". Write the test first in `steam.test.ts`, watch it fail, then make it pass.
Is that rule fair? Write one sentence in a comment saying why or why not.

## Extra: search tags, filters and browsing

The search page got a **Tags and filters** panel: lots of new tags, a year range, sort orders, and a **Browse** mode
(pick tags, type nothing, get everything with those tags across all six types).

### New concepts

**AND vs OR filters.** If you pick "Sci-Fi" and "Space", should you get things that have either one (OR) or both (AND)?
We chose AND: every tag you add makes the list *shorter*, which is what people expect when they narrow a search.
In code that's `filters.tags.every(tag => tags.includes(tag))`: `every` is only true if the test passes for all of them.

**Aliases: many names, one tag.** AniList says "Mecha", TMDB says "Sci-Fi & Fantasy", Open Library says "Science fiction".
`ALIASES` in `tags.ts` maps every spelling to our own small set of tags, so one filter works on every source.
A genre can give several tags: "Survival Horror" counts as both Survival and Horror.

**Sorting a copy.** `array.sort()` changes the array you call it on. If that array is React state, you've changed state
behind React's back. `sortResults` copies first (`[...results]`) and sorts the copy. Unknown years use `Infinity` or
`-Infinity` so they always land at the end, whichever way you sort.

**Counting with a Map.** `tagCounts` walks every result and adds 1 per tag in a `Map`, then sorts the entries by count.
The chips show those numbers, so you can see which filters would still find something before clicking.

### Files and what each one does
- `lib/media/tags.ts` (+ test): 21 new tags (mecha, cyberpunk, isekai, coming of age... and 10 music tags for later).
- `lib/media/browse.ts` (+ test): the filter, sort, browse and count functions. No React, so they're easy to test.
- `lib/sources/anilist-browse.ts` (+ test): asks AniList for the most popular anime/manga with given genres and tags.
- `app/api/browse/route.ts`: `/api/browse?tags=sci-fi,space&types=anime,manga` for the page.
- `components/MediaSearch.tsx`: the panel, browse mode, and clickable tags on each result.

### Practice exercise
Add a fifth sort order, `"shortest"`, that puts the fewest episodes/pages/chapters first (`totalUnits`, unknown last).
Add it to `SORT_ORDERS` and `SORT_LABELS`, write a test in `browse.test.ts` first, then make it pass.

## Extra: smarter "Picked for you"

The home rows now use four more signals on top of "your taste" and "your friends" (all in `lib/media/signals.ts`).

### New concepts

**"People who liked X also liked Y".** Netflix and Amazon made this famous. The simple version is just counting: find
everyone who rated one of your favorites 4★+, then see what ELSE they rated 4★+. The more of them loved an item, the
more points it gets. It's called *collaborative filtering*: the crowd's ratings do the work, no genres needed.

**A fair average (Bayesian average).** One person giving 5★ shouldn't beat ten people averaging 4.6★. So we pretend every
item already has three 3★ ratings, then average. With few real ratings, the result stays close to 3; with many, the
real ones win. Formula: `(sum of ratings + 3 × 3) / (count + 3)`.

**Negative signals.** Most recommenders only look at what you love. What you hated is useful too: an item sharing the
specific genres (Horror, not the broad Drama) or the creator of something you rated 2★ or less loses points. It counts
half as much as a like, because one bad experience says less than a favorite.

**Explaining the score.** Every part keeps its own reason, and the card shows the reason of the BIGGEST part. That's why
the scoring is a list of `{ kind, points, reason }` instead of one big formula.

### Files and what each one does
- `lib/media/signals.ts` (+ test): the four signals and the fair average.
- `lib/media/home.ts`: `scoreHomePick` adds every part; `starterPicks` orders the filler (best rated first, dislikes last).
- `lib/media/types.ts`, `mock.ts`, `supabase.ts`: new `listRatings()`: everyone's ratings (3 small columns each).
- `components/HomeDashboard.tsx`: loads the ratings, new reason styles, the new "How are these picked?" text.

### Practice exercise
Change `PRIOR_RATINGS` in `signals.ts` from 3 to 10 and run `npm test`. Which test breaks, and why? Put it back, then
write one sentence in a comment above `PRIOR_RATINGS` explaining what a bigger number does.

## Extra: recent news on title pages

### New concepts

**RSS.** An old, simple format sites use to publish "here are my latest articles": an XML file with one `<item>` per
article (`<title>`, `<link>`, `<pubDate>`). Google News offers an RSS search, so we get news without any key.

**Why a server route again?** Browsers refuse to let a page read another site's answer unless that site allows it
(that rule is called CORS). Google News doesn't allow it, so our server asks instead and hands the result to the page.
Bonus: Vercel caches it for 3 hours, so 100 visitors = 1 request to Google.

**Parsing with a regular expression.** For flat, predictable text like RSS items, a regex (`/<item>([\s\S]*?)<\/item>/g`)
is enough and saves adding a library. `*?` means "as little as possible", so each match stops at the FIRST `</item>`.
For messy HTML you'd want a real parser.

**Filtering noise.** A search for "Arrival" movie also finds airport news. So we keep only headlines that contain the
title as whole words (`normalize` pads with spaces so "Dune" doesn't match "Dunes").

### Files and what each one does
- `lib/sources/news.ts` (+ test): builds the search, reads the RSS, keeps recent matching headlines, "3 days ago".
- `app/api/news/route.ts`: `/api/news?title=Frieren&type=anime`.
- `components/TitleNews.tsx`: the "Recent news" section; `MediaItemView.tsx` shows it under Friends.

### Practice exercise
Headlines about trailers are what most people want. In `pickRecentNews`, move headlines containing "trailer" to the top
(still newest first among them). Write the test first in `news.test.ts`.

## Extra: albums (a seventh media type)

### New concepts

**Adding a type with TypeScript's help.** We added `"album"` to `MEDIA_TYPES` and ran `npx tsc --noEmit`. Every
`Record<MediaType, ...>` (labels, words like "Listened", units, the creator label...) turned into a red error until it
had an album entry. That's why those maps use `Record`: the compiler makes a checklist for you.

**Changing a database rule with a new migration.** The Stage 2 table only allowed six types (`check (type in (...))`).
You never edit an old migration (databases that ran it would never see the change). A new file drops the old rule and
adds the new one: `20261201000000_albums.sql`.

**MusicBrainz words.** A *release group* is the album (OK Computer). A *release* is one edition of it (the 1997 CD, the
2017 reissue). We search release groups so each album shows once, then read the tracklist from the earliest official
edition (the original, not a reissue with bonus tracks).

**Escaping a query language.** MusicBrainz searches with "Lucene", where `:` `"` `(` mean something. `escapeLucene`
puts a backslash before them, so a title like `AC/DC: Live` is searched as plain text. Same idea as escaping SQL.

**Linking soundtracks to their story.** `storyTitle` removes "Original Motion Picture Soundtrack"-style endings, so the
existing "In other formats" rule (same title, another type) now links the Interstellar movie and its album.

### Files and what each one does
- `lib/sources/musicbrainz.ts` (+ test): search, conversion, the sample source. `samples/musicbrainz-search.json`: 14
  hand-written albums for offline use.
- `lib/sources/details.ts`: the album page (facts, tracklist). `components/MediaItemView.tsx`: the Tracklist section.
- `lib/media/types.ts`, `display.ts`, `progress.ts`, `home.ts`, `title.ts`, `tags.ts`, `covers.ts`: album everywhere.
- `supabase/migrations/20261201000000_albums.sql`: lets the database store albums.
- `lib/demo/seed.ts`: Aiko and Sam now log an album each.

### Practice exercise
Album covers are square, but `Poster` draws every cover as a tall 2:3 rectangle. Find where `Poster` sets its shape and
make it square when the item is an album (hint: pass the type, or an `aspect` prop). Check it on the home screen.


## Polish pass: less text, calmer look (2026-12-06)

The owner felt the apps had too much writing. Research (Apple's writing guidelines, Nielsen Norman Group on mobile reading, Apple's Journal app) agreed: on a phone, text is about twice as hard to follow, so every word has to earn its place. Long explanations were cut to a few words or moved behind a tap, and cards got a softer "journal" look.

### New concept

**CSS outside a layer beats Tailwind.** Tailwind puts its classes in a CSS *layer*. A plain rule written outside any layer wins over layered rules, so one rule like `.bg-card.border { border-color: transparent; }` restyles every card in the app without editing each file. (In plain-CSS apps the same idea is simpler: a rule further down the file wins over an equal one above it.)

### Files changed

- The stylesheet: soft cards (no outline, rounder corners, light shadow in light mode).
- Several components: shorter text, and some forms tucked into `<details>` so they stay closed until needed.

### Try it yourself

Find one more sentence in the app longer than 12 words and rewrite it in 6 or fewer. Read it out loud: if it still makes sense, keep it.


## Security pass: rate limits, private profiles, deleting your account (2026-12-11)

A research pass on what goes wrong in "vibe-coded" apps found three gaps here: anyone could call the search and import
routes thousands of times (burning the API keys), there was no way to hide your profile, and no way to delete your
account. All three are fixed.

### New concepts

**Rate limiting.** The server remembers, for each visitor (by IP address), the times of their recent calls. If there are
already 30 in the last minute, it answers `429 Too Many Requests` with a `Retry-After` header instead of doing the work.
The memory lives in one server, so on Vercel (many servers) it slows abusers down but isn't a wall. Vercel Firewall can
add a real one later (see docs/SETUP-NEEDED.md).

**A database function that only checks "who are you?".** `can_see_user(owner_id)` returns true if the logs belong to
you or the owner isn't private. The RLS policies on `logs`, `lists` and `list_items` call it, so the rule is written once
and every table uses it. Even if the website forgot to hide a private profile, the database would still send nothing.

**`security definer` and `rpc()`.** Normal users can't touch the login table (`auth.users`). `delete_my_account()` is a
function marked `security definer`, which means it runs with its owner's rights, so it can delete a login. It's safe
because the only id it ever uses is `auth.uid()`, the caller. The app calls it with `supabase.rpc("delete_my_account")`.

**Cascades.** Your logs, lists, likes and follows point at your account with `on delete cascade`, so deleting the login
deletes all of them. Révise and Rep Book use the same Supabase project, so their data for that login goes too.

### Files changed

- `lib/rate-limit.ts` (+ test) and the six routes in `app/api/`: the limit check at the top of each route.
- `lib/sources/api-errors.ts` (+ test), `MediaSearch`, `ListAddSearch`, `TitleNews`: a plain message instead of a crash on 429.
- `supabase/migrations/20261211000000_private_profiles_and_delete.sql`: `is_private`, `can_see_user`, the new policies,
  `delete_my_account()`.
- `lib/auth/types.ts`, `supabase.ts`, `mock.ts` (+ test): `setProfilePrivate()` and `deleteAccount()`.
- `app/settings/page.tsx`, `components/SettingsView.tsx`, `components/ProfileView.tsx`: the Settings page and the
  "This profile is private" message.

### Practice exercise
The news route allows 20 calls a minute. Change it to 3 in `ROUTE_LIMITS`, run `npm run dev`, and refresh a title page
four times quickly. What does the news section show? Put it back to 20 afterwards.


## Look pass 1: skeletons, error pages, a better 404 (2026-12-11)

Research on why apps "look unfinished" kept pointing at the in-between moments: a blank page or a "Loading..." line
while data arrives, and a crash screen when something fails. Finished apps fill those moments with shapes that look like
the page that's coming.

### New concepts

**Skeleton screens.** Grey boxes in the shape of the real content (avatar, counters, posters) pulse while loading. When
the data arrives, nothing jumps, and waiting feels shorter. `motion-reduce:animate-none` stops the pulsing for people
who asked their phone to reduce motion.

**`loading.tsx`, `error.tsx`, `global-error.tsx`.** Next.js shows `loading.tsx` the moment you click, while a server
page is still working. `error.tsx` replaces a page that crashed, with a **Try again** button that calls `retry()` (in
this version of Next.js the function is called `retry`, not `reset` like in older tutorials). `global-error.tsx` is the
last net if even the nav bar crashes, so it brings its own `<html>`.

### Files changed

- `components/Skeleton.tsx`: the grey shapes (poster grid, profile, title page, rows).
- `ProfileView`, `MediaItemView`, `ListView`, `ListsView`, `DiaryView`, `StatsView`, `FeedView`: skeletons instead of "Loading...".
- `app/loading.tsx`, `app/error.tsx`, `app/global-error.tsx`, `app/not-found.tsx`.

### Practice exercise
`ImportView` and the onboarding page still show a plain "Loading..." line. Replace one of them with a skeleton from
`components/Skeleton.tsx` that looks like the real page, then open it with DevTools > Network > Slow 4G to see it.


## Look pass 2: its own colours, a marquee font, posters that glow (2026-12-11)

The app used the same grey-and-blue look as thousands of starter projects. Now it has an idea behind it: a cinema room.
Red velvet seats, ivory screen light, and titles in a tall condensed font like a theatre marquee.

### New concepts

**Colour tokens.** Every colour lives once, as a CSS variable in `app/globals.css` (`--color-accent`, `--color-ink`...).
Components only use the names (`bg-accent`, `text-muted`), so changing the whole look means editing one block. Dark mode
is the same names with other values. Each text colour was checked for contrast (at least 4.5 to 1 against its
background, the WCAG "AA" level), so the new look is still easy to read.

**Errors are orange, not red.** The main button is velvet red, so a red error message would look like a button. Errors
use a burnt orange instead.

**`next/font`.** `layout.tsx` loads Big Shoulders from Google Fonts at build time and serves it from your own site, so
visitors never wait on Google. It sets a CSS variable (`--font-marquee`) that `--font-display` uses.

**`@layer base`.** The rule that gives every `h1` and `h2` the marquee font sits inside `@layer base`. Tailwind's utility
classes live in a later layer, so a class like `font-sans` on one heading still wins. Plain CSS outside a layer would beat
every utility, which is a common surprise.

**Reading a picture's colour.** `Poster.tsx` draws the cover into a tiny 16 by 16 canvas and reads the pixels with
`getImageData`. `lib/media/tint.ts` picks the most colourful one, skipping near-black and near-white. Browsers only allow
this for pictures from your own site (here, the covers served through `/_next/image`); a picture from another site
"taints" the canvas and reading it throws an error, which the `try/catch` ignores.

**`color-mix()`.** The glow behind the poster is `color-mix(in srgb, var(--tint) 34%, transparent)`: the poster's colour
at about a third strength, fading out in a soft oval. It fades in over 600 ms, and not at all if the phone asks to
reduce motion.

### Files changed

- `app/globals.css`: the velvet palette (light and dark), the display font rule, `.poster-glow`.
- `app/layout.tsx`: loads Big Shoulders. `app/icon.svg`: velvet tab icon.
- `components/NavBar.tsx`: the logo uses the marquee font.
- `lib/media/tint.ts` and its test, `components/Poster.tsx`, `components/MediaItemView.tsx`: the poster glow.

### Practice exercise
In `lib/media/tint.ts`, the glow skips pixels darker than 28. Change it to 80, run `npx vitest run lib/media/tint`, and
read which test fails and why. Then put it back. Bonus: in `globals.css`, change `34%` to `60%` and look at a title page.
Is it nicer or too loud?


## Look pass 3: every action answers you, and Undo (2026-12-11)

Finished apps answer every tap. Before this, logging a title just closed the form, and there was no way at all to
delete a log you made by mistake.

### New concepts

**A toast.** A short message that pops up at the bottom ("Logged Dune") and leaves by itself. Ours looks like a cinema
ticket: a dotted tear line with two notches, and the button on the stub. `components/Toaster.tsx` draws it;
`lib/ui/toast-queue.ts` holds the rules (one at a time, a timer, the clock stops while your mouse or keyboard is on it).
The rules have no React in them, so `toast-queue.test.ts` tests them with a fake clock instead of waiting real seconds.

**React context.** `ToastProvider` wraps every page in `app/layout.tsx`, and any component can call `useToast()` to
show a message, without passing it down through every component in between.

**Delete with Undo.** Two ways to do Undo:
1. *Do it, then undo it.* After you log a title, Undo deletes the log that was just made.
2. *Wait before doing it.* "Delete this log" on a title page hides the log at once, but the real delete only runs when
   the message's 8 seconds are up. Undo just shows it again, since nothing was deleted yet. Closing the page counts as
   "time's up" (the `pagehide` event), so the delete still happens.

**A live region.** The toast sits inside `role="status" aria-live="polite"`, so screen readers read each new message
out loud without moving the user's place on the page.

**The press effect.** Every button shrinks to 96% while pressed (`scale: 0.96` on `:active` in `globals.css`), in
`@layer base` so a button's own classes still win, and only if the phone hasn't asked to reduce motion.

### Files changed

- `lib/media/types.ts`, `mock.ts`, `supabase.ts`, `mock.test.ts`: a new `deleteLog()`. The database already allowed it
  (the RLS policy "Users can delete their own logs"); the app just never used it.
- `lib/ui/toast-queue.ts` and its test, `components/Toaster.tsx`, `app/layout.tsx`.
- `LogMediaForm`: the "Logged" message with Undo. `MediaItemView`: "Delete this log". `HomeDashboard`, `HomePicks`:
  the green "Logged X." line is replaced by the toast. `MediaSearch`: Undo clears its "Logged" note.
- `app/globals.css`: the press effect and the ticket shape.

### Practice exercise
Removing a title from a list (`ListView`) happens at once with no way back. Use `useToast()` to add the "wait before
doing it" kind of Undo there: hide the item, and call `removeFromList` only in `onExpire`.


## Look pass 4: empty pages that help, and three first steps (2026-12-11)

A new account sees empty pages first. "Nothing logged yet." in grey tells you the app works but not what to do. Now
each empty page has a small drawing, a title, one line on what will appear there, and the button that fills it.

### New concepts

**Empty states.** `components/EmptyState.tsx` is one component used on six pages (profile, diary, lists, a list, stats,
feed), so they all feel like the same app. Each has its own drawing: a shelf of empty poster frames, a ticket stub, a
row of cinema seats, a film reel. The drawings are inline SVG with `stroke="currentColor"`, so they take the text colour
around them and work in dark mode for free, plus one line in `var(--accent)`.

**A checklist that ticks itself.** New people get "Three things to start" on the home screen: log something, follow
someone, log three titles. Each step ticks from what you have already done (your log count and who you follow), so
there's nothing to "complete" by hand. The card disappears once all three are done, or when you press Hide.
`lib/ui/first-steps.ts` holds the rules and `first-steps.test.ts` checks them.

**Remembering "Hide" per person.** The key in `localStorage` includes your user id, so a second account on the same
computer still sees its own card. Reading `localStorage` is wrapped in `try/catch` because some private-browsing modes
block it.

### Files changed

- `components/EmptyState.tsx` (new); `ProfileView`, `DiaryView`, `ListsView`, `ListView`, `StatsView`, `FeedView` use it.
- `lib/ui/first-steps.ts` and its test, `components/FirstSteps.tsx` (new), `HomeDashboard` shows it. The home screen
  now says "Welcome," instead of "Welcome back," on your first visit, and shows a loading skeleton.

### Practice exercise
Add a fourth drawing to `EmptyState` (a book, or a game controller) and use it on the search page when a search finds
nothing (`MediaSearch.tsx`, look for "Nothing" near line 464).


## Look pass 5: motion with a purpose (2026-12-11)

Motion should say something, not decorate. Two small ones:

- **Pages settle in.** Each new page fades up 6 pixels over a quarter second (`main > *` with the `page-in` keyframes in
  `globals.css`). After a navigation the page is a new element, so the animation plays once per page.
- **A pop for good news.** When the progress tracker reaches the last episode or page, the line says "Watched! It's in
  your diary now." with a small bounce (the `.pop` class). `key={note}` makes React draw a new `<p>` for each new
  note, which restarts the animation.

Both sit inside `@media (prefers-reduced-motion: no-preference)`, so they never play for people who asked their device
for less motion.

### Practice exercise
Give the star rating a `.pop` when you pick a rating in `LogMediaForm`. Hint: put `key={rating}` on the element that
shows the stars.

## Security: only the server writes the shared title list (2026-12-11)

`media_items` is shared: when you log Dune, everyone who logs Dune after you points at the same row. Until now, any logged-in user could insert that row with any title and cover. The first one to save a title decided what everyone saw. That's called **cache poisoning**.

### New concepts

**Send WHICH, not WHAT.** The browser now sends only `{type, source, sourceId}` to `POST /api/media/cache`. The server asks the source itself (TMDB, AniList...) for the title, year and cover, and saves that. Text typed or changed in a browser never reaches the shared list.

**The secret key.** To write a row that users can't write, the server uses Supabase's secret key, which skips Row Level Security. It's in `lib/supabase/admin.ts`, read from `SUPABASE_SECRET_KEY`. Next.js only copies variables starting with `NEXT_PUBLIC_` into browser code, so this one can't leak there. It's the most powerful key you own: never in the repo, never in a chat.

**Checking who's asking.** The browser sends its login token in the `Authorization` header. The route asks Supabase who that token belongs to (`auth.getUser(token)`). No valid login = 401.

**Logic with fakes.** `lib/media/cache-item.ts` takes its database and source as parameters ("dependencies"). The tests pass fake ones, so they can check "what the source says is saved, not what the browser sent" without a network or database.

**A safe rollout.** Without the secret key, the route answers 501 and the app keeps the old way, so nothing breaks before the setup. The migration that removes the old way (`20261211010000_media_items_server_only.sql`) runs last, once the key works (see docs/SETUP-NEEDED.md).

### Files changed

- New: `lib/media/cache-item.ts` (+ 8 tests), `lib/supabase/admin.ts`, `app/api/media/cache/route.ts`, the migration.
- `lib/media/supabase.ts`: asks the route first. `lib/rate-limit.ts`: a `cache` limit (30 a minute). `.env.example`: `SUPABASE_SECRET_KEY`.

### Quiz
1. Why not just check the title in the browser before saving it?
2. What happens if you run the migration before setting the secret key?

Answers

1. Anyone can change the code running in their own browser, or call Supabase directly with the public key. Only the server is under your control.
2. Users can no longer insert, and the server has no key to do it for them: logging a title nobody has logged yet fails until the key is set.

### Exercise
In `cache-item.test.ts`, add a test where the source answers with a different TYPE (a series instead of a movie, same id). What status should come back?

## Your year in review, rolled like end credits (2026-12-11)

`/u/<username>/year/<year>` tells one year of the diary like the credits at the end of a film: who starred (how many titles, days, your longest run), the best performances (your top 3 ratings), the mood (top genre, busiest month), opening night and final scene (first and last thing you finished), the encore (rewatches), then "The end". A button turns it into a picture you can post. The stats page's recap card links to it.

### New concepts

**Counting days in a row.** `longestRun()` turns each "YYYY-MM-DD" into a day number with `Date.UTC(...) / one day`. Two days next to each other then differ by exactly 1, even across a month end. Using UTC matters: in local time, the night clocks change is 23 or 25 hours long, and the division would come out as 0.96 instead of 1.

**A dynamic route with two parts.** The folder `app/u/[username]/year/[year]` gives the page both pieces of the address. The page checks the year is 4 digits and calls `notFound()` otherwise, so `/year/banana` shows the 404 page instead of a broken one.

**Staggered animation with a CSS variable.** Each scene has `style="--i: 2"`, and the CSS says `animation-delay: calc(var(--i) * 140ms)`. One rule, any number of scenes, each a little later than the last. `animation-fill-mode: both` (the `both` in the shorthand) keeps a scene hidden until its turn.

**Drawing a picture with canvas.** `components/yearShareImage.ts` paints the card with `fillRect` and `fillText`, then `canvas.toBlob()` turns it into a PNG. Two traps: wait for `document.fonts.ready` or the first draw uses a stand-in font, and never draw a poster from another site, because the browser then refuses to give the pixels back ("tainted canvas").

**Share or download.** `navigator.canShare({ files })` asks "can this phone's share sheet take a file?". If yes, `navigator.share` opens it. If not (most computers), we make a temporary link to the file and click it ourselves, which downloads it.

**Honest numbers.** There's no "hours watched": a log doesn't store how long a movie is, so any hours figure would be invented.

### Files changed

- New: `lib/media/year-review.ts` (+ 10 tests), `app/u/[username]/year/[year]/page.tsx`, `components/YearReviewView.tsx`, `components/yearShareImage.ts`.
- `app/globals.css`: the always-dark `.credits` colours and the `credits-in` animation. `components/StatsView.tsx`: the "See {year} in review" link.

### Exercise
Add a scene "Most logged type" that shows `review.topType` (for example "12 movies"). Then add a test in `year-review.test.ts` where two types tie, and check which one wins and why.

## Taste match (2026-12-11)

**What you see:** on someone else's profile (when you're logged in), a ticket-stub card: "71% Close. Based on 5 titles you both rated. You gave the same stars to 2 titles." Under it, the titles you disagree on most: "Dune: You ★★★★★ · @sam ★". Until you share 5 rated titles, it says how many more you need.

### New concepts

**Turning a gap into a percentage.** Ratings go from 0.5 to 5, so the biggest possible gap on one title is 4.5. Average your gaps, divide by 4.5, and subtract from 100 %. Same stars everywhere = 100 %, opposite ends everywhere = 0 %. You can check it with a calculator, which is the point.

**Comparing with a Map.** Each person's ratings go into a `Map` keyed by item id. Then one loop over yours asks `theirs.get(id)`: that's one quick lookup per title instead of searching their whole list each time.

**Newest wins.** If you rewatched a film and changed your rating, only the newest one counts (`created_at` is compared as text, which works because ISO dates sort like text).

**A bonus never blocks.** The card loads YOUR logs separately. If that fails, the card just doesn't show; the profile still works.

### Files changed
New: `lib/media/taste.ts` (+ 4 tests), `components/TasteMatchCard.tsx`. Changed: `components/ProfileView.tsx`.

### Exercise
Add a second list, "Where you agree most": titles you both gave 4.5 or 5 stars. Write the function in `taste.ts` with a test first.

## Diary heatmap (2026-12-11)

**What you see:** the stats page opens with "Diary, last 6 months": a dark film strip with sprocket holes, one frame per day. The more you logged that day, the brighter the frame glows. Under it: "Busiest day: Mar 14, 2026, with 4 titles."

### New concepts

**A grid from a list.** The logs are a flat list. `diaryHeatmap` first counts them per day in a `Map`, then builds 26 weeks × 7 days by stepping from the first Monday. Counting first, then drawing, keeps the loop simple: each square is one `counts.get(date)`.

**Where a day starts.** Each log counts on its diary day (the day you finished it, or the day you logged it in YOUR time zone), the same rule as the diary page, so the two pages never disagree.

**Drawing with only CSS.** The sprocket holes are two `radial-gradient` rows repeated along the top and bottom (`repeat-x`). No images to load.

### Files changed
`lib/media/stats.ts` (`diaryHeatmap`, `busiestDay`, `heatLevel`, + 2 tests), `components/StatsView.tsx`, `app/globals.css` (`.film-strip`, `.frame`).

### Exercise
Add your longest run of days in a row with at least one log under the strip. Write it as a pure function in `stats.ts` that takes the grid, with a test first.


## Challenges (2026-12-11)

Your own stats page now has "Your 2026 challenges": a goal, a bar, and one line on how it's going.

### New concepts

**A Set counts things once.** `new Set()` keeps each value only one time. Adding the same title id twice (a rewatch) leaves the count the same, so "52 movies" means 52 different movies.

**Even pace.** On July 2 (day 183 of 365), an even pace toward 4 movies is 4 × 183 ÷ 365 ≈ 2. If you've done at least that, you're "on pace"; otherwise the line says how many behind. It never scolds.

**Never trust stored data.** localStorage can hold anything: an old format, a hand edit, garbage. `cleanChallenges` checks the kind, that the goal is a whole number from 1 to 1000, the year, and drops duplicates. The card only ever sees clean values.

### Files changed

- `lib/media/challenges.ts` + `challenges.test.ts`: counting, pace, the sentence and the cleaner.
- `components/ChallengesCard.tsx`: the bars, the add form, saving to this device.
- `components/StatsView.tsx`: shows the card on your own stats page only.

### Try it yourself

Change `challengeSentence` so a challenge that's more than 5 ahead says "well ahead of pace". Add a test for it first, watch it fail, then make it pass.


## Tier lists (2026-12-11)

A new page, /u/<name>/tiers, puts rated titles in S, A, B, C and D rows.

### New concepts

**Store the differences, not the board.** The rows are worked out from your ratings every time. All we save is the titles you moved (`{ "item-42": "S" }`). So when you rate something new, it appears in the right row without any extra code, and moving a title back to its rating's row deletes the move (`moveToTier`).

**Tap, then tap (instead of drag).** Drag-and-drop works with a mouse but is fiddly with a thumb, and it's hard for keyboard and screen-reader users. Picking up a poster (a button with `aria-pressed`) and then tapping a row works everywhere, and the line above the board says what will happen.

**One row, one colour.** The marquee colours are fixed hex values, not theme variables, because each row needs its own, and all five were chosen so dark text stays readable in light and dark mode.

### Files changed

- `lib/media/tiers.ts` + `tiers.test.ts`: rating to row, building the rows, moves, cleaning saved moves.
- `components/TierListView.tsx`, `app/u/[username]/tiers/page.tsx`: the page.
- `components/ProfileView.tsx`: "Tier list" link. `app/globals.css`: the row colours.

### Try it yourself

Change `tierFromRating` so 4.5★ counts as S. Which test breaks? Update it, then decide which rule you prefer.

## Download my log (2026-12-11)

Settings has a "Download my log" button: everything you logged, as one CSV file you can open in a spreadsheet or keep as a backup. The imports bring your history in; this takes it out again, so nobody is stuck here.

### New concepts

**Writing CSV is the mirror of reading it.** A cell with a comma, a quote or a line break goes inside "double quotes", and a quote inside becomes `""`. The test sends a tricky log through `logsToCsv` and then through our own reader, `parseCsv`, and checks every cell comes back the same. Testing a writer with its reader is called a round trip.

**Formula injection.** Excel runs any cell that starts with `=` (or `+`, `-`, `@`) as a formula. Titles come from outside sites, so `csvCell` puts a `'` in front of those, which turns them into plain text.

**Paging.** Supabase sends at most 1000 rows per request, and it doesn't warn you: `.limit(5000)` still gives 1000. So `readAllPages` in `lib/media/supabase.ts` asks for rows 0 to 999, then 1000 to 1999, and stops at the first short page. `getLogsForUser`, `getLogsForItem` (a title page's average) and `listRatings` (everyone's ratings, for the home picks) all use it. Ordering by `id` as well as `created_at` keeps the order the same between requests, so no row is skipped or repeated. Likes are looked up 200 review ids at a time (`LIKE_ID_CHUNK`), because the ids travel inside the request's address, and an address can't hold thousands of them.

### Files changed

- `lib/export/log-csv.ts` + `log-csv.test.ts`: the cells, the file, the file name.
- `components/SettingsView.tsx`: the new section and the download (a Blob and a hidden `<a download>` link).
- `lib/media/supabase.ts` + `supabase-paging.test.ts`: `readAllPages`, used by your logs and everyone's ratings; the test uses a tiny fake client.

### Try it yourself

Add a "Tags" column with the media's genres joined by "; ". Write the test first: which existing test also has to change, and why?

## Letterboxd import (2026-12-11)

**What it does:** the Import page has a third panel. You pick a CSV file from Letterboxd's data export, preview what's new, and import it like AniList or Steam.

**Concepts**
- **Reading a file in the browser:** `file.text()` gives the file's content without uploading it. Only the film names and years leave your device.
- **CSV with quotes:** cells are split by commas, except inside "double quotes", where a comma or a line break is part of the text and `""` means one quote. `parseCsv` walks the text one character at a time and remembers whether it is inside quotes.
- **Batches and rate limits:** 300 films would be 300 TMDB searches. The browser sends 20 at a time, the route searches those 20 at once with `Promise.all`, and if the server answers 429 (too many calls) the browser waits 20 seconds and tries again.
- **Rather skip than guess:** `pickLetterboxdMatch` only accepts the same title (ignoring case and accents) and a year within one. A wrong film in your diary is worse than a film you add by hand.
- **One panel, different loaders:** `ImportPanel` now takes a `load` function instead of a URL. AniList and Steam use `fromUrl`, Letterboxd uses `fromLetterboxdFile`; the preview and import steps are shared.

**Files changed**
- `lib/import/letterboxd.ts` (new): CSV reader, row cleaning, matching, batching, demo CSV. Tests in `letterboxd.test.ts` (7).
- `app/api/import/letterboxd/route.ts` (new): POST route, TMDB search per film, falls back to samples. (Replaced by `/api/import/match` in the next section.)
- `lib/rate-limit.ts`: new `letterboxd` limit (now called `match`).
- `components/ImportView.tsx`: `load` prop, file picker, progress note, Letterboxd panel.

**How to test:** `npm test`. Then `npm run dev`, open /import and press "Try a demo list" under Letterboxd: 4 films match and "A Film That Does Not Exist" is listed as not matched.

**Exercise:** Letterboxd's `diary.csv` has a "Tags" column. Add the tags to the row in `parseLetterboxdCsv` (split on ", ") and write a test for it.

## Goodreads import and one shared match route (2026-12-11)

**What it does:** a fourth panel on /import reads Goodreads' library export. Letterboxd and Goodreads now use the same pieces.

**Concepts**
- **Generics:** `matchInBatches<Row>(rows, toQuery, toEntry, ...)` doesn't know what a row is. You hand it two small functions: how to turn a row into a search, and how to turn a row plus the found title into an import entry. TypeScript checks that both functions agree on `Row`.
- **A lookup table instead of if/else:** the route has `CATALOGS = { movie: {...}, book: {...} }`. Adding a type later means one new line, not a new route.
- **Comparing book titles:** catalogs write series and subtitles differently, so `mainTitle` keeps only the part before "(Series, #1)" and before ":". The author's last name must match too, so "Dune" by someone else is skipped.

**Files changed**
- `lib/import/csv.ts` (new, moved out of letterboxd.ts) and `csv.test.ts`.
- `lib/import/match.ts` (new): batch size, request check, `matchInBatches`. Test in `match.test.ts`.
- `lib/import/goodreads.ts` (new) and `goodreads.test.ts` (3 tests).
- `app/api/import/match/route.ts` (new) replaces `app/api/import/letterboxd/route.ts`.
- `components/ImportView.tsx`: `matchOnServer(type)`, `fromFile(...)`, Goodreads panel.

**How to test:** `npm test` (581 pass). In `npm run dev`, /import > Goodreads > "Try a demo list": Dune, Project Hail Mary, The Hobbit (Reading) and The Last Wish (Want to read) match; the made-up book doesn't.

**Exercise:** Goodreads has a "Read Count" column. When it's 2 or more, the book was reread. Add `reread: boolean` to `GoodreadsRow` and pass it as `rewatch` in `goodreadsEntry`, with a test.

## "Liked this? Try these" on the title page (2026-12-11)

**What you see:** under "More movies like this", a new strip "Liked this movie? Try these": up to 6 titles of OTHER media types (manga, games, anime, books...) that share the most genres with this one. Each card says why, e.g. "Manga · Also Sci-Fi, Mystery". It hides itself when there's nothing to show.

### New concepts

**Reusing a scoring rule.** `crossMediaPicks` scores with the same `tagPoints` as "More like this" (broad genres like Drama count half, a pick needs at least 1 point). One rule in one place means the two strips never disagree about what "similar" means.

**Round-robin.** Sorting by score alone could give six manga. So the picks go into one queue per type (each queue best first), then we take the front of each queue in turn: the best manga, the best anime, the best game, then the second manga, and so on, until we have 6. It's how you deal cards around a table so everyone gets one before anyone gets two.

**Excluding with a Set.** The page passes the keys of what "In other formats" and "More like this" already show. A `Set` answers "is this key in there?" instantly, so the same title never appears twice on the page.

### Files changed
- `lib/media/title.ts`: `crossMediaPicks(media, pool, exclude, limit)` and the `CrossMediaPick` type.
- `lib/media/title.test.ts`: 6 tests (ranking, other types only, spread over types, excludes, limit, no genres, and a sample title: Interstellar gets picks in demo mode).
- `components/MediaItemView.tsx`: the new `<Strip>`, same `TitleCard` as its neighbour.

### Exercise
Change the reason so it reads "Also Sci-Fi and Mystery" instead of "Also Sci-Fi, Mystery" (hint: a small `andList` helper in `tags.ts`, with a test for 1, 2 and 3 tags).

## UI pass (Dec 2026)

**What you see:** on a computer, pointing at a poster in a grid lifts it a little and a dark shade rises from its bottom edge with the full title and year (the keyboard gets the same with Tab). On phones nothing changed: the title stays under each poster. The diary now shows each day once, with the day number very big in the marquee font and the month as a small label, like a cinema's printed calendar. Ratings are a row of 5 stars: gold for the stars given, soft grey for the rest. Tab now shows a red focus ring everywhere, and the "+1 episode" button is a full finger's size.

### New concepts

**Hover only where there is a mouse.** `@media (hover: hover)` means "this screen has a pointer that can hover". Phones don't, and without this check a tapped poster would stay "lifted" after your finger leaves. Tailwind 4 already does this for every `hover:` class; our own CSS in globals.css has to say it itself.

**Animate only transform and opacity.** Moving something with `transform` (translateY, scale) or fading it with `opacity` doesn't change the page layout, so the browser can do it smoothly on the graphics chip. Changing `top` or `height` would make it redo the whole page layout every frame. All of it is inside `@media (prefers-reduced-motion: no-preference)`, so a phone set to "reduce motion" gets no movement.

**Motion tokens.** `--dur-fast`, `--dur` and `--ease` in globals.css are the app's one rhythm: every transition uses them instead of its own numbers. The curve slows down at the end and never shoots past it, so nothing "bounces".

**:focus-visible.** It matches when you reach something with the keyboard, not when you click it with a mouse. That gives keyboard users a clear ring without drawing rings around everything you click.

**tabular-nums.** Normally a 1 is narrower than an 8, so a counter going from 11 to 18 shifts sideways. `tabular-nums` makes every digit the same width, so changing numbers (counts, "Episode 9/24", day numbers) stay still.

**Grouping sorted data in one pass.** `groupEntriesByDay` only compares each entry with the previous group, because the entries are already sorted by date: a new day always starts right after the last one. Same trick as `groupDiaryByMonth`.

### Files changed
- `app/globals.css`: motion tokens, focus ring, 16px fields on touch screens (stops iPhone zoom), button press at 0.97, no bounce on the toast and the "pop", the poster lift and shade, the star row.
- `components/StarRating.tsx` (new): the 5-star row, with a half star made by cutting a gold star at half its width.
- `lib/media/display.ts` + test: `starFills(rating)`, how full each of the 5 stars is.
- `lib/media/diary.ts` + test: `groupEntriesByDay(entries)`.
- `components/PosterGrid.tsx`: the lift and the shade with title and year.
- `components/DiaryView.tsx`: one big day number per day.
- `components/SocialLogCard.tsx`, `HomeDashboard.tsx`, `MediaItemView.tsx`, `StatsView.tsx`: use `StarRating`.
- `components/ProfileView.tsx`, `StatsView.tsx`, `ProgressTracker.tsx`: tabular-nums on counters; a 44px "+1" button.

### Exercise
Give the poster shade a second line with the media type ("Movie", "Manga") under the year. Hint: `TYPE_LABELS[log.media.type].one` from `lib/media/display.ts`, in a `<span>` with `text-xs`, inside `.poster-reveal` in PosterGrid.tsx.

### Landmarks (accessibility check, Dec 2026)
An automated checker (axe) flagged content sitting outside any "landmark". Landmarks are the big regions a screen reader can jump between: header, nav, main, aside, footer, or a section with a label. Everything on the page should live inside one, so nothing gets skipped. Exercise: open the page with your browser's accessibility tree (DevTools, Accessibility panel) and list the landmarks you see.

### Loading states and the "faint" colour (Dec 2026)
Five screens showed a bare "Loading..." line. They now show grey skeletons in the shape of what's coming (rows, or posters for picks), so the page doesn't jump when the data lands. Also, `--faint` is a decoration colour (about 3:1 contrast), so it can't carry words you need to read: the hint lines, track numbers and input placeholders that used it now use `--muted` (above 4.5:1). Exercise: find one more place where a grey colour carries text and check its contrast in your browser's DevTools colour picker.
Also: the light-mode `--warn` went from #946200 to #845700. On its own pale tint (the demo banner) the old one was 4.09:1, just under the 4.5:1 rule; the new one is 4.84:1. And `text-warn/80` (80% opacity) is gone: see-through text loses contrast, so it was down to about 3.1:1.

### Skip link (Dec 2026)
The first thing in the page is now a "Skip to content" link that stays hidden (`sr-only`) until you press Tab. Then it appears in the corner, and pressing Enter jumps past the banner and the nav straight to `<main id="main">`. Without it, a keyboard user tabs through every nav link on every page. Exercise: press Tab once on any page and follow the link.

### Browser bar colour and icon (Dec 2026)
`<meta name="theme-color">` tells a phone browser what colour to paint its own address bar, one value for light mode and one for dark (the `media` part). It now matches the page background, so the app looks like one piece on a phone. The small SVG icon is the tab icon: SVG stays sharp at any size.

Follow-up: page titles (title pages, diary, lists, profile, stats, feed...) went from 30px bold to 36px on phones and 48px from 640px, in the marquee font at its full 800 weight (the base-layer rule in globals.css; `font-bold` used to pull it down to 700). A narrow font can be big without wrapping much.

## Bug hunt (Dec 2026)
A pass over `lib/` looking for the odd cases real data brings: time zones, empty lists, odd import files. Every bug below first got a test that failed, then the smallest fix, then the test passed. Tests went from 607 to 675.

**1. A merged search result could sink below worse matches.** AniList sometimes has no English title, so the anime copy of *Spirited Away* is called "Sen to Chihiro no Kamikakushi", while the TMDB copy is "Spirited Away". They share the Japanese title, so `dedupe` rightly merged them, but the merged result keeps only the anime's titles. Ranking happened AFTER the merge, so the exact title you typed was forgotten and a fan game called "Spirited Away Fan Game" came first. Fix (`lib/sources/merge.ts`): rank first, then dedupe. The merged result now sits where its best-matching copy was. Test: "ranks a merged result by its BEST copy's title match".

**2. Two minutes of Steam came in as "0 hours".** 2 minutes = 0.033 hours, rounded to one decimal = 0.0. `cleanEntry` already turned 0 into "no progress", but it checked BEFORE rounding. Fix (`lib/import/plan.ts`): round first, then check. The same check is now `!(progress > 0)`, which is also true for `NaN` (any comparison with NaN is false), so a broken number can't fail the save. Tests: "drops a game played only a couple of minutes", "drops a progress that is not a number".

**3. One impossible date failed that title's import.** A date like "2024-02-30" in an import (AniList, Goodreads, Letterboxd) was passed on as is, and the Log checks refuse it, so that title wasn't imported. `cleanEntry` exists to stop exactly that, so it now drops a date that `isValidDate` says isn't real and keeps the rest. `isoFromParts` (AniList) also refuses Feb 29 in a non-leap year. Tests: "drops a finished date that isn't a real day", "isoFromParts pads months and days, and refuses a day that doesn't exist".

**4. One broken piece of AniList's answer crashed the whole import.** If a list or an entry came back as `null`, `list.entries` threw "Cannot read properties of null". Fix (`lib/import/anilist.ts`): `list?.entries ?? []` and `if (!entry) continue`, so a bad piece is skipped. Test: "skips a broken list or entry instead of crashing".

**5. Goodreads books often lost their year.** The code used the "Original Publication Year" column when the file had it, else "Year Published". Real exports always have both columns, but many rows leave the original year empty, so those books got no year at all (worse matching on Open Library). Fix (`lib/import/goodreads.ts`): choose per ROW, not per file. Test: "uses Year Published when a row's Original Publication Year is empty".

**6. `countLabel` crashed on an album.** Its list of words had every type but albums, so `words["album"][0]` read from `undefined`. No importer brings albums today, but the function accepts them. Fix: added `album: ["album", "albums"]`. Test: "countLabel: knows albums too".

**New tests without a bug behind them:** diary days in Montreal's time zone (an evening log, New Year's Eve, the night the clocks go back), the heatmap across Feb 29 and a clock change, empty history in stats and recommendations, the exact 4★ favorite limit, title ties sorted A to Z, Steam's exactly-30-days rule, CSV files with only a header, progress limits (100%, last page, 0 hours).

**How the time-zone tests work.** `diary.test.ts` sets `process.env.TZ = "America/Toronto"` before its Montreal tests and puts the old value back after. Node reads `TZ` again when it changes, so the test really runs "in Montreal" even on a computer set to UTC.

### Exercise
Run `TZ=Pacific/Kiritimati npx vitest run` (a real time zone at UTC+14). A few tests fail: they use noon UTC, which is the next day there. Read one failing test and explain in one sentence why noon UTC is "the same day everywhere" only from UTC-11 to UTC+11. Then change that test to use a `finished_at` day instead, so it passes in every time zone.

## Bug hunt 2: the screens (Dec 2026)
A second pass, this time over the screens (`components/`) and the demo storage, looking for what goes wrong with real people: double clicks, slow answers, broken saved data, blocked storage. Where the decision could live in a pure function, it moved there and got a test that failed first. Tests went from 675 to 690. No `innerHTML` or `dangerouslySetInnerHTML` anywhere: React escapes every title and review, so no XSS found.

**1. One broken demo save froze the whole app on "Loading".** `localStorage` can hold anything. `JSON.parse("null")` doesn't throw, it gives `null`, and an older save may have no `profiles`. The demo login code trusted the shape, so every call crashed, including the very first one (`getCurrentUser`), and `AuthProvider` had no `.catch`, so it never left "Loading". Fix (`lib/auth/mock.ts`, `lib/demo/seed.ts`): check each part with `Array.isArray` and fall back to empty, like the media store already did. `AuthProvider` now treats a failure as "signed out". Tests: "treats a saved 'null' as an empty database instead of crashing", "keeps the accounts of a save that has no profiles part", "ignores parts with the wrong shape", "hasDemoPeople answers false instead of throwing".

**2. Blocked storage crashed demo mode.** With "block all cookies", just READING `window.localStorage` throws. Fix: `pickStorage()` tries it inside a `try` and falls back to memory (the demo then works until you close the tab). `getDemoStorage()` makes that choice once for the logins, the logs and the demo people, so they all use the same place. Tests: the three `pickStorage` tests.

**3. A slow old answer could overwrite a newer one.** The home screen, a title's page, the feed and the profile counters reload after you log, undo or follow. Two reloads can answer in either order (a title's page always asks our server, so even demo mode waits on the network). The older answer arriving last showed old data, like a log you had just undone. Fix: `lib/ui/latest.ts`, a ticket counter: each load takes a number and its answer is used only if no newer load started. Test: "a slow OLD answer can't replace a newer one".

**4. The search page's first call could hide a real search's errors.** On load the page asks with an empty search to learn which sources use samples. In `next dev` that first call can be slow (the route is built on first use). If it came back after your real search, it replaced "TMDB: couldn't reach it" with nothing. Fix (`MediaSearch.tsx`): use it only if no search started yet.

**5. "Try a demo list" worked while an import was running.** The Preview button waited, this one didn't. A demo preview made during an import read your diary half-way through, so its Import button could save the same titles twice. Fix (`ImportView.tsx`): both buttons wait while loading or importing.

**6. An error page from the server showed "Unexpected token '<'".** The file imports read the match answer with `response.json()`. An HTML error page (a 504 from the host) isn't JSON, so you saw a message for programmers. Fix: `readMatchAnswer()` in `lib/import/match.ts` reads the text, parses it in a `try`, and says "Couldn't match the titles (error 504). Try again in a minute." Tests: the four `readMatchAnswer` tests (the HTML one failed on the old code).

**7. Removing a list item left ↑ ↓ live.** A move pressed during the remove still listed the removed title, so the store refused it with "This list changed somewhere else (another tab?)", about your own click. Fix (`ListView.tsx`): a remove sets `saving` too, which already disables every button.

**8. Double clicking "Add" (to a list) added twice.** The second add failed with "It's already in this list." and that error could replace "Added". Fix (`AddToList.tsx`, `ListAddSearch.tsx`): the button waits while an add saves.

**9. Logging from the bridge picks didn't refresh the home rows.** The rows above kept offering the title you'd just logged. Fix: `HomePicks` takes an `onLogged` callback, and the home screen reloads.

Bugs 3, 4, 5, 7 and 8 need a slow network to show up, so they mostly hit the real Supabase mode, not the demo (where saves finish before your next click). They were found by reading the code and following the order things happen in, not by a failing test of the screen (tests here run without a browser).

### Exercise
Open `lib/ui/latest.test.ts`. Write a new test with THREE loads (a, b, c) that answer in the order c, a, b. Before running it, write down which ones you expect in `shown`. Then run `npx vitest run lib/ui` and check your guess.

## Security review (Dec 2026)
A full pass over the database rules (every file in `supabase/migrations/`) and the server routes (`app/api/*`), looking only for holes someone could really use. Most of the classic mistakes were already closed by the earlier passes: every table has RLS on, every UPDATE rule has a `with check`, `delete_my_account()` has `set search_path = ''` and only deletes `auth.uid()`, the secret keys have no `NEXT_PUBLIC_`, no route fetches an address the visitor chooses (each source's id is checked or encoded before it goes in a URL), inputs have size limits, and upstream error pages are never sent back as they are.

**The one hole: likes on a private person's reviews were public.** `review_likes` was readable with `using (true)`. Private profiles hide a person's logs, but the likes ON those logs stayed readable by anyone, logged out too: who liked which of their reviews, when, and how many. Fix: a new migration, `20261219000000_security_review.sql` (we never edit an old one, a database that already ran it would never see the change). A like is now readable only if you can read its review, or if it's your own. The trick is `exists (select 1 from public.logs ...)`: a subquery inside a policy runs with the asker's rights, so the logs rule (`can_see_user`) applies inside it, and a hidden log has hidden likes. Run it in Supabase's SQL Editor after the other files.

**A test that reads the SQL.** `lib/security/migrations.test.ts` reads the migration files in date order and "replays" them: each `create policy` adds a rule, each `drop policy` removes one, like the database would. Then it checks what's left: RLS on for every table, every UPDATE rule has `with check`, no private table (`logs`, `lists`, `list_items`, `review_likes`) is readable with `using (true)`, and nobody but the server can add shared titles. Without the new migration, two of its tests fail. It can't prove a rule is right (only a real database can), but it catches the copy-paste mistakes that cause most leaks.

### Exercise
In a scratch copy of a migration (don't commit it), add an UPDATE policy on `public.lists` with only `using ((select auth.uid()) = user_id)` and no `with check`. Run `npx vitest run lib/security` and read the failure. Then explain in one sentence what an attacker could do with that rule (hint: change `user_id` on their own list). Delete the scratch file.

## Map of the code (Dec 2026)
`ARCHITECTURE.md` already has the full folder table and follows one search from the keyboard to the screen, so read it first. This map is the other half: an order to read the files in, one line each, and the one function per file to start with. Follow it top to bottom: the early files are the building blocks the later ones use.

1. `lib/media/types.ts`: the shapes of everything (a log, a media item, a list) and the `MediaStore` interface. Read the `MediaStore` interface first: it's the menu of everything the app can save or load.
2. `lib/media/index.ts` and `lib/auth/index.ts`: the switch between demo mode and Supabase. Read `getMediaStore()`.
3. `lib/media/mock.ts`: the demo store, saved in localStorage. Read `createMockMediaStore()`, the easiest version of the menu above.
4. `lib/media/validation.ts`: the rules a log must follow before it's saved. Read `validateLogInput()`.
5. `lib/sources/types.ts`, then `lib/sources/tmdb.ts`: the adapter contract and one adapter. Read `tmdbMovieToMediaResult()` to see a foreign answer become our `MediaResult`.
6. `lib/sources/shared.ts`: the cleaning helpers every adapter uses. Read `fetchJson()` (timeout + readable errors).
7. `lib/sources/unified.ts` and `lib/sources/merge.ts`: ask every source at once, then merge. Read `unifiedSearch()`, then `isSameItem()`.
8. `app/api/search/route.ts`: the server door the browser knocks on. Read `GET()`. The other routes in `app/api/` follow the same pattern.
9. `components/AuthProvider.tsx`: who is logged in, shared with every page. Read `useAuth()`.
10. `lib/ui/latest.ts`: the "only the newest answer counts" ticket counter. Read `createLatestGate()`; most screens below use it.
11. `components/MediaSearch.tsx`: the search page. Read `runSearch()`.
12. `components/LogMediaForm.tsx`: the form that saves a log. Read `handleSubmit()`.
13. `components/HomeDashboard.tsx` with `lib/media/home.ts`: the home screen and its picks. Read `loadHome()`, then the `Explore` component (infinite scroll).
14. `lib/media/recommend.ts`: "Picked for you" and the bridge picks. Read `recommend()`, then `bridgePicks()`.
15. `lib/media/stats.ts` and `components/StatsView.tsx`: the stats page and diary heatmap. Read `diaryHeatmap()`.
16. `lib/media/supabase.ts`: the real database version of the store. Read `readAllPages()` (why Supabase needs paging), then `findOrCreateMediaItem()`.
17. `supabase/migrations/20261105010000_media_logs_lists_follows.sql`: the tables and their Row Level Security rules. Read the `logs` policies first, then `can_see_user` in `20261211000000_private_profiles_and_delete.sql`.
18. The rest, once the above makes sense: `lib/import/` (Letterboxd, Goodreads, AniList, Steam, your own backup; start with `matchInBatches()` in `match.ts`), `lib/export/log-csv.ts` (`csvCell()`), `lib/rate-limit.ts` (`rateLimitOrNull()`), `lib/sources/details.ts` (title pages, `getMediaDetails()`) and `lib/ui/toast-queue.ts` (the Undo messages).

Each `lib/` file has a `.test.ts` next to it: reading the tests is often the quickest way to see what a function is for.

## Speed pass (Dec 2026)

Goal: send less JavaScript before a page can start. "First Load JS" is what the browser downloads (gzipped) before a page works. Next.js 16 no longer prints it after `npm run build`, so it was measured from the build files (`.next/`), before and after, in demo mode (no Supabase keys).

| Route | Before | After |
|---|---|---|
| every page (shared part) | ~201 KB | ~138 KB |
| `/` | 245 KB | 161 KB |
| `/media/[type]/[id]` | 244 KB | 165 KB |
| `/search` | 238 KB | 157 KB |
| `/u/[username]/stats` | 238 KB | 158 KB |
| `/u/[username]/year/[year]` | 237 KB | 156 KB |
| `/feed` | 224 KB | 159 KB |

**New concepts**

- **Dynamic import, `import("...")`.** A normal `import` at the top of a file puts that code in the page's first download. `await import("./file")` puts it in its own chunk, fetched only when that line runs.
- **A stand-in object (Proxy).** `lib/lazy.ts` makes an object that looks exactly like the auth service or the media store. Calling a method first waits for the real one to download, then calls it. Nothing else in the app had to change. TypeScript makes you write the non-async members by hand (`mode`, `onAuthChange`).
- **Load extras alongside the data.** The sample catalog (saved search answers) used to be in every page that recommends things. Now each page's loader asks for it in the same `Promise.all` as its database calls, so it downloads at the same time instead of before the page can start.
- **Load on click.** The demo-people seed (home) and the year-in-review picture code only run when you press a button, so they load inside the click handler.

**Files**

- `lib/lazy.ts` (+ `lazy.test.ts`): `once()` and `lazyService()`.
- `lib/auth/index.ts`, `lib/media/index.ts`: the Supabase backends (and the demo media store) load with `import()`.
- `lib/sources/load-catalog.ts`: `loadSampleCatalog()`, the lazy version of `sampleCatalog()`.
- `components/useSampleCatalog.ts`: the catalog for pages that use it while drawing (stats, year review). They keep their skeleton until it's here.
- `components/HomeDashboard.tsx`, `HomePicks.tsx`, `MediaSearch.tsx`, `MediaItemView.tsx`, `StatsView.tsx`, `YearReviewView.tsx`: use the lazy catalog; the seed and the share picture load on click.

**Looked at and left alone:** covers already use `next/image` with `fill` inside a 2:3 box plus `sizes` (no layout shift); the title font is one variable file; the demo seed on `/feed` is used while drawing, so splitting it gave nothing.

**Exercise:** `components/SettingsView.tsx` imports `logsToCsv` from `lib/export/log-csv.ts`, used only when you press "Download". Move that import into the click handler with `await import(...)`, rebuild, and compare the `/settings` chunks in `.next/static/chunks`. Did it shrink by more than 1 KB? If not, undo it and write down why (small files often aren't worth their own chunk).

## Bug hunt 3: data and time (Dec 2026)
A third pass with three new questions: does data survive a round trip (export, import, delete), does the app hold up after a year of heavy use (5,000 logs), and does it notice time passing (midnight, New Year, clock changes, an empty first day)? Each bug got a failing test first, then the smallest fix. Tests went from 700 to 722.

**How "a year of use" was measured.** A throwaway test saved 5,000 logs through the demo store, then timed every stats function on them. All of them (ratings, top genres, yearly recap, year in review, heatmap, diary, tier list, recommendations, CSV export) took under 25 ms each, so nothing needed speeding up. Two numbers stood out: the saved data was 3.5 million characters (about 700 per log), and each save took about 12 ms once there were 4,000 logs, because the demo store reads and rewrites the WHOLE save every time.

**1. A full browser storage showed a programmer's error.** Browsers give localStorage about 5 MB per site, so the demo fills up around 7,000 logs. The browser then throws `QuotaExceededError: Failed to execute 'setItem'...`, and the Log form showed exactly that. Fix (`lib/auth/mock.ts`): `saveOrExplain()` saves, and if the error's name says "quota" (Chrome and Safari call it `QuotaExceededError`, older Firefox `NS_ERROR_DOM_QUOTA_REACHED`), it throws a plain message instead: the storage is full, download your log, delete old ones or connect Supabase. Any other error passes through unchanged. Both demo stores (logins and logs) save through it. Tests: "says the storage is full in plain words, and saves nothing", "knows Firefox's older name for the same error", "lets any other storage error through unchanged".

**2. Deleting your demo account left your data behind.** In Supabase, deleting your account deletes your logs, lists, follows and likes too: every table points to `profiles` with `on delete cascade`. The demo only removed the login and the profile, so your ratings still counted in everyone's averages and "Rated 4.6★ by 9 people", your reviews stayed on title pages, and you still counted as a follower. Fix: `forgetUser()` in `lib/media/mock.ts` does what the cascade does (media items stay: they're a shared cache), and the demo `deleteAccount()` calls it. It loads the media code with `await import()`, so the speed pass's split stays. Test: "removes your logs, lists, follows and likes, and keeps everyone else's".

**3. On January 1, challenges could lock you out for good.** The limit of 5 challenges counted EVERY year, but the card only shows this year's. With 5 challenges in 2026, the 2027 card had no form to add one and no button to remove the old ones. Fix (`lib/media/challenges.ts`, `ChallengesCard.tsx`): the limit is 5 per year. Tests: "the limit is per year: last year's full list doesn't block this year's", "still stops at the limit inside one year".

**4. A finish date after today failed that title's import.** AniList lets you type any date (a typo like 2062 happens), and a list kept in a time zone ahead of yours can say "finished today" while it's still yesterday here. Our Log rules refuse a future day, so that title wasn't imported. Fix (`lib/import/plan.ts`): `cleanEntry` drops a date after today, like it already dropped Feb 30. It takes `today` as a parameter (default: your local day) so tests don't depend on the real clock. Test: "drops a finished date after today instead of failing the save".

**5. A page left open past midnight kept yesterday as "today".** The stats heatmap and the challenges card read today's date only when they draw, and nothing makes them draw at midnight. Fix: `components/useToday.ts` gives today's date and draws again right after local midnight (and when you come back to the tab, because a sleeping laptop can fire a timer late). The timing is `msUntilNextDay()` in `lib/ui/today.ts`, which builds "tomorrow at 00:00" in your own time zone, so the 23-hour and 25-hour nights when the clocks change come out right. Tests: the five `msUntilNextDay` tests (the clock-change ones run in Montreal's time zone).

**New tests without a bug behind them:** deleting a log keeps the title in your lists (a list is its own thing) but removes your rating everywhere; a log at 10:30 pm on Dec 31 belongs to the old year's review; the heatmap's last week on Jan 1 runs Dec 28 to Jan 3; an empty year and an empty heatmap give zeros and nulls, never NaN; 5,000 logs in scrambled order land in the right months, buckets and years.

**Follow-up: a review of the speed pass found six small bugs.** (1) In Supabase mode, if the Supabase file failed to download (offline), the sign-in listener was never attached, so signing in later did nothing visible. `once()` in `lib/lazy.ts` now has `whenLoaded(onLoad)`: it runs `onLoad` on the first SUCCESSFUL download, even a later retry, and `lib/auth/index.ts` also retries when the browser fires its `online` event. Tests: the two `once().whenLoaded` tests in `lib/lazy.test.ts`. (2) A tag browse bumped the search counter, which blocked the startup "sample data" note; `MediaSearch.tsx` now uses its own `sourcesFromRealSearch` ref. (3) `useSampleCatalog.ts` stored `[]` forever after one failed download; now a failure is only a flag, so a later page can still get the real list. (4) The year-in-review image code now starts downloading when the button appears, so Safari doesn't forget the click before `navigator.share`. (5) Stats and year in review check `lookup.error` before the skeleton, so an error isn't hidden. (6) A comment said "Five requests" for six.

**Looked at and left alone:** our CSV export already reads back exactly with our CSV reader (a test existed); older saves without `progress_unit`, `genres`, follows or lists already load; percentages and averages all check for zero first.

### Exercise
In `lib/ui/today.test.ts`, add a test for the night between Feb 28 and Mar 1, 2028 (a leap year: is there a Feb 29?). Predict the answer for `msUntilNextDay(new Date(2028, 1, 28, 23, 0))` before you run `npx vitest run lib/ui`, then explain in one sentence why `new Date(2028, 1, 29)` and `new Date(2027, 1, 29)` give different days.

## Database tests (Dec 2026)
**What RLS is.** Row Level Security is a set of rules inside Postgres that decide, row by row, who may read or change what. The browser talks to Supabase with a public key anyone can copy, so these rules are the real lock on the data, not the JavaScript. A `using (...)` rule picks which existing rows you may touch, and a `with check (...)` rule checks the row after your change (that's what stops you from moving your log to someone else's `user_id`).

**Why a second kind of test.** `lib/security/migrations.test.ts` only READS the SQL. The new files in `supabase/tests/` RUN it: a throwaway Postgres gets every migration, then pretend people (Ana, Ben, Cleo, Dan, Eve) try things. Ana and Ben try to read, write, edit and delete each other's rows, a logged-out visitor tries everything, Cleo goes private and the others check they can't see her logs, lists or likes any more, and Dan deletes his account while the test counts every table before and after to prove only his rows went. 100 checks, each printed as `ok - <sentence>`. They found no new hole. Two behaviours are kept on purpose for now and marked "current behaviour" in `06_private_profiles.sql`: who follows a private person stays public, and the likes a private person gives on public reviews stay visible.

**How to run them.** From the repo root (PostgreSQL must be installed): `tools/supabase-test/run.sh apps/media-log`. It ends with `All database checks passed.`, or stops at the first `FAILED: ...` line. The files run in name order on ONE database, so `03_logs.sql` reuses the people made in `01_people_and_profiles.sql`.

**Files.** `supabase/tests/01_people_and_profiles.sql` (people, profiles, and three helpers: `test_ok`, `test_rows`, `test_blocked`), `02_media_items.sql` (only the server adds titles), `03_logs.sql`, `04_lists.sql` (lists and list items), `05_follows_and_likes.sql`, `06_private_profiles.sql`, `07_delete_account.sql` (also checks that every table has RLS on and that `delete_my_account` is the only admin-rights function).

### Exercise
In `04_lists.sql`, add a check that Ben cannot see Ana's private list by its id (`select count(*) from lists where id = 'c1000000-0000-0000-0000-000000000002'`). Predict the count first, run the tests, then break it on purpose: in a scratch migration (don't commit it), recreate the lists read policy with `using (true)` and watch which `ok` lines turn into `FAILED`.

## Bug hunt 4: fuzzing (Dec 2026)
**What fuzzing is.** Instead of writing inputs by hand, a program makes thousands of odd ones (emoji, right-to-left marks, half an emoji, a null character, `&#99999999;`, words like `constructor`, 10,000-character texts, JSON with the wrong shapes) and throws them at every function that reads outside data: the file imports, pasted names and links, the progress box, the search box, news feeds, other sites' answers, and the demo data saved in the browser. The test doesn't know the right answer for each input, so it checks rules that must ALWAYS hold ("properties"): it never crashes, a number is never NaN, a name stays under its limit, a 10 KB text takes under 50 ms, and what our CSV export writes, our CSV reader reads back the same.

**Why the randomness has a seed.** `Math.random()` gives new numbers every run, so a failure might never show up again. `lib/fuzz.test.ts` has its own tiny generator, `mulberry32(1)`: the same seed gives the same "random" numbers every time, so every run tries exactly the same inputs and a failure always repeats. The whole file takes about half a second. Each bug it found also got a normal test (with the smallest input that broke it) next to its function. Tests went from 724 to 753.

**1. One odd headline hid all the news.** `&#99999999;` in a feed is a number past the last Unicode letter (0x10FFFF), and `String.fromCodePoint` throws on it. `parseRss` threw, `fetchNews` caught it and showed no news at all. Fix (`lib/sources/news.ts`): `letterFromCode()` gives "\uFFFD" (the "?" in a box browsers show) for an impossible number. Tests: "turns an impossible &#...; into the replacement mark instead of throwing", "one broken headline no longer hides the other articles".

**2. Removing HTML tags could eat words, and was slow.** `stripHtml` used `/<[^>]*>/`: "a `<`, then anything but `>`, then `>`". In "1 < 2 <i>yes</i>" the stray `<` swallowed " 2 <i>" as if it were one tag, leaving "1 yes". And with many `<` and no `>`, each `<` scanned to the end of the text: 10 KB took 35 ms, 100 KB over 3 seconds (that's "quadratic": 10 times the text, 100 times the work). Fix (`lib/sources/shared.ts`): `/<[^<>]*>/`, so a tag stops at the next `<`. Tests: "stays fast on 100 KB of '<' with no '>'", "still removes real tags next to a stray '<'".

**3. A Goodreads shelf called "constructor" broke that book's save.** Goodreads lets you name your own shelves. `SHELF_STATUS["constructor"]` is NOT undefined: every JavaScript object inherits `constructor`, `toString`, `hasOwnProperty`... from `Object`, so the status became a function and the save refused it. Fix (`lib/import/goodreads.ts`, and the same line in `lib/import/anilist.ts`): `Object.hasOwn(SHELF_STATUS, shelf)` only counts the object's OWN keys. Tests: "treats a shelf called constructor, toString or __proto__ as 'read' like any custom shelf", "skips a status that only exists on every object".

**4. A null inside AniList's answer failed the whole search or import.** AniList's schema allows null for a studio, a staff edge, a staff member, their name or a tag, but the code read `edge.node.name.full` straight through. One null threw "Cannot read properties of null", so AniList showed an error instead of its other results, and the AniList import failed completely. Fix (`lib/sources/anilist.ts`): `?.` at each step (a missing name is skipped), and the types now say "can be null", which made TypeScript point at the same crash in the title page's staff list (`lib/sources/details.ts`, which also showed "null (Story)" for a nameless person). The import now uses the search's own check (`looksLikeMedia`), so an entry with no title is skipped instead of crashing. Tests: the two "nulls inside the answer" tests in `anilist.test.ts`, the "odd answers" tests in `import.test.ts`, "skips staff with no edge, node or name".

**5. One wrongly shaped part of the demo save wiped everything.** Bug hunt 2 fixed the demo LOGINS for odd saves; the demo MEDIA store still used `?? []`, which only replaces a missing part. `"follows": {}` (an object, not a list) made every follow and feed call throw, and `"logs": {}` threw inside `load()`, whose `catch` then returned an EMPTY database: the next save erased your lists and everything else. Fix: `recordsIn()` in `lib/auth/mock.ts`, used by both demo stores and the seed: a part that isn't a list counts as empty ON ITS OWN, and null or numbers inside a list are skipped. Tests: "a broken part counts as empty, and the other parts are kept", "skips entries that aren't objects", "mock auth: null entries inside the saved lists", "hasDemoPeople: null entries in the saved logins".

**6. The progress box read programmer numbers.** `Number("0x10")` is 16 (hexadecimal), `Number("1e3")` is 1000 and `Number("0b11")` is 3, so a typo could log 1,000 hours with no message. Fix (`lib/media/progress.ts`): only plain digits, an optional sign and one decimal point count; anything else is NaN, and the form says "The progress must be a number." Test: "refuses hex, binary and exponent forms".

**7. A long search could cut an emoji in half.** Most emoji are TWO "units" in a JavaScript string (a "surrogate pair"), and `slice(0, 100)` counts units, so the 100th could be half an emoji. That half is invalid text: `encodeURIComponent` throws on it and other tools turn it into "?". Fix (`cleanQuery` in `lib/sources/shared.ts`): a lone first half at the end is removed. Test: "never cuts an emoji in half".

**Looked at and left alone:** TMDB, IGDB, MusicBrainz and Open Library answers only break with wrong TYPES (a number where a list goes), which those plain JSON APIs don't send, so they weren't changed (a broken answer there is still caught and shown as that source's error). `parseRss` is slow only on 100 KB of unclosed `<item>` (Google's feeds are small and well-formed). `newsAge` gives "NaN" for a non-date, but it's only ever given dates that `pickRecentNews` already checked. A link with a broken `%` code (`/u/%E0%A4%A`) answers "Internal Server Error": Next.js itself fails before our page code (`/media/...`, which already catches the error, does it too), so it can't be fixed in this app. Every API route's checks (`cleanMatchRequest`, `parseCacheRequest`, `parseMediaItemParams`, the news title limit, the AniList and Steam name checks) held up against random bodies and addresses.

### Exercise
Open `lib/fuzz.test.ts` and change `mulberry32(1)` to `mulberry32(2)`. Run `npx vitest run lib/fuzz.test.ts`: it still passes, with completely different inputs. Now break something on purpose: in `lib/import/goodreads.ts`, put back `SHELF_STATUS[shelf] ?? "completed"` and run the fuzz file again. Which test fails, and what was the input? Before you look, write down which of the words in `PIECES` you think caused it. Undo your change afterwards.

## Accessibility pass 2 (Dec 2026)
The automatic checker (axe) already passed, so this pass read every screen the way a keyboard user and a screen reader user would use it. axe can see that a button has a name; it can't see that pressing it throws you back to the top of the page.

**Focus that got lost.** When the element that has keyboard focus disappears, the browser drops focus on `<body>`, and the next Tab starts again from the nav bar. That happened a lot:
- "Log it" (search, home rows, bridge picks, title page) swaps the page for the log form. Now the form's title takes focus when it opens (`LogMediaForm`), Cancel puts focus back on the very "Log it" you pressed, and Save goes to the "Logged Dune" message (search), the greeting (home), the section title (picks) or "My log" (title page). The helper is `components/useReturnFocus.ts`: it remembers the button's position among all `[data-return-focus]` buttons and focuses the same position once the list is back.
- A button with `disabled` loses focus the moment it turns off. Every "saving..." button (Save, +1 ep, Follow, Like, Add, the private switch, Download CSV, Save as image, Preview, Search...) now uses `aria-disabled` instead: it looks and reads as off, keeps focus, and its handler ignores the press (`if (busy) return`). `disabled` is kept only for buttons that can't be used at all (an empty search box, the top row's ↑).
- List page: after ↑ or ↓ focus stays on the moved row's button (or its other arrow at the top or bottom, `focusAfterMove`), and after ✕ it goes to the next row's ✕ (`focusAfterRemoval`), or the add box when the list is empty.
- Tier list: a dropped poster is a new button in another row, so it gets focus back by id; Escape puts a picked-up poster down; "Put everything back" focuses the page title.
- The Undo message: pressing Undo or × (or Escape, new) removes the message with your focus inside it, so `Toaster` remembers where focus came from and returns it there.
- Also: deleting a log, hiding "first steps", removing a challenge, the +1 ep button vanishing at the end, and the Import button vanishing when the import starts.

**What gets read out.** `role="status"` (or `aria-live="polite"`) is read when its text changes, without moving focus. Added: the search result count, "Dune is now number 2 of 5", "Removed Dune", "Added Dune to the list", "Saved: Episode 10/24" on the tracker, challenge added/removed (and why a duplicate didn't appear, which was silent before). Fixed the opposite problem on Import: the whole panel was live, so it read the entire preview list and "Importing 1 of 300, 2 of 300..." for every title. Now one hidden sentence per stage, and the import progress only changes every 25 % (`importProgressAnnouncement`).

**Forms.** The log form, the tracker and the new-list form now run the same check as the store BEFORE saving (`validateLogInput`, `planLogUpdate`, `validateListInput`), and those checks now say which box is wrong (`field: "rating"`). That box gets `aria-invalid`, `aria-describedby` pointing at the error, and the cursor. The list title says it's needed (`aria-required`), the progress box reads "of 24 episodes" with it and only offers a decimal keypad for hours, login and username errors are tied to their boxes, and import boxes don't auto-capitalize names.

**Words instead of pictures.** "★★★½" is read as "black star, black star..." so `StarsText` hides it and says "3.5 out of 5 stars". The rating chart now lists its bars in words, the heatmap has a hidden total ("14 titles on 9 different days"; the per-day counts were only in mouse tooltips), repeated "Log it", "Add" and "Remove" buttons say which title they're for, tag buttons in results say on/off (`aria-pressed`), "Read more" says open/closed (`aria-expanded`), the nav marks the page you're on (`aria-current`), and the like count no longer relies on `aria-label` on a plain `<span>` (most screen readers ignore it there).

**Files.** `lib/ui/a11y.ts` (+ tests): the small rules above. `components/useReturnFocus.ts`. `lib/media/validation.ts` and `lists.ts`: errors carry `field`. Plus small changes in most components listed above.

**Left for you to decide.** The Undo message still goes away after 6 s (8 s for a delete) unless you hover or focus it; a keyboard shortcut to jump to it (or a longer time) would help people who Tab slowly. Drag and drop on lists stays mouse-only, with ↑ ↓ as the keyboard way.

### Exercise
On a list with at least three titles, use only the keyboard: Tab to the second title's ↓ and press Enter three times. Where is focus after each press, and what does the screen reader (or the hidden `role="status"` line in the browser's dev tools) say? Then open `components/ListView.tsx`, replace `aria-disabled={saving}` on the ↓ button with `disabled={saving || index === items.length - 1}` like before, and try again: watch `document.activeElement` in the console after a press. Undo your change afterwards.

### Review fixes
A review of this pass found focus and announcements that still went wrong. Focus now only moves after something slow (a save, an import, an Undo) if you're still where you were (`focusStillIdle` in `lib/ui/a11y.ts`), and "Log it" remembers WHICH title (`data-return-focus={mediaResultKey(media)}`), not its position, because the lists change while the form is open. A status line is only read when its text changes and only if it was already on the page, so the search count is now one always-present line, repeated messages name their title or search, and nothing that gets focus sits inside a live region too (it was read twice).
The duplicate-challenge message now shows on screen, "Add to list" stays focusable once the title is in every list (`aria-disabled`), and the import's progress line takes focus once instead of on every title.

## Edit a saved log, and "12,5" hours (Dec 2026)
**What you see.** On a title's page, "My log" now also has your rating, your review and (once it's finished) the date. Before, only the status and the progress could change after saving, so an anime you tracked to its last episode could never get its stars. When "+1 ep" reaches the end, the line now adds "You can rate it above."

**"Missing" is not the same as "empty".** The "+1 ep" button and the Save button both call `updateLog`, but "+1" knows nothing about your rating. So in `LogUpdateInput` every part is optional, with three meanings: `rating: 4` = change it, `rating: null` = clear it, no `rating` at all (`undefined`) = don't touch it. That's why `planLogUpdate` compares with `=== undefined` and not with `if (!change.rating)`: the short version can't tell "clear it" from "leave it". `reviewText` ("" clears it) and `finishedAt` work the same way.

**An old tab must not win.** Save used to send every box each time. With the same title open in two tabs, pressing Save in the old one put the old rating back, and a book you had just finished went back to "Reading, page 100" without its date. The status and progress follow the same rule as the rating now. `changedParts` (`lib/media/validation.ts`) compares the boxes with the log the form started from and sends only what you changed (the number and its unit always go together: 50 can be a page or a percentage). One exception: when the log is only finished now, the date is always sent, because leaving it out means "use today" and you may have cleared it on purpose.

**You can keep typing while it saves.** After a save, the boxes show what was really saved, but only if they still hold what you sent: `setReview((now) => (now === review ? saved : now))`. `now` is the text at this moment; `review` is the text from when you pressed Save. Every box does this, except that "+1" always shows its new number.

**Nothing else had to change.** The year recap, tier list, taste match and averages aren't stored: each page works them out from the logs, so they follow an edit by themselves. The tests in `mock.test.ts` check that. Only "Reviews", lower on the same page, had its own copy, so `handleUpdated` asks for it again.

**Two rules worth knowing.** If you cleared the rating of a rewatch, the tier list, average and taste match use your last rated log of that title (they always skipped logs with no rating). And a row you chose yourself on your tier list stays, even if the stars change.

**A number box can lie.** With `type="number"`, Chrome in English throws the comma away before our code sees it: "12,5" hours arrived as "125" and was saved. The progress box is now `type="text"` with `inputMode="decimal"` (phones still show the number keypad), so `parseProgressText` gets what you typed and turns "12,5" into 12.5. Only for hours: "1,000" pages would have become page 1, so for any other unit a comma or a dot gets "Use a whole number of pages."

**Files.** `lib/media/types.ts` (`LogUpdateInput`), `lib/media/progress.ts` (`parseProgressText`), `lib/media/validation.ts` (`changedParts`, `planLogUpdate`; the review and date checks are now two small functions shared with the log form), `components/ProgressTracker.tsx`, `components/ProgressField.tsx`, `components/MediaItemView.tsx`. No database change: the columns and the "only your own logs" rule were already there.

### Exercise
The tracker can't change "I've seen it before (rewatch)" yet. Add `rewatch?: boolean` to `LogUpdateInput`, and in `planLogUpdate` use `change.rewatch ?? log.rewatch`. Why is `??` right here, and what would `||` do when you untick the box? Write that test first, then add the checkbox to `ProgressTracker.tsx` (copy it from `LogMediaForm.tsx`).

## Design pass (Dec 2026)

A review of the real screens (phone and laptop, light and dark) found five things worth fixing. No new feature, nothing changes in what is saved.

**1. The home page scrolled sideways.** Every "+ Log it" button holds a hidden label for screen readers (`sr-only`: "Log it: Interstellar"). Those labels were making the page 2000px wide. The row of posters now has the class `relative` (`Strip` in `components/HomeDashboard.tsx`).

**The concept: who clips an absolute element?** `sr-only` uses `position: absolute`. An absolute element is placed relative to its nearest *positioned* ancestor (one with `position: relative`, `absolute`...). A box with `overflow-x: auto` only clips an absolute child if that box is positioned too. The row wasn't, so the hidden labels of the off-screen cards escaped it and stretched the whole page. One word, `relative`, puts them back inside the row. Nothing else changes: the focus ring and scrolling the row with the keyboard work as before.

**2. "My log" said the review twice.** The card printed your review, then showed it again in the "Review" box right under it. The printed copy is gone (`components/MediaItemView.tsx`): the box is always there, and other people still read the review under "Reviews". "Save" is now the filled red button, because it is that card's main action (`components/ProgressTracker.tsx`).

**3. Year in review cut a long title on a phone.** The little poster next to "Opening night" was written `<Poster className="w-16" />`, but `Poster` already has `w-full`. When two classes set the same thing, the order you type them in does not matter: the one that comes later in the CSS file wins, and that was `w-full`. The poster took all the room and pushed the title off the card. The poster now sits in its own `<div className="w-16 shrink-0">` (`Bookend` in `components/YearReviewView.tsx`).

**4. "listened Cowboy Bebop".** You listen *to* an album. `feedAction` in `lib/media/feed.ts` adds "to" for albums: "listened to", "relistened to", "is listening to", "wants to listen to". "dropped" and "paused" need nothing. A poster with no picture also keeps its title inside the little frame now (a word that is too long breaks onto the next line) instead of cutting it (`components/Poster.tsx`).

**5. Seven boxes of "0" on a profile.** The profile now shows one line, "5 Movies  2 Series  1 Book", with only the media types you have logged (`components/ProfileView.tsx`). A new profile goes straight to "Your shelf is empty".

**Finger-sized targets.** The links in the top bar and "+ Log it" are 44px tall (`min-h-11`). Only the touch area grew: the text is the same size, and the bar's own padding shrank so the header is as tall as before.

**Files.** `components/HomeDashboard.tsx`, `MediaItemView.tsx`, `ProgressTracker.tsx`, `YearReviewView.tsx`, `Poster.tsx`, `ProfileView.tsx`, `NavBar.tsx`, `lib/media/feed.ts` (+ test). Tests: 792 before, 793 after.

### Exercise
Open the home page, press F12, and in the Console type `document.documentElement.scrollWidth`. It should equal the window's width. Now remove `relative` from `Strip` and look again. Then find another way to fix it: what happens if you put `relative` on the "+ Log it" button instead, and why does that work too?

## Put your log back, and "Keep going" (Jan 2027)
**What you see.** Import has a fifth panel, "Your Media Log backup", that reads the file from Settings > Download my log. The home screen now starts with "Keep going": what you're in the middle of, with a "+1 ep" button on each card and an Undo.

**A backup you can't put back isn't a backup.** The download existed, but nothing could read it. That mattered most for demo mode: your log lives in one browser, and once the Supabase keys are set the app looks at the real database instead. Now you download before, and import after. Most of the code was already there: `parseBackupCsv` turns each row into the same `ImportEntry` the other imports make, so the same checks and the same preview apply.

**Round trip: the concept worth understanding.** When one function writes and another reads, the best test does both and compares: log -> CSV -> log must give back the same log (`roundTrip` in `backup.test.ts`). It catches what a test of each half misses. Example: a review starting with "-" gets a `'` in front in the file, so Excel doesn't run it as a formula. Reading it back has to take that `'` off again.

**Which row is which?** The other imports skip a title you already have. Here the same film can be in the file three times on purpose (rewatches). The first version just counted ("3 in the file, 1 in the diary, add 2"), and the review found how it breaks: if the OLD log was the missing one, it added the new one twice. Now a finished row only matches a log of the same title on the same day (`planRestore`).

**Waiting when told to.** Our server saves at most 30 new titles a minute for each visitor, and answers 429 ("too many requests") after that. An import of 300 titles would have failed from the 31st on. `fetchWithRetry` (`lib/retry.ts`) reads how long to wait from the `Retry-After` header, waits, and tries again. It takes the wait as a parameter, so its tests don't really wait.

**Files.** `lib/import/backup.ts`, `lib/retry.ts`, `components/KeepGoing.tsx` (new, tests next to the two in `lib/`), `lib/media/home.ts` (`keepGoing`), `lib/export/log-csv.ts` (three more columns: total units, genres, cover), `components/ImportView.tsx`, `components/HomeDashboard.tsx`, `lib/media/supabase.ts`. No database change, no new library.

**Not in the file:** lists, likes and follows. An unfinished log gets today as its logging day, and "Episode 0/24" comes back with no progress.

### Exercise
"Keep going" shows the last thing you logged first. Change `keepGoing` in `lib/media/home.ts` so the title closest to its end comes first (hint: `progressPercent` in `progress.ts`, and decide where a `null` goes). Write the test before the code.
