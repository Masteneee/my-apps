# LEARNING.md: Wellbeing

## Stage 1: Skeleton + accounts + PWA (2026-11-05)

### What we built
A Next.js app with a calm, mobile-first look (light and dark). You can sign up, pick a username, see an
empty "Today" home page and your profile, and log out. The login code is **copied** from the media log
(not imported from it, so each app stays independent) and trimmed. Like the media log, it runs in
"demo mode" (accounts saved in your browser) until you add Supabase keys. On top of that, the app is a
**PWA**: it has a manifest and icons so it can be installed, and a service worker so it opens offline.

### New concepts

**Progressive Web App (PWA).** A PWA is a normal website that a phone can install like an app: it gets
an icon on the home screen, opens full screen without the browser bar, and can work offline. It needs
three things: a *web app manifest* (name, icon, colours), a *service worker* (for offline), and HTTPS
(localhost is allowed for testing). No app store involved: you publish a new version by deploying the
website.

**The web app manifest.** A small JSON file that describes the app to the phone: its name, short name
(under the icon), which page opens first (`start_url`), and `display: "standalone"` (no browser bar).
In Next.js we write it as a function in `app/manifest.ts`; Next.js serves it at
`/manifest.webmanifest` and adds the `<link rel="manifest">` tag to every page for us.

**Icons, and "maskable" icons.** Chrome wants at least a 192px and a 512px PNG. Android also cuts
icons into its own shape (circle, rounded square...), so we add a *maskable* icon: a full square whose
important part stays in the middle 80% (the "safe zone"), so nothing gets cut off. iPhones read a
separate `apple-touch-icon` (Next.js creates that tag from `app/apple-icon.png`).

**Service worker.** A script (`public/sw.js`) the browser runs in the background, between our pages
and the internet. Every request the app makes goes through its `fetch` listener, where we choose to
answer from the network, from saved copies (the *Cache Storage*), or both. It has a life cycle:
`install` (runs once per new version: we save the app shell), `activate` (the new version takes over:
we delete old caches), then `fetch` (for every request).

**Caching strategies.** There's no single right way to cache, so `chooseStrategy()` in `sw.js` picks
one per request. *Cache-first* (`/_next/static/...` files): use the saved copy, because those file
names contain a hash of their content and never change. *Network-first* (pages, icons): try the
internet and save a fresh copy, and use the saved copy only when offline, so you never see an old page
when you're online. *Skip*: don't touch it at all (POST requests, Supabase, Next.js's page data).

**The app shell.** The "frame" of the app (pages, code, styles, icons) that is the same for every user.
We save it in advance (`APP_SHELL` in `sw.js`), and also scan each saved page's HTML for the
JavaScript/CSS files it needs (`extractAssetUrls()`), because a page without its code would open
offline as plain text. Personal data is never cached by the service worker: it lives in Supabase,
protected by RLS. Stage 2's check-in page just needs `"/checkin"` added to `APP_SHELL`; the
network-first rule for pages already covers it (a test checks this).

**Why the service worker is off in `npm run dev`.** In dev, files change every time you save. A
service worker could keep serving the old saved version and make you think your change didn't work.
So `components/ServiceWorkerRegister.tsx` only registers it in a production build, and in dev it
*removes* any service worker left over from a previous `npm start`. That's also why the app runs on
port 3001: a service worker controls a whole address (like `localhost:3000`), and we don't want it
catching the media log's pages.

**Testing a file in a sandbox (`node:vm`).** The browser downloads `sw.js` exactly as written (Next.js
doesn't touch it), so it's plain JavaScript and can't be imported like our TypeScript files. To test
it anyway, `lib/pwa/load-service-worker.ts` runs the real file inside a separate, empty JavaScript
world (Node's `vm` module) with a fake `self`, then calls its pure functions. We test the exact file
the browser runs, with no network involved.

**Pure functions vs "effects".** `sw.js` is split in two halves: pure decision functions
(`chooseStrategy`, `shouldCache`, `extractAssetUrls`, `cachesToDelete`: same input, same output) and
the event listeners that actually touch the network and cache. Only the first half has tests, and that's
where the decisions (and so the bugs) are. The same idea is behind `lib/home/greeting.ts`.

**Offline-safe profile (`lib/auth/profile-cache.ts`).** In Supabase mode the profile comes from the
internet. Offline, that request fails, and the app would wrongly think "no username" and ask you to
pick one again. So we save the last profile we loaded in localStorage and use it when offline. It is
only given back to the same account, and it's cleared when you log out.

**CSS variables + Tailwind `@theme`.** All colours live in one place, `app/globals.css`, as CSS
variables (`--page`, `--accent`...). A `prefers-color-scheme: dark` block swaps them when the phone is
in dark mode, and `@theme inline` turns them into Tailwind classes like `bg-page` or `text-accent`. To
change the look of the whole app, you change a few lines there.

**Mobile first.** We design for a phone screen first (one narrow column, `max-w-md`) and let it simply
centre on a computer. Buttons and inputs are at least 48px tall (`min-h-12`) for thumbs, inputs use
16px text so iPhones don't zoom in, and `env(safe-area-inset-*)` keeps content clear of the notch when
the app is installed.

**Reused from the media log (see its LEARNING.md, Stage 1, for the full explanations):** the App
Router, client components (`"use client"`), React context (`useAuth()`), the `AuthService` interface
with a Supabase and a demo implementation, Row Level Security, environment variables and
`.env.example`. One change in the SQL: profiles here are readable only by logged-in users (not the
whole internet), because this is a private app.

### Dependencies
No new ones compared to the media log, and no PWA library. The service worker is one file of about 250 lines
(half of them comments) that we wrote ourselves, so you can read every decision. Libraries like Serwist (Workbox) are worth it later
if we need things like background sync. What each dependency does:
- `next`, `react`, `react-dom`: the framework and the UI library.
- `@supabase/supabase-js`: talks to Supabase (login, database).
- `tailwindcss`, `@tailwindcss/postcss`: the styling classes and the build step that makes them.
- `typescript`, `@types/*`: type checking.
- `eslint`, `eslint-config-next`: finds common mistakes (`npm run lint`).
- `vitest`: runs the tests (`npm test`).

### Files in this stage
- `package.json`, `package-lock.json`: scripts and dependencies (same versions as media-log). Dev and
  start use port 3001.
- `next.config.ts`: headers so the browser never keeps an old `sw.js` in its normal cache.
- `tsconfig.json`, `eslint.config.mjs`, `postcss.config.mjs`, `vitest.config.mts`: tool settings.
- `.gitignore`, `.env.example`: what git ignores; the env variable names to fill in.
- `AGENTS.md`: notes Next.js writes for AI coding tools (same as in media-log).
- `app/layout.tsx`: wraps every page; phone viewport, theme colour, iPhone app tags.
- `app/manifest.ts`: the web app manifest.
- `app/globals.css`: the colour palette (light + dark) and base styles.
- `app/page.tsx` + `components/HomeView.tsx`: home. Welcome screen when logged out, "Today" when logged in.
- `app/login`, `app/signup`, `app/onboarding`: log in, sign up, pick a username.
- `app/profile/page.tsx` + `components/ProfileView.tsx`: your profile, install instructions, log out.
- `app/offline/page.tsx`: shown when offline and the page isn't saved.
- `app/not-found.tsx`: unknown addresses.
- `app/icon.svg`, `app/apple-icon.png`, `public/icons/*.png`: icons.
- `components/AuthProvider.tsx`: who is logged in + their profile (with the offline fallback).
- `components/AuthForm.tsx`, `UsernameForm.tsx`, `GoogleButton.tsx`, `DemoBanner.tsx`, `NavBar.tsx`,
  `Avatar.tsx`: copied from media-log and restyled.
- `components/InstallHint.tsx`: "put it on your home screen" steps, hidden once installed.
- `components/ServiceWorkerRegister.tsx`: registers `sw.js` (production only).
- `components/ui.ts`: shared Tailwind class lists (buttons, inputs, cards).
- `lib/auth/*`: the `AuthService` interface, demo and Supabase versions, validation, profile cache (+ tests).
- `lib/supabase/client.ts`: the one shared Supabase client.
- `lib/home/greeting.ts` (+ test): "Good morning/afternoon/evening" and which name to show.
- `lib/pwa/load-service-worker.ts`: runs `public/sw.js` in a sandbox for tests.
- `lib/pwa/service-worker.test.ts`: tests the caching rules.
- `lib/pwa/manifest.test.ts`: checks the manifest, and that each icon exists with the right size.
- `public/sw.js`: the service worker.
- `scripts/make-icons.mjs`: draws the PNG icons with no library (`npm run icons`).
- `supabase/migrations/20261105100000_profiles.sql`: the profiles table with RLS.
- `../../.github/workflows/wellbeing-app.yml`: runs lint, tests and build on GitHub for this app.

### Exercise
Open `public/sw.js` and find `chooseStrategy`. Add a rule so that requests for `/icons/...` use
`"cache-first"` instead of `"network-first"` (icons rarely change). First change the test in
`lib/pwa/service-worker.test.ts` ("refreshes icons and the manifest...") so it expects the new
behaviour for icons, run `npm test` and watch it fail, then change `sw.js` until it passes. Bonus
question: why might cache-first be a bad idea for icons if you redesign the logo later? (Hint: look at
`CACHE_VERSION`.)

## Stage 2: The daily check-in (2026-11-05)

### What we built
The check-in itself, at `/checkin`: mood (plus optional words) → screen time → three gratitudes → a
short journal → your habits, one screen at a time, with big buttons and a bar of buttons at the
bottom where your thumb is. Every step has **Skip**, and every answer is saved the moment you give
it, so closing the app halfway keeps what you did. A `/habits` page lets you add habits (yes/no, a
count, or minutes, with an optional daily goal) and archive them. The home page shows today's
progress. Data goes through one `CheckinStore` interface with two versions, like auth: Supabase
(real database) and demo (localStorage). Both pages open offline, and saving offline works too.

### New concepts

**Which day is "today"? (date keys and time zones).** A check-in belongs to a day, written as a
"date key" like `"2026-11-05"`. The catch: the day depends on where you are. At 10 pm in Toronto it's
already 3 am tomorrow in UTC, the time zone that servers and `new Date().toISOString()` use, so an
evening check-in would land on the wrong day. `lib/checkin/date.ts` asks the browser for the date on
the wall clock in *its* time zone (`Intl.DateTimeFormat` with `timeZone`, then `formatToParts` to get
year, month and day separately). It's a pure function, so the tests can check tricky moments
(midnight, the two daylight-saving changes) at exact instants, on any computer.

**Partial saves ("patches").** Instead of saving the whole check-in at the end, each step sends only
what changed: `{ mood: 4 }`, later `{ journal_text: "..." }`. We call that a *patch*. One rule makes it
work: a missing field (`undefined`) means "don't touch it", and `null` means "clear it". `merge.ts`
has the three pure functions around this: `applyPatch` (the check-in after a patch), `mergePatches`
(two waiting patches become one, the newer value wins) and `diffCheckin` (what changed since the last
save). Watch out for `{ ...a, ...b }`: it copies `undefined` values too, which would wipe answers, so
`definedOnly()` removes them first.

**Upsert, and "unique per user per day".** The database has `unique (user_id, date)` on `checkins`,
so there can only be one row per person per day. Saving uses an *upsert* ("update, or insert if it
doesn't exist yet") with `onConflict: "user_id,date"`. Supabase only updates the columns we send, so
a patch with just the mood never erases the journal. The demo store does the same thing by hand.

**Save as you go (debounce, ordering, saving on exit).** `components/checkin/useCheckinSaver.ts`
saves taps right away, and typing 0.8 s after you stop (a *debounce*: each key press restarts a
timer, so we don't send one request per letter). Saves wait for each other in a chain of promises,
so they always arrive in order. It also saves when the page is hidden (`visibilitychange`, e.g. you
lock your phone), when it closes (`pagehide`) and when you leave for another page (the effect's
cleanup). It keeps two copies of the answers in **refs** (`useRef`): what's on screen and what the
store has. A ref is a box React doesn't watch: changing it doesn't redraw the screen, and async code
always reads the latest value from it, which a normal state variable can't promise.

**A store that wraps a store (offline queue).** In Supabase mode, saving offline would just fail.
`lib/checkin/offline.ts` takes the Supabase store and returns a new store with the same methods (this
pattern is called a *decorator*). When a save can't reach the internet, it keeps the patch in
localStorage, merged with any earlier waiting patch for that day, and the screen says "Saved on this
device, will sync when online". On the next page load, or the browser's `online` event, it sends them.
How do we know it's a network problem and not a "no" from the database? supabase-js doesn't throw:
it returns `status: 0` when the request never got an answer, and `toStoreError()` turns that into an
`OfflineError`. Only those get queued; real refusals are shown to you. `navigator.onLine === false`
skips the network entirely (supabase-js would otherwise retry for about 7 seconds).
Demo mode doesn't need any of this: localStorage is always there.

**Row Level Security protects rows, not columns (journal privacy).** An RLS policy says which *rows*
someone may read. If Stage 4 added "friends can read my check-ins", a friend could read every column
of those rows, `journal_text` included. So we decided now: the `checkins` table stays owner-only
forever, and what friends will need for shared streaks (did you do habit X on day D?) lives in
`habit_entries`, a separate table with no text in it. Splitting data by *who may see it* is simpler
and safer than trying to hide one column. `lib/checkin/migration.test.ts` reads the SQL file and fails
if a check-in policy ever stops being "the row is mine".

**Composite foreign key and partial unique index.** Two database rules that save us code.
`foreign key (habit_id, user_id) references habits (id, user_id)` means an entry must point to a
habit *of the same person*, so you can't log entries on someone else's habit even by tampering with
a request. `create unique index ... on habits (user_id, lower(btrim(name))) where not is_archived` means
"no two *active* habits with the same name": the `where` part makes it a *partial* index, so an
archived "Read" doesn't block a new "Read".

**Archive instead of delete.** Archiving sets `is_archived = true`: the habit disappears from the
check-in, but its history stays (Stage 3's streaks and calendar need it). That's why there is no
delete rule for habits in the SQL. A "no row" in `habit_entries` means "not done", so unticking a
habit (or setting it to 0) deletes its entry for that day.

**Accessible buttons.** Picked buttons use `aria-pressed="true"` (mood, words, habit types), the
habit row uses `role="checkbox"` + `aria-checked`, and the "Saved" note uses `aria-live` so screen
readers announce it. Tailwind can style these directly: `aria-pressed:bg-accent` only applies when
the button is pressed, so the look always matches what screen readers hear.

**Reused from Stage 1:** the interface + two implementations + `index.ts` that picks one (now
`getCheckinStore()`, same rule as `getAuthService()`), the service worker (we only added `/checkin`
and `/habits` to `APP_SHELL`), `useSyncExternalStore` (now for `navigator.onLine` in `useOnline.ts`).

### Dependencies
None added. Dates use the browser's built-in `Intl`, and the offline queue is about 300 lines we
wrote (most of them comments). A library like Workbox's "background sync" can send queued requests
even after the page is closed, but it works on raw HTTP requests, which doesn't fit our "merge the
patches first" idea, and the browser feature it relies on (Background Sync) isn't in Safari.

### Files in this stage
- `supabase/migrations/20261105110000_checkins_habits.sql`: the `habits`, `checkins` and
  `habit_entries` tables, owner-only RLS, and the privacy note for Stage 4.
- `lib/checkin/types.ts`: shapes of the data and the `CheckinStore` interface; `OfflineError`.
- `lib/checkin/date.ts` (+ test): today's date key in the browser's time zone (Toronto by default).
- `lib/checkin/validation.ts` (+ test): cleaning and limits for answers, habits and habit values.
- `lib/checkin/merge.ts` (+ test): partial saves (apply, merge, diff).
- `lib/checkin/steps.ts` (+ test): the step list, moods and mood words, screen time helpers.
- `lib/checkin/mock.ts` (+ test): the demo store in localStorage, with the same rules as the database.
- `lib/checkin/supabase.ts` (+ test): the real store; turns network failures into `OfflineError`.
- `lib/checkin/offline.ts` (+ test): the "will sync when online" wrapper for the Supabase store.
- `lib/checkin/index.ts`: `getCheckinStore()` picks demo or Supabase (+ offline wrapper).
- `lib/checkin/migration.test.ts`: checks the SQL keeps check-ins owner-only and matches the limits.
- `lib/auth/mock.ts`: the in-memory storage used in tests got a `removeItem` (the queue needs it).
- `app/checkin/page.tsx` + `components/checkin/CheckinView.tsx`: loads today, then shows the flow.
- `components/checkin/CheckinFlow.tsx`: step order, progress bars, Skip/Next/Back, the done screen.
- `components/checkin/CheckinSteps.tsx`: the 5 screens (mood, screen time, gratitude, journal, habits).
- `components/checkin/useCheckinSaver.ts`: "save as you go".
- `app/habits/page.tsx` + `components/HabitsView.tsx`: add, archive, restore habits.
- `components/TodayCheckinCard.tsx`: the home page card (Start / Continue, "3 of 5 parts answered").
- `components/HomeView.tsx`: uses that card instead of the "coming soon" one.
- `components/useRequireAccount.ts`: sends you to /login or /onboarding when needed.
- `components/useOnline.ts`: is the device online?
- `components/DemoBanner.tsx`: now mentions check-ins too.
- `public/sw.js` + `lib/pwa/service-worker.test.ts`: `/checkin` and `/habits` saved in advance.
- `README.md`, `LEARNING.md`: this.

### Exercise
Right now the check-in always reopens on step 1, even if you already answered the first three. Make
it reopen on the first step you haven't answered. First write a pure function
`firstUnansweredStep(fields, habitsDone)` in `lib/checkin/steps.ts` that returns a step index (0 to 4,
or 5 if everything is answered). Write its tests in `steps.test.ts` first (nothing answered → 0; mood
and screen time answered → 2; everything → 5), run `npm test` and watch them fail, then write the
function. Finally use it in `CheckinFlow.tsx` as the starting value of `stepIndex`. Bonus question:
should a fully answered check-in open on the "done" screen or on step 1? Why?

## Stage 3: Streaks + calendar (2026-11-05)

### What we built
A `/streaks` page with your **check-in streak**, a **streak per habit** (current and best, missed
days in the last 30) and a **calendar heatmap** of the last 12 weeks: one for your mood and one per
habit, picked with a row of buttons. A **freeze** (❄) saves a streak when you miss a single day. The
home page's Streaks card now shows real numbers. There's also a `/breathe` page with a circle that
grows and shrinks for **4-7-8** and **box breathing**. Both pages open offline. All the counting is
in three pure, tested files: `lib/streaks.ts`, `lib/calendar.ts` and `lib/breathing.ts`.

### The streak rules (decided this stage)
1. A streak is the number of **done** days in a row.
2. **Today not done yet doesn't break anything**: you have until midnight (your phone's time).
3. **Freeze:** if you miss **one** day between two done days, the missed day is "frozen" and the
   streak goes on. The frozen day doesn't add to the count.
4. **One freeze per 7 days:** after a freeze on day F, the next one works from day F + 7. Two missed
   days in a row always end the streak.
5. Freezes are **automatic and never stored**: they are worked out from your history each time.
6. A habit with a daily goal (8 glasses) counts as done only when you reach the goal. For the
   check-in streak, a day counts if you saved anything that day (an answer or a habit).

Example (D = done, . = missed): `D D . D D D . D`. Day 3 is frozen. Day 7 is also a single miss,
but only 4 days after the first freeze, so it ends the streak. Best = 5, current = 1.

### New concepts

**Counting days with date keys, not timestamps.** A streak asks "was yesterday done?", so we need to
step from one day to the next. The trap is adding 24 hours: in Toronto, March 8 2026 lasts only 23
hours and November 1 lasts 25, so "+24 h" can skip a day or land on the same day twice.
Our days are date keys (`"2026-11-05"`) that were already made in your time zone when you checked
in. `addDays` and `daysBetween` (in `lib/checkin/date.ts`) do the maths in UTC, where every day is
exactly 24 h, so daylight saving can never break a streak. The time zone is used once (to make
the key) and never again.

**Walking through history (a loop with a "state").** `computeStreak` goes through every day from
your first done day to yesterday, oldest first, keeping a few variables as it goes: `run` (the
streak so far), `best`, and `lastFreeze` (when the last freeze was used). A done day adds 1. A missed
day either becomes frozen (rules 3 and 4) or sets `run` back to 0. Today is handled last, and
separately, because it isn't over. This "walk and keep a state" pattern is common in engineering
(think of a counter in a circuit).

**A `Set` for fast "is this in the list?".** `new Set(doneDates)` removes duplicates, and
`done.has(day)` answers instantly, even with years of history. With an array, `includes` would read
the whole list each time, for every day.

**Comparing date keys as text.** `"2026-11-05" < "2026-11-06"` works with plain string comparison,
because the year comes first and months and days always have 2 digits. That's why the format has to
be exactly `YYYY-MM-DD` (and why `isDateKey` is strict).

**Deriving instead of storing (freezes).** We could have saved "freeze used on Nov 3" in the
database. Instead, freezes are recomputed from your history every time. Nothing can get out of sync
(e.g. if an offline change for an old day syncs later, the freeze simply moves by itself), and no new table or
migration was needed. Rule of thumb: store the facts (what you did), compute the rest.

**Paging (Supabase's 1000-row limit).** Supabase sends at most 1000 rows per request. One year of 5
habits is already 1825 entries, so a single request would silently cut your history short and your
best streak would be wrong. `fetchAllPages` (in `lib/checkin/supabase.ts`) asks for rows 0 to 999,
then 1000 to 1999, and so on, until a page comes back with fewer rows. The query must be **sorted**
(`order("date")`, then `order("habit_id")`), otherwise the database could send the same row twice.

**Only ask for the columns you need (privacy again).** The mood calendar needs `date` and `mood`,
nothing else. `listCheckinDays` selects exactly those two columns, so a whole season of check-ins is
loaded without your journal or gratitude texts ever leaving the database.

**Heatmap as a table, and a tested "grid builder".** `buildCalendarGrid` is a pure function that
returns rows of 7 days (Monday first), the current week last, with each day's level (how dark its
square is), today, future days and frozen days. `components/streaks/CalendarHeatmap.tsx` only draws
it as an HTML `<table>`, which is the right element for a calendar: screen readers can move by row and
column. Each square also has hidden text ("Nov 5: Good", using Tailwind's `sr-only`) so it isn't
just colour, because some people can't tell the shades apart.

**Tailwind needs whole class names.** The square colours are written out in full
(`"bg-accent/30"`, `"bg-accent/50"`...) in a small lookup table. Building them at runtime
(`` `bg-accent/${n}` ``) wouldn't work: Tailwind only creates CSS for classes it finds whole in the
code. `/30` means "the accent colour at 30% opacity".

**Timing from the clock, not from counting ticks (breathing).** A timer that counts "1 more second"
every second drifts: browsers slow timers down when the phone is busy or the tab is hidden.
`breathingState(pattern, elapsedMs)` instead takes "milliseconds since Start" (from
`performance.now()`, a clock made for measuring that never jumps if the phone changes its time) and
works out the round, the phase and the countdown. The screen just reads it 10 times a second.

**CSS transitions, and `prefers-reduced-motion`.** We don't move the circle frame by frame in
JavaScript. When a phase starts, we set two CSS variables: the size to reach (`--breath-scale`) and how
long to take (`--breath-duration` = the phase length). The browser animates the rest
(`.breath-circle` in `app/globals.css`). Some people get dizzy or sick from motion on screen and turn
on "Reduce motion" in their phone settings. The `@media (prefers-reduced-motion: reduce)` rule then
keeps the circle still at a middle size, and the words ("Breathe in", "Hold") and the countdown guide
you instead. Only the phase name is in an `aria-live` region, so screen readers announce "Hold" but
don't read the countdown every second.

**Reused from Stage 2:** the `CheckinStore` interface with its three versions (demo, Supabase, and
the offline wrapper, which got `overlayCheckinDays` / `overlayEntryRange` so changes still waiting
to sync show up in your streaks), `todayKey()`, the "load in an effect, ignore it if cancelled"
pattern, and the service worker's `APP_SHELL` list (now with `/streaks` and `/breathe`).

**Why no new migration?** The new queries are "my rows between two days", and the Stage 2 tables
already have the right indexes for that: `unique (user_id, date)` on `checkins` and
`habit_entries_user_date`. RLS already limits them to your own rows. Nothing to change in the
database, so there's no new SQL file this stage.

### Dependencies
None added. A date library (date-fns, Luxon) could do `addDays`, but we only needed three small
functions (about 20 lines), and the heatmap is a plain table with Tailwind classes, not a chart library.

### Offline
In demo mode, streaks and calendars work fully offline (localStorage). In Supabase mode, the page
opens offline but says "Streaks and calendars will load when you're back online": the phone only
keeps the changes waiting to sync, not your whole history, and showing a half-empty history would
make your streaks look broken. The breathing page needs no data at all, so it always works offline.

### Files in this stage
- `lib/streaks.ts` (+ test): the streak rules: current/best streak, missed days, freezes, what counts as "done".
- `lib/calendar.ts` (+ test): builds the heatmap grid (weeks × 7 days) and each day's level (mood or habit).
- `lib/breathing.ts` (+ test): the two patterns, and which phase/countdown/circle size at any moment.
- `lib/checkin/date.ts` (+ test): `addDays`, `daysBetween`, `weekdayOf`, DST-proof.
- `lib/checkin/types.ts`: `CheckinDay` (date + mood) and two new store methods,
  `listCheckinDays(from, to)` and `listHabitEntries(from, to)`.
- `lib/checkin/validation.ts` (+ test): `validateDateRange`.
- `lib/checkin/mock.ts` (+ test): the two range methods for demo mode.
- `lib/checkin/supabase.ts` (+ test): the two range methods for Supabase, with `fetchAllPages` (paging).
- `lib/checkin/offline.ts` (+ test): the two range methods for the offline wrapper, and the overlays.
- `lib/checkin/index.ts`: exports the `CheckinDay` type.
- `app/streaks/page.tsx` + `components/streaks/StreaksView.tsx`: the streaks and calendar page.
- `components/streaks/CalendarHeatmap.tsx`: draws the heatmap and its colour key.
- `components/streaks/useStreakData.ts`: loads habits, check-in days and entries, computes the streaks.
- `components/streaks/StreaksCard.tsx` + `components/HomeView.tsx`: the home page's Streaks card.
- `app/breathe/page.tsx` + `components/BreatheView.tsx`: the breathing exercise.
- `app/globals.css`: the breathing circle animation and its reduced-motion version.
- `public/sw.js` + `lib/pwa/service-worker.test.ts`: `/streaks` and `/breathe` saved in advance, plus
  a test that every page in that list really exists (one typo would make the whole install fail).
- `README.md`, `LEARNING.md`: this.

### Exercise
Add a **"Done X of the last 30 days"** line under each habit on `/streaks`. First write a pure
function `doneInLastDays(doneDates, today, days)` in `lib/streaks.ts` that counts how many of the
`days` days ending today (today included) are in `doneDates`. Write its tests first in
`streaks.test.ts`: nothing done → 0; done today and yesterday → 2; a day 31 days ago doesn't count; a
duplicate date counts once; a date after today doesn't count. Run `npm test`, watch them fail, then
write the function (hint: `addDays(today, -(days - 1))` is the first day, and you can compare keys as
text). Then show it in `StreaksView.tsx` using `habitDoneDates(habit, data.entries)`.
Bonus question: should a frozen day count as "done" here? Why or why not?

## Stage 4: Friends + shared streaks (2026-11-05)

### What we built
A `/friends` page: add a friend by username, accept or decline requests, remove a friend. Then
**shared streaks**: pick a friend and one of your habits, they accept by picking one of *their*
habits, and the streak only grows on days you **both** did it. When your friend did it today and you
haven't, a gentle nudge says "Sam checked in for Stretch. Your turn!" on `/friends` and on the home
page's new Friends card (in the app only, no notifications). Data goes through a new `FriendsStore`
interface with two versions, like auth and check-ins. In demo mode, **Sam** is a pretend friend so you
can try it all in one browser.

### The shared streak rules (decided this stage)
1. A shared streak counts the days in a row you **both** completed the habit. Each of you uses your
   own local day (your phone's time zone).
2. A day only one of you did is a **missed day for the pair**.
3. **Freezes** work exactly like personal ones, on the pair's days: one missed day between two
   both-done days is frozen, one freeze per 7 days, two missed days in a row end it. The pair shares
   that freeze, and it's separate from your personal streak's freeze.
4. "Done" means the same as before: a habit with a goal counts when its owner reaches *their* goal.
5. **Nothing is stored**: the count, best and freezes are worked out from both people's days each
   time (see "Deriving the counts" below).

### New concepts

**Reusing a tested function instead of writing a new one (sets and intersection).** The hard part of
streaks (missed days, freezes, today, daylight saving) is already solved and tested in
`computeStreak`. A shared streak is just "a streak of the days you both did it". So
`lib/friends/shared-streaks.ts` only computes the *intersection* of your days and your friend's (the
days in both lists, using a `Set` like Stage 3) and passes it to `computeStreak`. That's a few lines
instead of a second copy of the rules that could drift apart from the first.

**Deriving the counts instead of storing them.** PLAN.md listed `current_count`, `best_count` and
`last_both_date` columns. We left them out. They would be a *cache*: a saved copy of something we can
compute. A copy can go stale: an old day synced late from offline, an unticked habit, a freeze that
moves. Worse, a count would need *both* people to update the same row, so either could write any
number. Computing it from the facts (who did what on which day) is always right. Same rule as Stage
3's freezes: store the facts, compute the rest.

**A friendship is a pair with a direction.** `friendships` has `user_a` (who asked), `user_b` (who
was asked) and `status` (pending/accepted). Declining or unfriending *deletes* the row, so you can
ask again later. To allow only one row per pair whatever the direction, the unique index is on
`(least(user_a, user_b), greatest(user_a, user_b))`: both orders give the same two values. In the
app, each row is turned into a "view" from *your* side (`toFriendshipView`): who the friend is and
whether the request is incoming or outgoing.

**Security definer functions (the friend's only window into your habits).** RLS works on whole rows,
and a `habit_entries` row contains the value (e.g. "25 minutes"), which a friend doesn't need. So
there is no friends rule on any of your tables. Instead, `shared_streak_days(streak, from, to)` is a
database function marked `security definer`: it runs with the rights of its owner (like a program
running as administrator), so it can read past RLS. It's safe because the function itself decides
what comes out: it only answers the two people in an active shared streak who are still friends, only
looks at those two habits, works out "done" inside (so neither the value nor the goal leaves the
database) and returns only `(user_id, day)`. `set search_path = ''` is the standard safety rule for
such functions: it uses only tables written in full (`public.habits`), so nobody can slip in a
look-alike table.

**Column-level permissions.** Accepting a request is an UPDATE. A normal policy would allow changing
*any* column of the row, including who it's between. `grant update (status) on friendships` allows
only the `status` column to be changed (`status, habit_b` on `shared_streaks`). Supabase gives new
tables broad permissions by default, so the migration first does `revoke all ... from anon,
authenticated`, then grants back only what the app uses.

**Letting the database check ownership (composite foreign keys, again).** A shared streak stores
`habit_a` and `habit_b`. `foreign key (habit_a, user_a) references habits (id, user_id)` means habit_a
must be a habit *of user_a* (same trick as `habit_entries` in Stage 2), so nobody can attach someone
else's habit. And `friendship_id ... on delete cascade` means unfriending removes the shared streaks
too, in the database, in one step. Inside the insert policy, a subquery checks the friendship is
accepted and between exactly these two people (`shared_streaks.user_a` is written in full there,
because a bare `user_a` inside the subquery would mean the friendship's column).

**Consent: an invite, not a link.** You can't see your friend's habits (they're owner-only), and
sharing your days is a choice. So a shared streak starts as *pending* with only your habit, and your
friend accepts by choosing which of *their* habits counts. The habit's name is copied into the row
(`habit_name`) so they know what you're inviting them to.

**A demo friend (a "fixture").** In testing, a *fixture* is data prepared in advance so you can try
something. Demo mode lives in one browser, so `lib/friends/demo-friend.ts` makes Sam, a real demo
account that accepts everything and gets a made-up history (the last 14 days, minus 3 and 8 days
ago) when you share a habit, today included, so you see the nudge at once. It's clearly labeled,
only exists in demo mode (`getDemoFriendTools()` returns null with Supabase), and you can log in as
Sam to see the other side. Two real demo accounts in the same browser also work.

**Waiting for several requests at once (`Promise.all`).** The friends page needs the days of every
active shared streak. `await` in a loop would ask one after the other. `Promise.all(list.map(...))`
starts them all at once and waits until all are back, in the same order as the list.

**In-app nudges vs push notifications.** Push notifications need a server that sends messages,
permission prompts and extra setup on iPhones. A nudge computed when you open the app (`nudge =
friend did it today && I haven't`) is a pure function, easy to test, and gentle on purpose: no
buzzing phone, just a note when you come back.

**Reused from earlier stages:** the interface + two implementations + `index.ts` (now
`getFriendsStore()`), `computeStreak` and `isHabitDone` (Stage 3), `fetchAllPages` for long lists
(Stage 3), `todayKey()` (Stage 2), `validateUsername` (Stage 1, usernames are how you find friends),
the "load in an effect, ignore if cancelled" pattern and the service worker's `APP_SHELL` (now with
`/friends`).

### Dependencies
None added. Everything is Supabase features we already use (tables, RLS, a SQL function called with
`supabase.rpc()`) and plain TypeScript.

### Offline
The `/friends` page shell is saved in advance, so it opens offline. In demo mode everything works
offline (localStorage). In Supabase mode, friends and shared streaks need the internet: the page says
"You're offline. Friends and shared streaks need the internet." with a Try again button, and the home
card stays quiet. Your check-in still works offline as before, and its changes count for shared
streaks once they sync.

### Files in this stage
- `supabase/migrations/20261105120000_friends_shared_streaks.sql`: `friendships`, `shared_streaks`,
  their RLS and column permissions, and the security-definer `shared_streak_days` function.
- `lib/friends/types.ts`: shapes of the data and the `FriendsStore` interface.
- `lib/friends/shared-streaks.ts` (+ test): the shared streak rules (intersection + `computeStreak`),
  the nudge, the hints, and the summary for the screens.
- `lib/friends/views.ts` (+ test): rows seen from your side, the "can I send this request?" check,
  cleaning a typed username. Shared by both stores.
- `lib/friends/mock.ts` (+ test): the demo store, with the same rules as the database.
- `lib/friends/demo-friend.ts`: demo friend Sam (account, made-up history, "checks in today").
- `lib/friends/supabase.ts` (+ test): the real store; friendly error messages.
- `lib/friends/index.ts`: `getFriendsStore()` and `getDemoFriendTools()` (demo mode only).
- `lib/friends/migration.test.ts`: checks the SQL never opens check-ins or habit entries to friends,
  and that the function returns only (who, which day).
- `app/friends/page.tsx` + `components/friends/FriendsView.tsx`: the friends page.
- `components/friends/SharedStreaksSection.tsx`: shared streaks, invites, "Start a shared streak".
- `components/friends/useFriendsData.ts`: loads everything and computes the shared streaks.
- `components/friends/useAction.ts`: runs a button's action, shows its error, reloads.
- `components/friends/FriendsCard.tsx` + `components/HomeView.tsx`: the home page's Friends card and nudge.
- `components/DemoBanner.tsx`: mentions friends.
- `public/sw.js` + `lib/pwa/service-worker.test.ts`: `/friends` saved in advance.
- `README.md`, `LEARNING.md`: this.

### Exercise
Show **"Best together: N days"** for each friend on the home Friends card, the best shared streak you
have with that friend across all your shared habits. First write a pure function
`bestWithEachFriend(summaries)` in `lib/friends/shared-streaks.ts` that returns a `Map` from the
friend's id to the highest `result.streak.best` among that friend's summaries. Write the tests first
in `shared-streaks.test.ts`: no summaries → empty map; two habits with the same friend (best 3 and 7)
→ 7; two friends → one entry each. Run `npm test`, watch them fail, write the function (a `for` loop
and `Math.max`), then use it in `FriendsCard.tsx`. Bonus question: we chose not to store
`best_count`. If a habit entry from 10 days ago is deleted, what happens to "best together"? Why is
that the right behaviour?

## Stage 5: Insights + ship (2026-11-05)

### What we built
- **Weekly insights** (`/insights`): your average mood this week vs last week, 8 weeks of averages,
  and for each habit the average mood on days you did it vs days you didn't, with the number of days
  behind every number. Linked from the home page's Streaks card, which also shows this week's average.
- **Export my data** (Profile > Your data): download everything as JSON or CSV, journal included.
- **Ship prep:** README with screenshots, deploy steps for Vercel, a plain-language privacy note
  (`PRIVACY.md` and the `/privacy` page). Not deployed yet (no Vercel account here).

### The plan (written before coding)
1. `lib/insights.ts` (+ tests): weekly mood averages, the week-vs-week trend, habit vs mood averages
   with a minimum-days rule. Pure functions, date keys only.
2. `lib/export.ts` (+ tests): build the export object, turn it into JSON and CSV (quoting rules, BOM).
3. Add `listCheckins(from, to)` to `CheckinStore` (demo, Supabase, offline wrapper): the only method
   that returns whole check-ins, used only by the export.
4. Pages: `/insights`, `/privacy`, and a "Your data" card on `/profile`. Both new pages in the service
   worker's `APP_SHELL`.
5. Lint, tests, build. Production server in demo mode, screenshots with Playwright, then docs.

### The insight rules (decided this stage)
- Only days with a mood count. No mood = we know nothing about that day, so it's left out.
- Weeks run Monday to Sunday on local date keys, like the calendar.
- Week vs last week needs at least **3** mood days in each. A change under **0.3** = "about the same".
- Habits: the last **4** weeks, **without today**, from the day the habit was added. At least **4**
  days on each side (done / not done) before any number is shown.
- Every result says "correlation, not cause".

### New concepts
**Averages and why sample size matters.** An average is the sum divided by how many there are. With
2 days, one great day moves it a lot; with 20 days, much less. That's why the app shows the number of
days next to every average and refuses to say anything below a minimum. A rule you can explain ("at
least 4 days each side") is more honest than a fancy score nobody can check.

**Correlation is not causation.** Two things that happen together (walking, good mood) don't prove one
causes the other. Maybe you walk because you already feel good, or sunny weekends cause both. The only
way to really know is an experiment (walk on purpose on random days and compare). The app can only show
"these went together", and says so.

**Excluding biased data (today).** Most people pick a mood in the morning and tick habits later. If
today counted, it would almost always look like a "not done" day with a mood, pulling the "not done"
average toward today's mood. Leaving out the day that isn't over removes that bias. Same idea for days
before a habit existed: they weren't "not done", the habit just wasn't there.

**JSON vs CSV.** JSON keeps the shape of the data (lists inside objects), so a program can read it
back exactly: good for backups. CSV is a flat table (rows and columns), which every spreadsheet opens:
good for people. We make both from the same object, so they can't disagree.

**CSV quoting (RFC 4180).** A cell that contains a comma, a quote or a line break is wrapped in double
quotes, and quotes inside it are doubled (`"I said ""hi"""`). Without this, a journal with a comma
would split into two columns. We also start the file with a "BOM" character so Excel knows it's UTF-8.

**Downloading a file without a server (Blob + object URL).** A `Blob` is a chunk of data in the
browser's memory. `URL.createObjectURL(blob)` gives it a temporary `blob:` address, and clicking a
link with a `download` attribute saves it as a file. Nothing is uploaded. We free the address after
with `URL.revokeObjectURL`.

**Least data for each screen.** Insights and streaks use `listCheckinDays` (date + mood only). Only
the export uses the new `listCheckins`, which brings the journal along. Fewer places that load private
text = fewer places it could leak.

**Deploying (Vercel) and HTTPS.** Vercel builds the app from GitHub on every push and serves it over
HTTPS. Browsers only allow service workers and "install this app" on HTTPS pages (plus `localhost`),
so the PWA can only be installed on a phone once it's deployed. Supabase must also know the deployed
address (Site URL and Redirect URLs), or confirmation emails point back to localhost.

**Reused from earlier stages:** `startOfWeek` and `shortDate` (Stage 3 calendar), `isHabitDone`
(Stage 3, so "done" means the same everywhere), `addDays` and `dateKeyInTimeZone` (Stage 2),
`useStreakData` (the insights page needs exactly the same data), `fetchAllPages` (Stage 3), the offline
wrapper's "send waiting changes first" pattern (Stage 2) and `APP_SHELL` (Stage 1).

### Dependencies
None added. Blobs and downloads are built into browsers. The screenshots used the Playwright already
installed on the machine, from a throwaway script outside the app (it isn't in `package.json`).

### Offline
`/insights` and `/privacy` are saved in advance. In demo mode both work offline, and so does the export.
In Supabase mode, insights and the export need the internet (your history is on the server): insights
say "You're offline. Insights will load when you're back online", the export says it needs the internet.

### Files in this stage
- `lib/insights.ts` (+ `insights.test.ts`): weekly averages, trend, habit vs mood, the sentences.
- `lib/export.ts` (+ `export.test.ts`): `buildExport`, `exportToJson`, `exportToCsv`, `csvField`, file names.
- `lib/checkin/types.ts`, `mock.ts`, `supabase.ts`, `offline.ts` (+ tests in `mock.test.ts`,
  `offline.test.ts`): the new `listCheckins` method in the store contract and its 3 versions.
- `app/insights/page.tsx` + `components/insights/InsightsView.tsx`: the insights page.
- `components/ExportCard.tsx` + `components/ProfileView.tsx`: "Your data" with the two downloads (and
  the old "Friends: soon" text replaced with a link to `/friends`).
- `app/privacy/page.tsx` + `PRIVACY.md`: the privacy note (same text, keep them in sync).
- `components/streaks/StreaksCard.tsx`: this week's average mood and the "Weekly insights" link.
- `components/HomeView.tsx`: a privacy link on the welcome screen.
- `public/sw.js` + `lib/pwa/service-worker.test.ts`: `/insights` and `/privacy` saved in advance.
- `docs/screenshots/*.png` (new): 4 phone-sized screenshots, 120 to 195 KB each.
- `README.md`, `LEARNING.md`: this.

### Exercise
Add a **"Best day of the week"** line to the insights page: the weekday with the highest average mood
over the last 8 weeks ("Your best day lately: Saturday, 4.1 over 6 days"). First write a pure function
`moodByWeekday(days, today)` in `lib/insights.ts` that returns 7 entries `{ weekday, average, days }`
(use `weekdayOf` from `lib/checkin/date.ts` and `average`). Write the tests first in
`insights.test.ts`: no days → every average null; two Mondays with 4 and 2 → Monday 3.0 over 2 days;
days older than 8 weeks are ignored. Then only show the line if the best weekday has at least 3 days.
Bonus question: if you check in on Saturdays more often than Tuesdays, is "Saturday is your best day"
still a fair sentence? What would make it fairer?


## Navy-ink theme (2026-12-01)

All the apps now share one palette: white + navy ink in light mode, black + navy ink in dark mode. The source of truth is `design/theme.css` at the root of the repo (see `design/README.md` for why each app keeps its own copy).

### New concepts

**CSS variables (custom properties).** A name like `--accent` that holds a colour. Every rule that says `var(--accent)` uses it, so changing one line changes the colour everywhere.

**prefers-color-scheme.** A media query that asks "is this phone or computer set to dark mode?". Inside `@media (prefers-color-scheme: dark)` we give the same variables darker values, so the whole app flips without touching any other rule.

**Contrast ratio.** How much a text colour stands out from its background, from 1 (invisible) to 21 (black on white). 4.5 or more is the WCAG rule for readable text. Navy ink on black is about 1.6, which is why dark mode uses light navy buttons instead.

### Files changed

- `app/globals.css`: same variable names as before, new navy-ink values for light and dark.
- `app/layout.tsx` and `app/manifest.ts`: the phone status-bar colour is white / near-black to match.
- `scripts/make-icons.mjs` + `public/icons/*`, `app/apple-icon.png`: the home-screen icon is navy with a white circle (regenerated with `npm run icons`).

### Try it yourself

Run `npm run icons` after changing `BACKGROUND` in `scripts/make-icons.mjs` to `[43, 68, 112]` (a lighter navy). Look at the new PNG, then change it back.


## Polish pass: less text, calmer look (2026-12-06)

The owner felt the apps had too much writing. Research (Apple's writing guidelines, Nielsen Norman Group on mobile reading, Apple's Journal app) agreed: on a phone, text is about twice as hard to follow, so every word has to earn its place. Long explanations were cut to a few words or moved behind a tap, and cards got a softer "journal" look.

### New concept

**CSS outside a layer beats Tailwind.** Tailwind puts its classes in a CSS *layer*. A plain rule written outside any layer wins over layered rules, so one rule like `.bg-card.border { border-color: transparent; }` restyles every card in the app without editing each file. (In plain-CSS apps the same idea is simpler: a rule further down the file wins over an equal one above it.)

### Files changed

- The stylesheet: soft cards (no outline, rounder corners, light shadow in light mode).
- Several components: shorter text, and some forms tucked into `<details>` so they stay closed until needed.

### Try it yourself

Find one more sentence in the app longer than 12 words and rewrite it in 6 or fewer. Read it out loud: if it still makes sense, keep it.


## Delete my account (2026-12-11)

Until now, deleting an account meant asking whoever runs the app. Store rules and privacy laws expect a button, so the
profile page now has one, under "Your data".

### New concepts

**`security definer` and `rpc()`.** Normal users can never touch the login table (`auth.users`), which is good.
`delete_my_account()` is a database function marked `security definer`: it runs with its owner's rights, so it can delete
a login. It's safe because the only id it uses is `auth.uid()`, the person calling it. The app calls it with
`supabase.rpc("delete_my_account")`.

**Cascades do the cleanup.** Profiles, habits, check-ins and habit entries point at the account with
`on delete cascade`, and friendships and shared streaks cascade from those. One delete removes everything.

**Typing a word to confirm.** The button only unlocks once you type your username. A plain "Are you sure?" gets clicked
without reading; typing can't happen by accident.

### Files changed

- `supabase/migrations/20261211000000_delete_my_account.sql`: the function.
- `lib/auth/types.ts`, `supabase.ts`, `mock.ts` (+ test): `deleteAccount()`.
- `components/DeleteAccountCard.tsx`, `components/ProfileView.tsx`: the card on the profile page.
- `app/privacy/page.tsx`, `PRIVACY.md`: the privacy page now points to the button.

### Try it yourself
The card also throws away check-ins that were saved offline and never sent. Find the line that does it, and explain in
one sentence why keeping them would be pointless.


## Its own look: "window seat" (2026-12-11)

Every app used to wear the same navy theme. A mood journal should feel personal, so Wellbeing now has its own idea: a
quiet corner by a window, with a plant on the sill. Linen and moss green by day, a dark garden at night, and a strip of
sky on the home screen that changes with the time of day.

### New concepts

**Colour tokens.** Every colour lives once, as a CSS variable in `app/globals.css`. Components use names like
`text-danger` instead of `text-red-600 dark:text-red-400`, so one edit changes the whole app and dark mode comes for
free. Every text colour was checked for contrast (at least 4.5 to 1, the WCAG "AA" level).

**A variable font with a "casual" axis.** Recursive can go from neat to handwriting-like with one setting
(`font-variation-settings: "CASL" 1`). Headings use the casual end, so they read a little like your own diary.
`next/font` downloads the font when the app is built and serves it from your own site, so it works offline too (the
service worker already keeps everything under `/_next/static/`).

**The sky window.** `lib/home/sky.ts` turns the time into a part of the day (dawn, day, dusk, evening, night), two
colours for a gradient, and a spot for the sun on an arc: `Math.sin` gives 0 at sunrise, 1 at midday and 0 at sunset,
which is exactly the shape of the sun's path. At night a crescent moon (a circle with a shadow on one edge) takes its
place. `sky.test.ts` checks it. The window frame is just a 4px bar down the middle and a thicker bottom border.

**Icons follow the colours.** `npm run icons` redraws the PNG icons from the colours in `scripts/make-icons.mjs`; the
tab icon (`app/icon.svg`), `app/manifest.ts` and the `themeColor` in `layout.tsx` were updated to match.

### Files changed

- `app/globals.css`: the new palette, `danger` and `warn` tokens, the heading font rule, the sky window styles.
- `app/layout.tsx`: loads Recursive, new theme colours. `app/manifest.ts`, `app/icon.svg`, `scripts/make-icons.mjs`
  and the PNG icons.
- `lib/home/sky.ts` and its test, `components/SkyWindow.tsx`, `components/HomeView.tsx`.
- Error messages in 8 components now use `text-danger` / `text-warn`.

### Practice exercise
In `lib/home/sky.ts`, change `SUNRISE` to 7 and `SUNSET` to 17 (a December day in Montreal). Run
`npx vitest run lib/home` and see which test needs to change, and why.


## Look pass: loading shapes, error pages, friendly empty cards (2026-12-11)

### New concepts

**Skeletons.** `components/Skeleton.tsx` draws soft card shapes while a page loads (`SkeletonPage`) and two short lines
inside a card (`SkeletonLines`), instead of a "Loading..." sentence. They pulse gently, and stop pulsing if the phone
asks for less motion (`motion-reduce:animate-none`).

**`loading.tsx`, `error.tsx`, `global-error.tsx`.** Next.js shows `loading.tsx` the moment you tap a link. `error.tsx`
replaces a page that crashed, with **Try again** (the function is called `retry()` in this version of Next.js).
`global-error.tsx` is the last net if even the top bar crashes, so it brings its own `<html>` and writes its colours
inline. `not-found.tsx` now says what happened in plain words.

**Empty notes.** `components/EmptyNote.tsx`: a small drawing (a sprout for habits, two cups for friends), one line on
what will appear, and the link to start. Used in Streaks, Insights, Friends and the check-in.

**Press effect.** The shared button styles in `components/ui.ts` got `motion-safe:active:scale-[0.98]`: buttons sink a
little while pressed. `motion-safe:` means "only if the phone hasn't asked for less motion".

### Files changed

- New: `components/Skeleton.tsx`, `components/EmptyNote.tsx`, `app/loading.tsx`, `app/error.tsx`, `app/global-error.tsx`.
- `app/not-found.tsx`, `components/ui.ts`, and 11 components that showed "Loading..." or "No habits yet."

### Practice exercise
The habits page shows nothing special when you have no habits at all. Add an `EmptyNote` with the sprout there, saying
what a habit is for.

## Three things to start (2026-12-11)

**Why:** a new account lands on "Today" with a check-in card and empty streaks. Three steps show the way in: a first check-in, one habit, three days of check-ins.

**How it works**
- `lib/home/first-steps.ts`: plain functions decide which steps are done and when the card hides. 3 tests in `first-steps.test.ts`.
- `components/FirstSteps.tsx` draws it. Hide is saved in localStorage with your user id in the key.
- **Lifting state up:** before, `StreaksCard` loaded its own data. Now the home page loads it once (in a small `TodayCards` component) and passes it to both `FirstSteps` and `StreaksCard`. Two cards that need the same data should share one load, not ask twice.
- Why a separate `TodayCards` component? React's rule: hooks must run in the same order on every render, so you can't call one after an early `return`. A child component gets its own hooks.

**Exercise:** `StreaksCard` now takes a `loaded` prop. Open `components/streaks/StreaksView.tsx`: it still calls `useStreakData` itself. Why is that fine there? (Hint: how many cards on that page need the data?)

## Year in pixels (2026-12-11)

**What you see:** Insights has a new button, "Your year in pixels". It opens a grid with one column per month and one row per day, and every square is coloured by that day's mood, like a cross-stitch sampler you fill in one stitch a day. Tap a mood in the key ("Great 41") and only those days stay lit.

### New concepts

**A fixed grid for months of different lengths.** Every month gets 31 rows. Days that don't exist (February 30, April 31) get `date: null` and are drawn invisible, so the columns still line up. To know how long a month is, `new Date(Date.UTC(year, month + 1, 0))` asks for "day 0 of next month", which JavaScript turns into the last day of this month. That also gets leap years right for free (tested with 2028).

**Dimming instead of hiding.** The mood filter lowers the other squares to 15% opacity instead of removing them, so the shape of the year stays and your eye finds the lit ones.

**A table for a grid.** A screen reader can't "see" colours, so the grid is a real `<table>`: it can read "Mar, 14: Good" by moving across rows and columns. The month letters (J F M...) have the rest of the name hidden for screen readers only (`sr-only`).

**Offline too.** `/insights/year` was added to the service worker's app shell list, so the page opens without internet once the app has been installed.

### Files changed
New: `lib/year-pixels.ts` (+ 6 tests), `app/insights/year/page.tsx`, `components/insights/YearPixelsView.tsx`. Changed: `CalendarHeatmap.tsx` (shares its mood colours), `InsightsView.tsx` (the button), `globals.css` (the sampler stitches), `public/sw.js`.

### Exercise
Under the grid, add one line: your best month, the one with the highest average mood (only months with at least 5 mood days). Write it as a pure function in `year-pixels.ts` with a test first.

## Gentle patterns (2026-12-11)

**What you see:** Insights has a new "Patterns" card under "Habits and mood". It shows seven small columns, one per weekday, and a sentence like "Your mood tends to be highest on Fridays and lowest on Mondays." Under it: "After a low day, the next day was better 4 of 5 times." The card stays hidden until there are enough check-ins, so a new account sees nothing.

### New concepts

**Grouping into buckets.** `weekdayPattern` makes seven empty lists (one per weekday) and drops each day's mood into the right one, then averages each list. Bucketing then averaging is the same trick behind most charts you'll ever draw.

**Moving the week to Monday first.** `weekdayOf` gives 0 for Sunday, like JavaScript's `getDay()`. `(weekday + 6) % 7` shifts it so Monday is 0 and Sunday is 6. The `%` (remainder) wraps 7 back to 0.

**Not saying what the data can't back.** A weekday needs 3 mood days before it gets an average, at least 3 weekdays must have one before we name a best and worst, and a gap under 0.3 is "about the same". For bounce-back, a low day with no mood the next day is skipped: we don't know how that day went.

### Files changed
New: `lib/patterns.ts` (+ 7 tests in `lib/patterns.test.ts`). Changed: `components/insights/InsightsView.tsx` (the Patterns card).

### Exercise
Change `LOW_MOOD` to 1 and run the tests. Which test breaks, and why? Then put it back.


## Daily reminder as a calendar file (2026-12-11)

The profile page has a "Daily reminder" card: pick a time, download a file, open it, and your calendar reminds you every day.

### New concepts

**Why not a notification?** A web page can only show a notification while it's running, or through a push server that wakes the phone. We have no push server (and don't want one holding people's schedules). Every calendar app already knows how to buzz at a set time, so we hand it the job.

**The .ics format.** Plain text, one line per property: `DTSTART:20261211T213000` (no "Z" = the phone's own time zone), `RRULE:FREQ=DAILY` (repeat every day), and a `VALARM` block inside the event (the actual buzz). Lines end with `\r\n`, as the standard says.

**A fixed UID.** The event always has the same `UID`, so importing a new file with a new time replaces the old reminder in most calendars instead of adding a second one.

### Files changed

- `lib/reminder/ics.ts` + `ics.test.ts`: time check and the file text.
- `components/ReminderCard.tsx`: the card. `components/ExportCard.tsx`: `downloadText` is now shared.
- `components/ProfileView.tsx`: shows the card above "Your data".

### Try it yourself

Change the reminder so it only repeats on weekdays. Hint: `RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR`. Update the test first.

## UI pass (Dec 2026)

**What you see:** on "How do you feel?", each mood tile has its own calm colour, from rain grey (Awful) to sun (Great). The picked one gets a darker outline and a small check mark. The check-in shows "Step 2 of 5" above the dots, and the main button at the bottom no longer jumps to the right after the first step. Pressing Tab draws a moss ring around whatever has the keyboard.

### New concepts

**Never colour alone.** About 1 man in 12 sees some colours poorly, and a phone in the sun washes them out. So "picked" is shown three ways: the outline, the check mark, and `aria-pressed` for screen readers. The colour is a bonus.

**CSS variables per tile.** `.mood-1` to `.mood-5` only set two variables, `--tint` and `--deep`. One `.mood-tile` rule then uses `var(--tint)` and `var(--deep)`. Dark mode only changes the ten colours in `:root`; the tile rule stays the same.

**Contrast checks.** Every new colour was checked with a small Node script (the WCAG formula): main text is over 10:1 on every tint, and each deep colour is over 4.4:1 on its tint and on the card, in light and dark mode.

**A button that doesn't move.** The Back slot is always there, just empty on step 1. Your thumb learns where "Next" is, and it stays there on every step.

**`:focus-visible` and motion tokens.** The focus ring only shows for the keyboard. `--dur-fast`, `--dur` and `--ease` set the speed of every animation, and they only run inside `prefers-reduced-motion: no-preference`.

### Files changed
- `app/globals.css`: motion tokens, mood colours (light and dark), mood tiles, check mark, focus ring.
- `components/checkin/CheckinSteps.tsx`: mood tiles use the colours and show a check when picked.
- `components/checkin/CheckinFlow.tsx`: "Step N of 5" and the fixed Back slot.
- `components/ui.ts`: press scale 0.97, fades only with motion allowed.

### Exercise
Add a sixth colour pair `--mood-0` and `--mood-0-deep` (light and dark) in `globals.css`, then check its contrast against `--ink` and `--card`. Would it pass 4.5:1?

### Landmarks (accessibility check, Dec 2026)
An automated checker (axe) flagged content sitting outside any "landmark". Landmarks are the big regions a screen reader can jump between: header, nav, main, aside, footer, or a section with a label. Everything on the page should live inside one, so nothing gets skipped. Exercise: open the page with your browser's accessibility tree (DevTools, Accessibility panel) and list the landmarks you see.

### Skip link (Dec 2026)
The first thing in the page is now a "Skip to content" link that stays hidden (`sr-only`) until you press Tab. Then it appears in the corner, and pressing Enter jumps past the banner and the nav straight to `<main id="main">`. Without it, a keyboard user tabs through every nav link on every page. Exercise: press Tab once on any page and follow the link.

Follow-up: on touch screens every field is at least 16px (`@media (pointer: coarse)` in globals.css), so an iPhone never zooms the page when you tap a small field. Same rule as media-log.

## Bug hunt (Dec 2026)

A careful pass over the logic in `lib/` (streaks, freezes, calendar, year pixels, insights, patterns), looking for edge cases. Each suspected bug got a test that failed first, then the smallest fix. The new tests are in "bug hunt (Dec 2026)" blocks.

**1. A real 0.3 change said "about the same" (`lib/insights.ts`, `lib/patterns.ts`).** The rule: a change of 0.3 or more is "higher" or "lower". But 3.8 − 3.5 inside a computer is 0.2999999999999998, because 3.8 can't be stored exactly in binary. So a week at 3.8 after a week at 3.5 said "About the same as last week (3.8 vs 3.5)", which contradicts the rule written on the page. Same for habits (done vs not done) and the weekday pattern. Fix: one small function, `aboutTheSame(difference)`, rounds to 6 decimals before comparing with 0.3. All three places use it now, so they can't disagree.

Checked and fine (tests added so it stays that way): Feb 29 in a leap year, a freeze on New Year's Eve and on the day the clocks change, a freeze NOT ready after 6 days, days in the future, a friend who's already "tomorrow", duplicates, empty histories, a habit created late at night, weeks across a new year.

New tests: 381 before, 401 after.

### Exercise
In the browser console, type `3.8 - 3.5`, then `Number((3.8 - 3.5).toFixed(6))`. Then find two moods averages you could really get (like 4.2 and 3.9) and check if their difference is "exactly" 0.3 for the computer.

## Bug hunt 2: the screens (Dec 2026)

The first bug hunt checked the maths in `lib/`. This one checked the screens in `components/`: double taps, offline, a removed friend, a browser that blocks storage. When a bug lived in a screen, its decision was moved into a small pure function so a test could catch it (`lib/screens.test.ts` and `lib/checkin/save-tracker.test.ts`; each failed before its fix).

**1. A browser that blocks storage crashed the app (`lib/auth/mock.ts`).** With cookies/site data blocked, just reading `window.localStorage` throws an error (in Firefox with storage off, it's `null`). The login, the check-ins and the friends all read it on the first page, so nothing worked, not even in Supabase mode. Fix: `browserStorage()` uses one shared memory stand-in instead (shared, so the three parts still see each other's data). The app works; in demo mode nothing survives a reload. Same fix in "Delete my account", which said it failed AFTER the account was deleted.

**2. Home could show your check-in from before your last answer (`lib/checkin/save-tracker.ts`).** Pick a mood and tap Home right away: the check-in saves as it closes, and at the same moment Home asks for today's check-in. With Supabase those are two requests racing, and if the read wins, Home is out of date. Fix: the check-in's saves are tracked, and Home, the check-in page, streaks and friends wait for them (3 seconds at most, so a stuck connection can't block them) before loading.

**3. "Invite" could go to a friend you removed (`lib/friends/views.ts`, `SharedStreaksSection.tsx`).** Pick Sam in "Start a shared streak", then remove Sam: the menu now shows your first friend, but Sam's id stayed in the page's memory, so Invite went to Sam (the demo then refused it: "You can only share a streak with a friend."). The habit menu already handled this; the friend menu didn't. Fix: `chosenOrFirst` uses your choice only if it's still in the list, otherwise the first one, which is what the menu shows.

**4. Accepting an invite twice made two habits (`SharedStreaksSection.tsx`).** "New yes/no habit" first creates the habit, then accepts. If the accept failed (no network), tapping Accept again created ANOTHER habit with the same name. Fix: the page remembers the habit it already made and reuses it. No test: it's page behaviour.

Checked and fine: the check-in's save-as-you-go (saves run one after the other, each sends only what changed, so a double tap or `visibilitychange` + `pagehide` together never save twice; offline changes wait in the queue), the habits form (the button is disabled while saving), the export (same), friends' buttons (disabled while busy), the breathing timer (its interval is cleared), the service worker and the offline page, the reminder (a calendar file: it never asks for notification permission). No text you or a friend typed is ever put in the page as HTML.

New tests: 401 before, 413 after.

### Exercise
Open `lib/checkin/save-tracker.ts`. Why does `trackSave` remove a save from the set when it FAILS too, not only when it works? Write what would happen to the Home screen if it didn't.

## Map of the code (Dec 2026)

Read the files in this order. The function in brackets is the one to read first.

1. `lib/checkin/types.ts`: the shapes of a check-in, a habit and a habit entry, and the `CheckinStore` list of everything the app can save or load.
2. `lib/checkin/date.ts`: "date keys" like "2026-11-05" in your own time zone, used everywhere (`todayKey`).
3. `lib/checkin/index.ts`: picks the demo store, the Supabase store, and wraps it for offline (`getCheckinStore`).
4. `lib/checkin/mock.ts`: the demo store, plain objects in localStorage, the easiest store to read.
5. `lib/checkin/merge.ts`: what changed since the last save, so only the difference is sent (`diffCheckin`).
6. `components/checkin/useCheckinSaver.ts`: save-as-you-go for the check-in screens (`saveNow`).
7. `components/checkin/CheckinFlow.tsx` with `lib/checkin/steps.ts`: the five steps, one at a time (`CheckinFlow`).
8. `lib/streaks.ts`: streaks and freezes, worked out from your history (`computeStreak`).
9. `lib/calendar.ts` with `components/streaks/StreaksView.tsx`: the calendar heatmaps (`buildCalendarGrid`).
10. `lib/insights.ts` and `lib/patterns.ts`: the weekly mood trend and habit-vs-mood averages (`habitMoodInsight`).
11. `lib/year-pixels.ts` with `components/insights/YearPixelsView.tsx`: the year in pixels (`yearPixels`).
12. `lib/friends/shared-streaks.ts` with `components/friends/useFriendsData.ts`: shared streaks with a friend (`computeSharedStreak`).
13. `lib/checkin/offline.ts`: keeps changes on the phone while offline and sends them later (`createOfflineAwareStore`).
14. `public/sw.js`: the service worker that lets the app open with no connection (`chooseStrategy`).
15. `components/AuthProvider.tsx` with `lib/auth/index.ts`: who is signed in, and their profile (`getAuthService`).
16. `lib/export.ts` and `lib/breathing.ts`: the data export and the breathing exercise (`buildExport`, `breathingState`).
17. `supabase/migrations/`: the tables and the security rules (RLS), oldest file first.

## Speed pass (Dec 2026)

Goal: send less JavaScript before a page can start. "First Load JS" is what the browser downloads (gzipped) before a page works. Next.js 16 no longer prints it after `npm run build`, so it was measured from the build files (`.next/`), before and after, in demo mode (no Supabase keys).

| Route | Before | After |
|---|---|---|
| every page (shared part) | ~201 KB | ~138 KB |
| `/` | 217 KB | 152 KB |
| `/friends` | 214 KB | 150 KB |
| `/insights` | 213 KB | 149 KB |
| `/checkin` | 211 KB | 148 KB |

**New concepts**

- **Dynamic import, `import("...")`.** A normal `import` at the top puts code in the page's first download. `await import("./file")` puts it in its own chunk, fetched only when that line runs. The Supabase library (about 50 KB) now loads this way, and only in Supabase mode.
- **A stand-in object (Proxy).** `lib/lazy.ts` makes an object that looks exactly like the auth service or a store. Calling a method waits for the real one to download, then calls it. One trap: a Proxy answers *any* name, so "does it have `addDemoFriend`?" would say yes. `getDemoFriendTools()` now checks the mode first.
- **Offline and lazy chunks.** The service worker saves the JavaScript named in each page's HTML. A lazy chunk isn't in the HTML, only inside another JS file. So `public/sw.js` now also reads the JS files it saves and saves the chunks they name (up to 3 levels), so the app still opens offline in Supabase mode.

**Files**

- `lib/lazy.ts` (+ `lazy.test.ts`): `once()` and `lazyService()`.
- `lib/auth/index.ts`, `lib/checkin/index.ts` (the inner Supabase store; the offline wrapper is unchanged), `lib/friends/index.ts`: Supabase code loads with `import()`.
- `public/sw.js` (+ a test in `lib/pwa/service-worker.test.ts`): precaches lazy chunks too.

**Looked at and left alone:** the Recursive font (one variable file), no `<img>` tags, the export code on `/profile` (moving it to a click made `/` and `/insights` 0.5 to 1 KB bigger because shared code got split differently, so it was undone).

**Exercise:** with `npm run build && npm start`, open DevTools > Network, tick "Disable cache" and load `/`. In demo mode (no keys) no Supabase chunk is downloaded at all; with keys in `.env.local`, a big `.js` file arrives just after the page. Then read `lazyService()` in `lib/lazy.ts` and explain in your own words why `then` must return `undefined`. (Hint: try `await getAuthService()` in your head.)

## Bug hunt 3: data and time (Dec 2026)

Third pass, with three new questions: does an export read back exactly, what happens after a year (or five) of check-ins, and what happens when time passes with the app open? The tests are in `lib/data-time.test.ts`.

**1. Home kept yesterday's day when the app stayed open overnight (`components/useTodayKey.ts`, `HomeView.tsx`).** Home loaded today's check-in and the streaks once, when it opened. A phone often keeps the app in memory, so the next morning Home still said "All done for today" and "Done today", about yesterday (the test "evidence: what Home loaded on Dec 18..." shows the streak data saying "done-today" for a day that's over). Fix: `useTodayKey()` checks the date once a minute and when the app comes back to the screen. When the day changes, Home's cards get a new `key`, which makes React start them fresh, so they load the new day. A check-in you started before midnight still stays on the day you started it (on purpose: your late-night journal belongs to that evening).

Checked and fine (tests added so it stays that way):
- **Export round trip.** A year of check-ins (moods, tags, a screen time of 0, gratitude with commas and quotes, a journal with line breaks, accents and emoji, two habits) was exported to CSV and read back with a separate CSV reader: every cell matched. The JSON file parses back to exactly the same data.
- **A habit archived in the middle of a streak** keeps its column ("Read (archived)") and all its days in the export, and its days still count for the check-in streak.
- **Old saved data.** A demo save from before mood tags and gratitude existed (and with no habits list at all) still loads, gets the missing parts filled in, and exports.
- **A year of use.** A full year at the MAXIMUM length of everything (2,000-character journal, 3 x 200-character gratitudes, 10 habits a day) is about 1.4 million characters: the 5 MB demo storage has room for about 3 such years. Five years of daily check-ins and 10 habits: year pixels, streaks, insights and patterns together take about 80 ms.
- **An empty account**: no NaN or Infinity anywhere in the weekly summary or the year pixels.

New tests: 418 before, 427 after.

**Needs your choice:** a journal or gratitude line that starts with `-`, `=`, `+` or `@` (like "- went running") is a formula for Excel, which then shows `#NAME?` in that cell. The file itself is correct (Google Sheets and a text editor show it fine). The usual fix is to put an apostrophe in front of such cells, but that changes your text for every other program, so it's your call.

### Review of the speed pass (Dec 2026)

**Login stuck on "loading" offline (`components/AuthProvider.tsx`, `lib/auth/index.ts`, `lib/lazy.ts`).** Since the speed pass, the first "who is signed in?" downloads a code file. If that download failed (offline, wifi blip), the promise was rejected with no `.catch`, so the page stayed on "loading" forever, and the sign-in listener was never attached, so later sign-in events were lost. Fix: the provider ends loading as "signed out" on failure, and `lazyListen` (tested in `lib/lazy.test.ts`) attaches the listener later, on the "online" event or the next successful download.

**A save offline showed an error instead of waiting (`lib/checkin/offline.ts`).** A code file that failed to download threw a plain error (a `ChunkLoadError`, or a `TypeError` "Failed to fetch"), not an `OfflineError`, so the change wasn't queued (and a waiting change could even be dropped). `isOfflineFailure` now treats those as offline, and the store remembers the last signed-in user in case asking fails. Other errors (a refused save, a real bug) still show, or the queue would retry them forever. Tests at the end of `lib/checkin/offline.test.ts`.

### Exercise
Open `components/HomeView.tsx` and find `key={day}`. In your own words, what does React do when a component's `key` changes? Then try it: give a component a `key={Math.random()}` in a test page, type something in one of its inputs, and click a button that re-renders the parent. What happened to what you typed, and why is that exactly what Home wants at midnight?

## Database tests (Dec 2026)

**What RLS is.** Row Level Security is a rule list that Postgres checks on every single row, for every request. The browser talks to Supabase with a public key, so anyone could send their own requests; RLS is what makes the database answer "you only get your own rows" no matter what the request says. Each rule (a "policy") says who may read, add, change or delete which rows, for example `auth.uid() = user_id`.

**How to run the tests.** From the repo root: `tools/supabase-test/run.sh apps/wellbeing-app`. It starts a throwaway Postgres, loads a tiny fake of Supabase's login system, runs every file in `supabase/migrations/`, then every file in `supabase/tests/`. Each check prints `ok - ...`; the first failing check stops the run. The test files (`supabase/tests/1_profiles.sql` to `5_delete_my_account.sql`) pretend to be different people with `select test_login('<their id>')` and then try things they should and should not be able to do.

**What they cover:** profiles, habits, check-ins and habit entries (owner-only, nobody can write in someone else's name or move a row into someone else's account), friend requests and shared streaks (only the right person can accept, only friends, only your own habits), `shared_streak_days` (friends get only who and which day, never journal, mood or values), logged-out visitors (nothing), and `delete_my_account` (removes exactly the caller's data).

**Needs your choice:**
- Any logged-in user can read every profile's bio and avatar, not only friends (RLS opens whole rows). If the bio should be private, it needs its own owner-only table, like the journal.
- `habit_entries` has the key (habit_id, date), shared by everyone. Someone who knows one of your habit ids (only a shared-streak friend, now or past, ever sees one) can tell from an error message whether that habit has an entry on a given day. The fix is a key of (user_id, habit_id, date), but the app's save (`onConflict: "habit_id,date"` in `lib/checkin/supabase.ts`) must change at the same moment, so it's your call when.

### Exercise
In `supabase/tests/2_checkins_habits.sql`, add a check that Eli cannot archive Dee's habit (`update habits set is_archived = true where id = 'd1000000-...'`). Before running it, predict: will it raise an error, or quietly change 0 rows? Why?

## Bug hunt 4: fuzzing (Dec 2026)

Fourth pass, with a new tool: **fuzzing**. Instead of writing each test input by hand, a small program makes thousands of strange ones (random JSON in storage, emoji, right-to-left text, lone surrogates, `NaN`, `1e308`, lists where objects should be) and checks simple rules on every answer: never crash with a `TypeError`, a count is always a whole number, an export always reads back exactly. The random numbers come from a **seeded** generator (mulberry32), so every run throws the same inputs and a failure can be replayed.

**1. One broken item in the offline queue broke every page that reads check-ins (`lib/checkin/offline.ts`).** The "will sync when you're back online" queue lives in localStorage and is read again on EVERY call (Home, the calendars, the streaks). It was read with `parsed.entries ?? {}`, which only replaces a MISSING part. A waiting habit change saved as `null` (after a hand edit, for example) went through, and `p.date` on `null` threw "Cannot read properties of null" on Home and every calendar, again and again, until the browser's data was cleared. Fix: `readOfflineState` keeps only well-shaped items (a real day, a habit with an id, a value that is a number or null) and drops the rest; good items still wait and get sent. Tests at the end of `lib/checkin/offline.test.ts`, including a fuzz test that fills the queue with 300 kinds of random JSON.

Checked and fine (a fuzz test stays for the export): 1,000 random rows of text (commas, quotes, line breaks, emoji, `=1+1`) written by the CSV export and read back by the separate reader in `lib/data-time.test.ts` came back exactly; usernames, display names, reminder times and date keys on 5,000 random strings each; the text limits agree with the boxes (the journal counter, `maxLength` and the check all count the same way, so 1,500 emoji, which are 3,000 "characters" to JavaScript, are refused at the box, never after typing); no slow regex on 10 KB inputs.

Noticed, left alone: the DEMO stores (`lib/checkin/mock.ts`, `lib/friends/mock.ts`, `lib/auth/mock.ts`) still trust their saved JSON's shape. Only a hand edit of the demo data can break them, and the demo is for trying the app, so it wasn't worth the extra code. `validateCheckinPatch` throws a `TypeError` for wrong TYPES (a number as the journal), but TypeScript stops that before it can happen.

Tests: 434 before, 439 after.

### Exercise
In the console, type `const saved = { entries: { a: null } }; (saved.entries ?? {}).a` and then `Object.values(saved.entries ?? {}).map((e) => e.date)`. Which line throws, and why didn't `??` help? Then read `readOfflineState` and find the exact line that would drop `{ a: null }`.

## Accessibility pass 2 (Dec 2026)

The automatic checker (axe) already passed. This pass is what a careful person testing with only a keyboard, or with a screen reader (VoiceOver on the iPhone, NVDA on Windows), would still trip on.

**The focus never falls off the page.** When the button you pressed disappears, the browser drops the focus back to the very top, and a screen reader user loses their place. `focusSoon()` in `components/useAnnounce.tsx` now moves it somewhere sensible (it waits two frames, so the "busy" state that disables buttons is gone first):
- Check-in (`CheckinFlow.tsx`): Next / Back / Skip / the step dots put the focus on the new step's title, so you hear "Screen time", not nothing. Finish goes to "Checked in" (the bottom bar disappears there).
- Habits (`HabitsView.tsx`): Archive and Restore go to the same button on the next habit (`neighbourAfterRemoval` in `lib/a11y.ts`, tested), or to the "Name" box / "Active" title when the list is empty.
- Friends: accepting, declining, removing, cancelling and stopping a shared streak go to the section's title (a heading with `tabIndex={-1}`: it can take the focus, but Tab skips it). The demo "Add Sam" button is now one button whose words change, so it keeps the focus.
- "Hide" on the first steps card goes to the page title. "Check your inbox" takes the focus when it replaces the sign-up form.

**Said once, not every time.** `useAnnounce()` draws one empty `role="status"` box from the start and only changes its text (a box that appears together with its text is often skipped). `freshMessage()` (tested) makes the same sentence twice in a row still be read twice. Now read out: habit added / archived / restored, every friends action ("You and Sam are now friends"), what the year-in-pixels key does ("Showing only Great days: 12 days", the dimming was only visual), the export and reminder messages. The check-in's "Saving... / Saved" used to be read after every tap and every pause in typing; `spokenSaveStatus()` in `lib/checkin/steps.ts` (tested) now only speaks when the news changes: the first "Saved", offline, an error.

**Errors belong to their box.** The box an error is about gets `aria-invalid` and `aria-describedby` pointing to the message, and the focus goes there: email or password (`credentialsErrorField`, tested), the habit's name, goal or icon (`habitErrorField`, tested), the friend's username, the username form, the reminder time. The delete-account box is described by its warning.

**Meaning not by colour alone.** A habit whose goal is reached only had a green border; it now also says "✓ goal met". The year-pixels fade now respects "reduce motion". Rows of "Accept", "Remove", "Stop sharing" now say who or what ("Accept Sam").

Left for you to choose: the five step dots at the top of the check-in show "answered" only by a lighter colour (screen readers hear it). A small tick or a different shape would make it visible without colour; I didn't want to change the look without you.

Files: `lib/a11y.ts` + test, `components/useAnnounce.tsx` (new), `components/friends/useAction.ts` (run() takes what to say and where the focus goes), and CheckinFlow, CheckinSteps, HabitsView, FriendsView, SharedStreaksSection, YearPixelsView, AuthForm, UsernameForm, DeleteAccountCard, ExportCard, ReminderCard, FirstSteps, HomeView.

Tests: 439 before, 460 after.

### Review fixes

- **The last friend request is still announced.** Its section disappears once answered, taking its live region with it. The page now keeps one region and passes `announce` down (`useAction(reload, announce)`).
- **The demo Sam button keeps the focus** while busy: `aria-disabled` + "ignore presses" instead of `disabled`, which drops the focus to the page.
- **An error is read once.** Where the focus moves to the box, the message lost `role="alert"` (habit name only when the error IS about a box, the username box is no longer "invalid" once you edit it, the reminder's error is its own line).

### Exercise
With VoiceOver or NVDA on, do a whole check-in with the keyboard only (Tab, Space, Enter). After each "Next", what is the first thing you hear? Then, in `CheckinFlow.tsx`, comment out the `focusSoon(...)` line in `goTo` and do it again. Write one sentence about the difference.

## Home agrees with the check-in, and habits you can change (Dec 2026)

**1. A check-in with skipped parts is a real check-in.** The end of the check-in said "Skipped parts are fine", but Home kept a big "Continue check-in" button until all 5 parts were answered. With no habits that could never happen, while the streak card said "Done today". Now, once something is saved, Home says "Checked in. 1 of 5 parts answered. Skipped parts are fine." with a quieter "Add or change answers" button. The words are in `checkinCardWords()` (`lib/checkin/steps.ts`), a pure function, so a test can check them without drawing the page.

**2. "Edit" on a habit.** You can fix the name and change the daily goal; the history and the archive stay as they are. The type can't change: 25 minutes of reading isn't 25 glasses of water. `updateHabit` is in the demo store, the Supabase store and the offline wrapper (like archiving, it needs the internet), and reuses `validateNewHabit`, so an edited habit follows the same rules as a new one.

**While a habit is saving.** Escape and "Cancel" do nothing (the change is already on its way). You can open another habit's form meanwhile: `setEditing((now) => (now === habit.id ? null : now))` closes a form only if it's still the one that was saved. With a plain `setEditing(null)`, the late answer closed the other form and lost what you typed. A name you already use now sends the focus to the Name box; restoring an archived habit can give the same sentence, but then no box is to blame, so it's only read out.

**Careful with goals.** We save only ONE goal per habit, today's. `isHabitDone()` in `lib/streaks.ts` compares every past day with it, so going from 6 glasses to 8 makes last week's 6-glass days "not done", in shared streaks too. Going down does the opposite. The form says so under the box. Keeping each day's own goal would need a new column in the database.

**3. "2,5" was saved as 25.** In a `type="number"` box, Chrome in English drops the comma before our code sees it. The amount and goal boxes are now `type="text"` with `inputMode="numeric"` (same keypad on a phone). `wholeNumberFromText()` accepts only digits. In the check-in, "2,5" stays on screen with "Whole numbers only. 2 is saved for now." (the 2 was saved when you typed it, before the comma). Just cutting at the comma wasn't enough: the box would redraw "2", and the "5" typed next would make 25 again.

**Files.** `lib/checkin/steps.ts`, `validation.ts`, `types.ts`, `mock.ts`, `supabase.ts`, `offline.ts` (each with tests except `supabase.ts` and `types.ts`), `components/TodayCheckinCard.tsx`, `components/EditHabitForm.tsx` (new), `components/HabitsView.tsx`, `components/checkin/CheckinSteps.tsx`.

### Exercise
Let people change the icon too. Add `icon` to `HabitEdit`, save it in both stores (an empty box should become `null`, look at how `createHabit` does it), and add the box to `EditHabitForm.tsx`. Write the store test first. Which part of `habitErrorField` already helps you?

## Design pass (Dec 2026)

A review of the real screens (phone and laptop, light and dark) found five things worth fixing. No new feature, nothing changes in what is saved.

**1. A new account saw screens full of zeros.** "This week" showed eight "no mood" bars and "0 days with a mood"; "Streaks" showed "0 days" and 12 weeks of blank squares. Both now show one note that says what will appear, and a "Start today's check-in" button (`components/insights/InsightsView.tsx`, `components/streaks/StreaksView.tsx`).

**The concept: "empty" is its own state, and you must be sure of it.** A page that loads data has four states: loading, error, empty, and filled. The mistake to avoid is showing "nothing here yet" when you just don't know yet. Here the note sits inside `Insights` and `Streaks`, which only run once the data has loaded without an error, so the grey loading shapes and the "Try again" card are untouched. And "empty" means really empty: `hasNoHistory()` in `lib/streaks.ts` is true only with no check-in AND no habit logged, so someone who ticked a habit without checking in still sees its streak (tested).

**2. The three links on Home.** "Weekly insights", "Streaks and calendar" and "Breathing exercise" are the only way to reach those screens, but they sat in one wrapped line. Each is now a full-width row, 44px tall, with an arrow (`components/streaks/StreaksCard.tsx`). In the same card, a habit with no emoji now lines up with the others (the emoji slot always has the same width).

**3. A flame for a streak of 0.** The flame now only shows while a streak is alive, on Home, on Streaks and in shared streaks.

**4. Home after checking in looked like Home before.** The card's title becomes "Checked in today" with the same seedling as the end of the check-in. The sentence under it no longer starts with "Checked in." (`checkinCardWords` in `lib/checkin/steps.ts`, test updated).

**5. "Take my vitamins bef…".** In the habit list, a long name now wraps onto two lines instead of being cut (`components/HabitsView.tsx`).

**Files.** `components/insights/InsightsView.tsx`, `components/streaks/StreaksView.tsx`, `StreaksCard.tsx`, `components/friends/SharedStreaksSection.tsx`, `components/TodayCheckinCard.tsx`, `components/HabitsView.tsx`, `lib/streaks.ts`, `lib/checkin/steps.ts` (both with tests). Tests: 469 before, 472 after.

### Exercise
In `lib/streaks.test.ts`, the third `hasNoHistory` test protects one kind of person. Change `&&` to `||` in `hasNoHistory`, run `npm test`, and read which test fails. Describe in one sentence what that person would have seen on the Streaks page.

## Phone test (Jan 2)

A reviewer used the whole app on a phone-sized screen, and these were the bugs.

**1. A check-in left open overnight changed yesterday.** The page worked out the date once, when it opened. Leave it open on Friday night, tap "Awful" on Saturday morning, and Friday's mood was replaced while Saturday stayed empty. Now the page checks every minute, and when you come back to it, whether it's time to move on (`isCheckinOutdated` in `lib/checkin/date.ts`, used by `CheckinView.tsx`). Streaks, Insights and Friends reload on a new day too.

**The concept: a value you read once goes stale.** "Today" looks like a constant, but it changes while the app is open. For anything that changes by itself (the date, the connection, who is logged in), ask: who tells my page when it changes? The switch happens at 4 am, not at midnight, because someone finishing at 00:10 is still talking about their evening.

**2. "2 of 3 habits done" with 2 glasses out of 8.** The end of the check-in counted any amount as done, while Streaks wanted the goal. Both now use `isHabitDone()`. One rule, one function: two copies of a rule always end up disagreeing.

**3. "Your turn!" for an archived habit.** The button led to a check-in that no longer showed it. Archived habits don't nudge any more, and the shared streak says how to restore it.

**4. Smaller ones.** A very long name breaks onto a second line instead of making the page scroll sideways (`overflow-wrap` in `globals.css`); the goal sits under the habit's name in the check-in; the calendar no longer skips a month's name; small links are 44px tall; deleting a demo account really removes its check-ins, habits and friends from the browser.

**Files.** `lib/checkin/date.ts`, `lib/friends/shared-streaks.ts`, `lib/calendar.ts`, `lib/auth/mock.ts` (each with tests), `components/checkin/` (`CheckinView`, `CheckinFlow`, `CheckinSteps`), `components/streaks/useStreakData.ts`, `components/friends/` (`useFriendsData`, `SharedStreaksSection`), and small style changes. Tests: 472 before, 477 after.

### Exercise
In `lib/checkin/date.ts`, change `NEW_DAY_HOUR` to 0 and run `npm test`. Which test fails? Say in one sentence what someone finishing their check-in at 00:10 would have noticed.
