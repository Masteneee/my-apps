# LEARNING.md: Workout App (Rep Book)

My study notes. One section per task from PLAN.md, newest at the bottom.
Quiz answers are folded under "Answers": try first, then open them.

---

## Decisions

Choices made when a task left something open (the simplest option each time).
Anything marked **(guess)** is a cheap call I made without asking: change it freely.

- **App name: "Rep Book" (guess).** It's only in `index.html`, `logic.js` (`appName`) and this file.
- **Exercise list: 32 exercises (1.1)**, each with an id, name, muscle and equipment. The search looks at all three together, ignores capitals and accents, and needs every typed word to match. It shows at most 8 results so the list stays short on a phone.
- **"An exercise holds sets" (1.2):** every set is its own object `{ reps: 10 }`, even though the editor sets the same reps for all of them. That keeps the door open for "12, 10, 8" later without changing the data shape. New exercises start at 3 × 10 with 90 s rest **(guess)**.
- **Limits (1.2):** name up to 40 characters, 1 to 10 sets, 1 to 100 reps, 0 to 600 s rest, up to 20 exercises. A wrong box gets a red border and one sentence saying which exercise and what's allowed.
- **Delete (1.3):** the confirm sits inside the card, "Keep it" comes first and gets the focus. Deleting a routine does not delete workouts logged with it.
- **Fork (1.4):** the copy appears right under the original, named "Name (copy)", and shows "Forked from Name". The name stored in `forkedFrom` is the name at the moment of copying, so renaming the original later doesn't change it.
- **Phone layout (1.5):** the tabs sit at the bottom of the screen (where a thumb reaches), every button is at least 48 px tall, and Save / Cancel stick above the tab bar while you edit.
- **Starting a workout (2.1)** from the Log tab dropdown or the Start button on a routine card. Only one workout at a time; it's saved after every change, so a locked phone or closed tab loses nothing. A workout needs at least one ticked set to be saved. "Discard" asks first.
- **Weights are pre-filled with last time's weights (2.1/2.2) (guess):** most of logging becomes ticking boxes. If last time had fewer sets, the extra sets reuse its last weight. An empty weight box means bodyweight (0).
- **"Last time" (2.2)** = the newest workout where at least one set of that exercise was ticked. Sets are matched by number (set 2 next to last time's set 2). Two workouts on the same day: the one finished later counts.
- **Rest timer (2.3):** starts when a set is ticked (not when un-ticked), uses that exercise's rest time, has "+15 s" and "Skip", buzzes once on Android when it ends, then hides after 8 s. Rest 0 = no timer.
- **Progress chart (2.4):** the heaviest ticked set per day for one exercise. Bodyweight sets aren't charted. The last 5 points are also listed with exact numbers, and that list is all you see offline. Same Chart.js file and fingerprint as budget-app.
- **"kg moved" in history (2.4)** = weight × reps added up over the ticked sets. It's shown as a fact, never as a score.
- **Units:** you can switch kg / lb any time in Settings; everything is stored in kg, so switching never changes your data. Commas work as decimals ("62,5").
- **Import adds, never replaces (2.5):** matched by id, what's already here wins, nothing is deleted. Only Rep Book backups (`"app": "rep-book"`, version 1) are accepted; broken items inside are left out and counted. Units from a backup are ignored (your current setting stays) **(guess)**.
- **Starter splits (3.1):** full body (A/B, 3 days), upper/lower (4 days), push/pull/legs (3 or 6 days) and a home routine (one session, 3 days a week). Copying a split adds one routine per day (2, 2, 3 and 1 routines), each "Forked from Starter: ...". Mostly 3 sets of 8 to 12, longer rest (2 to 2.5 min) on big barbell lifts. These are written from general principles **(review them: you know your gym and body better)**.
- **The plank is logged in seconds (3.1):** "reps" = seconds held. Simplest way to fit a timed exercise without a new kind of set.
- **"Why this split" cards (3.2)** show who it's for, the week, how long a session takes and how to progress, all visible without tapping. A test checks each card stays at 100 words or fewer.
- **Progression hint (3.3):** shown when the last 2 sessions of an exercise had every set ticked with at least the target reps. Step: +2.5 kg, or +5 lb for people using pounds. Bodyweight exercises get "try one or two more reps" instead. Wording is a suggestion ("if it felt good, you could try"), and a "Use 62.5 kg" button fills the sets not ticked yet. No hint = nothing shown, never a "you failed".
- **Learn tab (3.4):** 6 cards written as plain HTML (they never change, so no JavaScript). Sleep hours are the general guidance for teens and adults; no calorie numbers, no diet rules, and a line saying sharp pain means stop and ask a professional.
- **Backend (4.0): Supabase, in the same Supabase project as media-log** (chosen 2026-12-01). Workout tables will be named `workout_...`. Details in "Task 4.0" at the bottom. 4.1 starts once that Supabase project exists.
- **Colours: the shared navy-ink palette** from `design/theme.css` (white + navy in light mode, black + navy in dark mode). Copied into the top of `style.css` with the same names.

---

## Task 0.1: Project skeleton (2026-12-01)

### What we built
The empty frame of the app. Opening `index.html` shows "Rep Book" and three tabs: Routines, Log and Learn. Tapping a tab shows its panel and hides the other two. Every file has one job, so later tasks know where new code goes: structure in HTML, looks in CSS, clicks in `app.js`, math in `logic.js`, saving in `storage.js`, starter routines in `data/splits.js`. `node tests.js` runs one trivial test, and GitHub runs it on every push that touches this folder (`.github/workflows/workout-app.yml`).

### New concepts
- **Separation of concerns.** Each file does one kind of work. When something breaks, you know which file to open, and when you change one part (like moving from localStorage to a database) the rest doesn't need to change.
- **CSS custom properties (variables).** `--ink: #1f2f4a;` defines a colour once, and `color: var(--ink)` uses it. The `@media (prefers-color-scheme: dark)` block gives the same names darker values, so dark mode is just one block of overrides.
- **ARIA tabs.** `role="tab"`, `aria-selected` and `aria-controls` tell screen readers "this is a tab, it's open, and it controls that panel". The `hidden` attribute removes a panel from view and from screen readers.
- **`module.exports` in a browser file.** Browsers don't know `module`, Node does. `if (typeof module !== 'undefined')` exports the functions only when Node loads the file (for tests), so the same file works in both places.

### Most important lines
```js
button.setAttribute('aria-selected', String(isThisOne));
document.getElementById(button.getAttribute('aria-controls')).hidden = !isThisOne;
```
For every tab button: it's selected only if it's the one you tapped, and its panel is hidden unless it's the one you tapped. One loop handles open and close.

```js
if (failed > 0) process.exit(1);
```
A program that ends with code 1 tells GitHub "something failed", which shows a red X on the commit.

### Try it yourself
Add a fourth tab called "Me" with an empty panel. You only need to touch `index.html`: the loop in `app.js` picks up the new button by itself. Then remove it.

### Quiz
1. Why does `logic.js` check `typeof module !== 'undefined'` before exporting?
2. If you wanted every button in the app to be a bit rounder, where would you change it?

<details><summary>Answers</summary>

1. Because the same file runs in the browser (where `module` doesn't exist and would crash) and in Node for tests (where it does).
2. In `style.css`, by changing `--radius` in `:root`. Everything that uses `var(--radius)` updates.
</details>

---

## Phase 1: Routine builder (tasks 1.1 to 1.5, 2026-12-01)

### Task 1.1: Exercise list
**What we built.** `data/exercises.js` holds 32 common exercises. In the routine editor, typing in "Add an exercise" shows matching exercises; tapping one adds it.

**New concept: normalizing text before comparing.** People type "Squat", "squat" or "SQUAT". `simplify()` turns all of them into the same thing (lowercase, no accents, no spaces at the ends) before comparing, so the search doesn't care how you typed.

```js
const words = simplify(query).split(/\s+/).filter(Boolean);
return words.every((word) => haystack.includes(word));
```
Split the search into words, then keep an exercise only if **every** word appears somewhere in its name, muscle or equipment. `filter(Boolean)` throws away empty strings from extra spaces.

### Task 1.2: Create a routine
**What we built.** "New routine" opens an editor: a name, a list of exercises with Sets, Reps and Rest boxes, and Save / Cancel. Saving goes through `storage.js`.

**New concept: nested data.** A routine is an object that holds a list of exercises, and each exercise holds a list of sets:
```js
{ id: 'r1', name: 'Push day', forkedFrom: null, exercises: [
  { exerciseId: 'bench-press', name: 'Bench press', restSec: 120,
    sets: [ { reps: 8 }, { reps: 8 }, { reps: 8 } ] }
] }
```
To read the reps of the first set of the first exercise: `routine.exercises[0].sets[0].reps`. Each dot or bracket goes one level deeper. It mirrors real life: a notebook page (routine) has lines (exercises), and each line has boxes (sets).

**New concept: editing a copy (a "draft").** The editor works on `deepCopy(routine)`, not the saved routine. Cancel just throws the draft away; Save replaces the saved one with `upsertById`. Nothing half-edited ever gets saved.

**New concept: event delegation.** Instead of one click listener per button, there's one on the whole list. `event.target.closest('button[data-action]')` finds which button was tapped, and `data-id` on the card says which routine. Buttons that get redrawn keep working without re-adding listeners.

### Task 1.3: Edit, reorder, delete
**What we built.** Edit opens the same editor on a copy. ↑ / ↓ move an exercise, Remove takes it out, Delete on a routine asks first.

```js
const target = index + direction;   // direction is -1 (up) or +1 (down)
copy[index] = copy[target];
copy[target] = item;
```
Moving = swapping with the neighbour. `moveItem` refuses to swap past either end, so ↑ on the first row does nothing (and the button is disabled anyway).

### Task 1.4: Fork
**What we built.** "Make a copy" adds "Push day (copy)" under the original, with "⑂ Forked from Push day".

**New concept: shallow vs deep copy.** `{ ...routine }` copies only the top level: the copy's `exercises` is the *same* list as the original's, so changing one changes both. `JSON.parse(JSON.stringify(routine))` turns the routine into text and back, which builds brand-new objects all the way down. The test "changing the original after forking does not change the copy" proves it.

### Task 1.5: Phone-friendly layout
**What we built.** One column, tabs at the bottom, 48 px tall buttons, number keypad for numbers, Save stuck on screen while editing.

**New concept: `position: fixed` vs `sticky`.** `fixed` pins the tab bar to the screen no matter what. `sticky` (Save / Cancel) scrolls normally until it would leave the screen, then sticks. `env(safe-area-inset-bottom)` adds room for the iPhone home bar.

**New concept: `[hidden] { display: none !important; }`.** The `hidden` attribute is weaker than any CSS `display` rule, so a hidden `.button-row` (which says `display: flex`) still showed. This one line makes `hidden` always win. We found it from a screenshot: the Delete confirm and the normal buttons were both showing.

### Files changed
- `data/exercises.js` (new): the 32 exercises.
- `logic.js`: search, routine checks, `moveItem`, `removeAt`, `upsertById`, `deepCopy`, `forkRoutine`, `routineSummary`, `formatSeconds`.
- `storage.js`: `loadRoutines` / `saveRoutines` with a safe `loadList` helper.
- `app.js`: routine list, editor, search results, delete confirm, fork.
- `index.html`, `style.css`: the routines panel and the phone layout.
- `tests.js`: 15 new tests.

### Try it yourself
Add "Front squat" (Legs, Barbell) to `data/exercises.js`, reload, and search "front". Then run `node tests.js`: does the "about 30 exercises" test still pass? Why?

### Quiz
1. Why does the editor work on `deepCopy(routine)` instead of the routine itself?
2. In `{ ...routine }`, what goes wrong if you then do `copy.exercises.push(x)`?

<details><summary>Answers</summary>

1. So Cancel can throw the changes away. If the editor changed the saved routine directly, every half-typed edit would already be "saved" in memory.
2. `copy.exercises` and `routine.exercises` are the same list, so the original gets the new exercise too. That's exactly the bug the fork test guards against.
</details>

---

## Phase 2: Log workouts (tasks 2.1 to 2.5, 2026-12-01)

### Task 2.1: Start a workout
**What we built.** Pick a routine and tap Start. Each exercise becomes a card with one row per set: a weight box, a reps box and a big ✓. Finish saves the workout with today's date; Discard throws it away after asking.

**New concept: a workout is a dated copy of a routine.** The routine is the plan ("3 × 8"), the workout is what happened ("60 kg × 8, 60 × 8, 60 × 6"). `startWorkout()` copies the plan and adds room for the real numbers. Changing the routine later never rewrites old workouts.

**New concept: local date vs UTC.** `new Date().toISOString()` gives the time in UTC (London). At 9 pm in Montreal, UTC is already tomorrow, so your workout would be dated wrong. `localDateString()` builds "2026-12-01" from your own clock.

### Task 2.2: Last time
**What we built.** Under each set number: "Last: 60 kg × 8", or "First time".
```js
for (const workout of sortNewestFirst(workouts)) {
  const ex = workout.exercises.find((e) => e.exerciseId === exerciseId);
  if (!ex) continue;
  const doneSets = ex.sets.filter((set) => set.done);
  if (doneSets.length > 0) return { date: workout.date, sets: doneSets };
}
return null;
```
Walk through workouts from newest to oldest and stop at the first one where you ticked this exercise. `continue` skips to the next workout; `return` stops the whole search. Returning `null` means "never done before".

### Task 2.3: Rest timer
**What we built.** Ticking a set shows a navy bar above the tabs counting down the rest time, with +15 s and Skip.

**New concept: `setInterval`.** `setInterval(fn, 250)` runs `fn` every 250 ms until `clearInterval(id)` stops it. We keep the id so we can stop it. Phones slow timers down in the background, so counting "minus 1 each second" drifts. Instead we store when the rest **ends** and each tick shows `secondsLeft(endsAt, Date.now())`. Even if a tick is late, the number is right.

### Task 2.4: History and progress
**What we built.** A history list (tap a day to see every set) and a line chart of your best weight per day for any exercise.

**New concept: `<details>` / `<summary>`.** A built-in HTML box that opens and closes when you tap the summary. No JavaScript needed.

**New concept: a library from a CDN.** Chart.js is code someone else wrote. We load one exact version, with an `integrity` fingerprint so the browser refuses it if it was changed. `typeof Chart !== 'undefined'` checks that it loaded before using it.

### Task 2.5: Export and import
**What we built.** "Download backup" saves a `.json` file with everything; "Load a backup" adds what's in a file.

**New concept: Blob and object URLs.** A `Blob` is a file that only exists in memory. `URL.createObjectURL(blob)` gives it a temporary address, a hidden link with `download="..."` saves it, and `revokeObjectURL` frees the memory.

**New concept: never trust a file.** `readBackup()` never throws: broken JSON, someone else's file or a newer version gets a calm message, and each routine and workout inside is checked with `isValidRoutine` / `isValidWorkout` before it's used.

### Files changed
- `logic.js`: units, dates, `startWorkout`, `lastTimeFor`, `secondsLeft`, `bestWeightHistory`, `loggedExercises`, `readBackup`, `mergeById`.
- `storage.js`: workouts, the workout in progress, settings.
- `app.js`: the whole Log tab, the rest timer, chart, backup.
- `index.html`, `style.css`: Log tab layout, timer bar, Chart.js script tag.
- `tests.js`: 19 new tests (35 in total).

### Try it yourself
Change the "+15 s" button to "+30 s". You need to change 2 things in `app.js` and 1 in `index.html`. Which?

### Quiz
1. Why does the timer store `endsAt` instead of counting down a number by 1 each second?
2. You import the same backup twice. Why does nothing get duplicated?

<details><summary>Answers</summary>

1. Phones slow down timers in the background, so "minus 1 per tick" would fall behind. "End time minus now" is always correct, however late the tick runs.
2. `mergeById` only adds items whose `id` isn't already in the list. The second time, every id is already there, so 0 are added.
</details>

---

## Phase 3: Beginner layer (tasks 3.1 to 3.4, 2026-12-01)

### Task 3.1: Starter splits
**What we built.** Under "My routines", four starter splits. "Copy to my routines" turns each day of the split into a normal routine you can edit, forked from the split.

**New concept: compact data, expanded later.** Writing every set as `{ reps: 10 }` by hand for 22 exercises would be long and easy to get wrong. The split file uses short lists like `['goblet-squat', 3, 10, 90]`, and `splitDayToRoutine()` expands them into the full routine shape. A test checks every id in the splits exists in the exercise list, so a typo like `'goblet-sqaut'` fails the tests instead of crashing the app.

**New concept: destructuring.** `([exerciseId, sets, reps, restSec]) => ...` unpacks a list into named variables in one go, instead of writing `item[0]`, `item[1]`...

### Task 3.2: Why this split
**What we built.** Each split card says who it's for, days per week, session length, the weekly layout and how to progress. A test counts the words (max 100).

**New concept: `<dl>` (description list).** HTML's built-in "label: value" list: `<dt>` is the label ("Who it's for"), `<dd>` the text. Screen readers announce them as pairs.

### Task 3.3: Progression hints
**What we built.** While logging, an exercise can show: "You hit every rep at 60 kg two sessions in a row. If it felt good, you could try 62.5 kg today." with a "Use 62.5 kg" button.

```js
if (sessions.length < 2 || !sessions.every(hitAllTargets)) return null;
```
Collect the last two sessions of the exercise. If there aren't two, or either one missed something, return `null` (no hint). `every()` is true only if the check passes for **every** item.

**New concept: why +5 lb for pound users.** 2.5 kg is 5.5 lb, which isn't a weight you can load in a pound gym. So the hint works in the unit you use, then converts back to kg for storage.

### Task 3.4: Learn tab
**What we built.** Six short cards: progressive overload, sets and reps, rest days, warm-up, form over weight, sleep and food basics. Plain HTML, no code.

### Files changed
- `data/splits.js`: the four splits and their cards.
- `logic.js`: `copySplit`, `splitDayToRoutine`, `wordCount`, `progressionHint`, `progressionText`.
- `app.js`: starter split cards and the copy button, hint boxes and "Use" button.
- `index.html`, `style.css`: starter section, Learn tab.
- `tests.js`: 10 new tests (45 in total).

### Try it yourself
Make the hint need **three** sessions in a row instead of two. Change one number in `progressionHint`, then update the tests that now fail (that's how you know the tests are doing their job).

### Quiz
1. Why does a test check that every exercise id in the splits exists?
2. `progressionHint` returns `null` after only one good session. What does the page show then?

<details><summary>Answers</summary>

1. The splits refer to exercises by id. A typo would make `EXERCISES.find()` return `undefined` and break the copy button. The test catches it before anyone taps it.
2. Nothing: the hint box is empty, and `.hint:empty { display: none; }` hides it.
</details>

---

## Task 4.0: Choose a backend (2026-12-01)

**Chosen: Supabase, shared with media-log's project.**

### The short answer
**Supabase**, and put the workout tables in the **same Supabase project as media-log** instead of making a new one. You already need Supabase for media-log and wellbeing-app, so it's one account, one dashboard and one way of writing security rules to learn. And phase 5 (upvotes, "Top" sorting, fork counts) is the kind of counting and sorting that SQL does in one line.

The free-tier numbers below are from my knowledge as of 2026. **Check them on the pricing pages before signing up**, they change: [supabase.com/pricing](https://supabase.com/pricing) and [firebase.google.com/pricing](https://firebase.google.com/pricing).

| | Supabase (free) | Firebase (Spark, free) |
|---|---|---|
| Database | Postgres (tables + SQL), about 500 MB | Firestore (documents, no SQL), about 1 GB |
| Limits that matter | **2 active projects per account**; a project pauses after about a week with no visits (one click to wake it) | Daily caps: about 50,000 reads and 20,000 writes per day; never pauses |
| Login | Email + password or magic link, built in | Email + password or email link, built in |
| Keeping users out of each other's data | **Row Level Security**: SQL rules like `user_id = auth.uid()` on each table | **Security Rules**: a separate rules language, `request.auth.uid == resource.data.userId` |
| Upvotes, Top / New, fork counts (phase 5) | Easy: a `votes` table with a unique (user, routine) pair, `count(*)`, `order by` | Harder: no counting queries in the free way; you keep counters by hand with transactions |
| Already used in this repo | Yes (media-log, wellbeing-app) | No |

### The one real catch with Supabase
The free plan allows **2 active projects**. media-log and wellbeing-app would already use both if each got its own. That's why I recommend **one shared project**: each app gets its own tables (`workout_routines`, `workout_workouts`...), and Row Level Security keeps data private per user anyway. Bonus: one login works across your apps. Downside: if one app is ever popular, the shared 500 MB fills faster (a workout is roughly 1 to 2 KB, so that's hundreds of thousands of workouts first).

If you'd rather keep each app fully separate, Firebase avoids the project limit, but you'd learn a second system and phase 5 gets harder.

### What changes in `storage.js`
Right now every function answers instantly (`loadRoutines()` returns the list). A database is on the internet, so answers take time: the functions become **async** and return a Promise (`await loadRoutines()`). That means:
- `storage.js` gets a Supabase client (one `<script>` from a CDN plus the project URL and the public "anon" key, which is safe to put in public code **only because** Row Level Security is on).
- Each function picks: logged in, use the database; logged out, keep using localStorage (the plan says logged-out people still get the app).
- `app.js` adds `await` where it loads and saves, and shows a calm "Saving..." / "Couldn't reach the internet, saved on this device" message.
- `logic.js` and the tests don't change at all. That's the payoff of keeping all saving in one file.

### What I need from you
Pick one, then (for Supabase) make sure a project exists. If you followed the media-log setup guide, you already have it: I'll add the workout tables to it in 4.1. Nothing gets built until you choose.

## Task 4.1: Sign up and log in (2026-12-04)

### What we built
An **Account** card at the bottom of the Log tab. If `config.js` is empty (it is, until you paste your Supabase project's URL and anon key), the card just says accounts are off and the app works exactly like before. Once it's filled, the card shows an email + password form with "Log in" and "Create account". After logging in it says "Logged in as ..." with a "Log out" button, and a reload keeps you logged in. Logged-out people still get the whole app. This task only does the login: your routines don't go online yet (that's 4.2).

### Decisions (my calls, since you said to decide on the overnight run)
- **No supabase-js library.** Task 4.0 said we'd load it from a CDN. I changed my mind: we only need 4 login calls (and 3 table calls in 4.2), and they're plain `fetch` requests. No CDN means one less outside script that could break or be tampered with, and you get to see exactly what goes over the wire. If phase 5 gets complicated, switching to the library later only touches `cloud.js`.
- **The anon key goes in `config.js`, committed.** The repo rule is "never commit secrets", and this isn't one: GitHub Pages serves plain files, so every visitor's browser has to receive the URL and anon key anyway. What keeps data safe is Row Level Security (task 4.3). The `service_role` key is the real secret and must never go anywhere in this repo.
- **New passwords need 8 characters** (Supabase's own minimum is 6). Logging in with an older, shorter password still works.

### New concepts
**fetch and async/await.** `fetch(url, options)` sends a request over the internet and gives back a *Promise*: a "your answer will arrive later" ticket. Inside a function marked `async`, `await` pauses that function until the answer comes, without freezing the page. That's why `submitAccount` can say "Logging in..." and the buttons stay drawn while it waits.

**Tokens instead of passwords.** After you log in, Supabase gives back an **access token** (a pass that works for about an hour, sent with every request) and a **refresh token** (used once to get a new pass). We save those in localStorage, never your password. Logging out asks Supabase to cancel the refresh token, so a stolen copy stops working.

**Passing fetch in (dependency injection).** `makeCloud(config, fetchFn)` doesn't use the browser's `fetch` directly: it uses whatever it's given. The page gives it the real one; `tests.js` gives it a fake that records requests and answers whatever the test wants. So we can test "wrong password" and "no internet" with no internet.

**Async tests.** Our tiny test runner was built for instant functions. Cloud tests go in a separate `asyncTests` list and run one after another with `await` at the end of `tests.js`.

### The important lines
```js
Authorization: 'Bearer ' + (opts.token || config.anonKey),
```
Every request says who's asking. Logged in, it's your own pass, so Row Level Security knows it's you. Logged out, it's the public anon key, which can only do what the rules allow strangers to do (nothing, for our tables).

```js
if (!result.offline) clearSession();
```
If renewing the login fails because the wifi is down, keep it and try later. If Supabase actually refuses it (you logged out on another device), forget it.

```js
/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/
```
The app only talks to a real `https://<something>.supabase.co` address. A typo or an `http://` link is treated as "accounts off" instead of sending your password somewhere wrong. The page's Content-Security-Policy says the same thing (`connect-src 'self' https://*.supabase.co`).

### Files changed
- `config.js` (new): your project URL and anon key, empty for now.
- `cloud.js` (new): the requests to Supabase, plus small helpers (email check, error messages, sessions).
- `storage.js`: saves, loads and renews the login.
- `app.js`: the Account card.
- `index.html`: the card, two new `<script>` tags, Supabase added to the CSP.
- `style.css`: email and password boxes styled like the other inputs.
- `tests.js`: 11 new tests with a fake fetch.

### Quiz
1. Why is it fine for the anon key to be public, but not the service_role key?
2. What would happen if `freshSession` cleared the login every time refreshing failed, including when you're offline?

Answers

1. The anon key can only do what Row Level Security allows, and our rules only let you touch your own rows. The service_role key skips RLS entirely: anyone with it could read or delete everyone's data.
2. Losing wifi on the bus would log you out, and you'd have to type your password again for no reason.

## Task 4.2: Move data online (2026-12-04)

### What we built
When you're logged in, every routine and finished workout is also saved to two Supabase tables, `workout_routines` and `workout_logs`. The page still reads and writes localStorage first, so it stays instant and works with no signal at the gym; about a second after a change, the new or changed items go up in the background. The Account card says "Saving online..." then "Everything is saved online." The first time you log in on a browser that already has logged-out data, a box asks if you want to add it to your account (once). Log out normally and your account's copy is removed from that browser; if your last changes haven't reached the internet yet, it warns you first and offers "Log out anyway" (they'll go up next time you log in there). Logging in on a second device pulls everything down.

### Decisions (my calls)
- **Local first instead of "every function becomes async".** Task 4.0 said `loadRoutines()` would turn into `await loadRoutines()`. That would have meant changing dozens of places in `app.js` and the app freezing on bad wifi. Instead `storage.js` keeps answering instantly from localStorage and syncs behind the scenes. `app.js` barely changed.
- **One row per routine/workout, with the whole thing as JSON.** The routine is stored exactly as the app already shapes it (`data` column). Splitting exercises and sets into their own tables would be more "proper" SQL, but it's a lot more code for no gain until phase 5 needs to search inside routines.
- **The kg/lb setting and the workout in progress stay on the device.** They're small and per-device anyway.
- **If two devices edit the same routine offline, the last one to sync wins.** Fine for one person; real conflict handling is a big topic for later.
- **The tables and their security rules come in one SQL file.** Task 4.3 is about the rules, but a table must never exist online without RLS, not even for a minute, so they're created together. 4.3 tests them.

### New concepts
**Local first + background sync.** The device copy is the one the app uses; the database is the backup and the bridge between devices. A *snapshot* (`synced-routines` in localStorage) remembers what the database already has, as `id -> text`. `diffById` compares it with the current list: anything new or different gets sent (an *upsert*), anything missing gets deleted. The snapshot is only updated after the database said OK, so a failed upload is simply retried next time.

**Upsert.** "Insert, or update if it already exists." `POST /rest/v1/workout_routines?on_conflict=user_id,id` with `Prefer: resolution=merge-duplicates` tells Supabase: if a row with this (user_id, id) exists, replace it. So the app doesn't need to know if an item is new or edited.

**Debounce.** `schedulePush` waits 800 ms and restarts the wait on every save. Ticking 5 sets quickly sends one request, not five.

**Pagination.** Supabase answers at most 1000 rows per request. `listRows` asks for 500 at a time (`limit=500&offset=0`, then `offset=500`...) until a page comes back short. A test checks 1200 workouts all arrive.

**Testing with a pretend server.** `tests.js` has `fakeSupabase()`: an in-memory database that follows the same "you only see your own rows" rule. It loads `storage.js` in a separate sandbox (`vm.createContext`, like a fresh browser tab) and checks offline saving, two devices, two accounts, the upload offer and log out.

### The important lines
```js
const pushed = await pushChanges();
if (!pushed.ok) return pushed;
```
In `pullFromCloud`: send what you changed BEFORE downloading. Otherwise the download would replace your unsent changes with the older online version.

```js
saveValue(dataKey('synced-' + name), snapshotOf(list));
```
Only reached after both the upsert and the delete succeeded. That's the whole trick that makes retrying safe.

```js
return session ? 'workout-app.v1.u.' + session.user.id + '.' + name : KEYS[name];
```
Logged in, your data lives under keys with your user id. Your logged-out data and a sibling's account on the same laptop never mix.

### Files changed
- `logic.js`: `isSyncableId`, `snapshotOf`, `diffById`, `itemsToUpload`.
- `cloud.js`: `listRows`, `upsertRows`, `deleteRows`.
- `storage.js`: per-account keys, push, pull, the upload offer, safer log out.
- `app.js`: sync status, "Sync now", the upload box, "Log out anyway".
- `index.html` / `style.css`: those new bits.
- `supabase/migrations/20261204200000_workout_tables.sql` (new): the two tables, size checks, a per-account row cap, and RLS.
- `tests.js`: 12 new tests, including the pretend server.

### Quiz
1. You tick a set on the bus with no signal. Walk through what happens to it until it reaches the database.
2. Why does the snapshot get updated only after the database answers OK, and not right when you save?

Answers

1. `saveWorkouts` writes localStorage right away (safe on the phone), then `schedulePush` tries to send it. With no signal, the request fails, the snapshot isn't updated, and the card says it will be sent later. The next save, the "Sync now" button or the next page load runs the diff again, still sees the workout as new, and sends it.
2. If we updated it first and the upload failed, the snapshot would say "the database has this" when it doesn't. The next diff would find no difference and the workout would never be sent.

## Task 4.3: Security rules (2026-12-04)

### What we built
The rules that keep everyone's data private, and real tests for them. The rules themselves were written with the tables in 4.2 (a table should never be online without them); this task proves they work. `tools/supabase-test/run.sh` starts a throwaway Postgres database on the computer, adds a small imitation of Supabase (the `anon` and `authenticated` roles and `auth.uid()`), runs our migration, then runs `supabase/tests/rls.sql`. That file plays two people, Ana and Ben, and checks 12 things, like "Ben can't read, edit or delete Ana's routines" and "a logged-out visitor gets nothing". GitHub runs it on every push too. I also checked the tests catch a real mistake: with RLS switched off, the run fails right away.

### The rules in plain words
For both `workout_routines` and `workout_logs`:
1. **Row Level Security is on.** Postgres hides every row unless a policy allows it. No policy = no access.
2. **Read, add, edit, delete: only rows where `user_id` is you.** `auth.uid()` is the user id inside the login token that came with the request. Supabase checks the token's signature, so nobody can fake it.
3. **Edits must stay yours** (`with check` on update). Without it, Ana could change `user_id` on her own row to Ben's id and plant data in his account.
4. **Logged-out visitors get nothing.** `revoke all ... from anon`. Even if someone later adds a sloppy policy, the anon role still can't touch these tables.
5. **Shape checks** (`check (...)` in the table): ids are short and plain, `data` is a JSON object under 50 KB, and `data.id` matches the row id.
6. **A cap per account**: 500 routines and 20,000 workouts. Both apps share one free 500 MB database, so one account (or a bot that signs up) can't fill it. Edits still work at the cap.
7. **Deleting an account deletes its rows** (`on delete cascade`).

### New concepts
**Policies: `using` vs `with check`.** `using (...)` decides which existing rows you can see, edit or delete. `with check (...)` decides what a new or edited row is allowed to look like. Inserts only have `with check`; updates have both, which is what stops rule 3's trick.

**Roles.** Postgres runs each request as a role. Supabase uses `anon` for requests with just the public key and `authenticated` for logged-in ones. In the test, `set role authenticated;` plus `select test_login('<id>');` is the same as "a request from Ana".

**Testing for errors on purpose.** A security test often expects a refusal. In SQL that's:
```sql
do $$ begin
  insert into workout_routines (user_id, id, data) values ('<Ana''s id>', 'r2', '{"id": "r2"}');
  raise exception 'Ben added a routine to Ana''s account';
exception when insufficient_privilege then
  raise notice 'ok - Ben cannot add rows to Ana''s account';
end $$;
```
If the insert works (bad), the next line raises our own error and the run stops. If RLS refuses it, Postgres throws `insufficient_privilege`, we catch it and print "ok".

**`(select auth.uid())` instead of `auth.uid()`.** Same answer, but wrapping it in `select` lets Postgres compute it once per request instead of once per row. Supabase recommends it for speed.

**`security definer` vs not.** Our two trigger functions are normal ("invoker"): they run with the caller's rights, so even the row-count check only sees the caller's own rows. `set search_path = ''` stops anyone from tricking a function into calling a fake version of a built-in by creating it in another schema.

### The important lines
```sql
create policy "Edit my routines" on public.workout_routines
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
```
Can only pick your own rows to edit, and the edited row must still be yours.

```bash
tools/supabase-test/run.sh apps/workout-app
```
The whole database test in one command. It needs PostgreSQL installed (GitHub's machines have it).

### Files changed
- `tools/supabase-test/run.sh` and `supabase-stub.sql` (new, repo root): the throwaway database and the Supabase imitation. Any app with `supabase/migrations` can use it.
- `supabase/tests/rls.sql` (new): the 12 checks.
- `.github/workflows/workout-app.yml`: runs them on every push.

### Quiz
1. If we deleted the `with check` part of "Edit my routines", which of the 12 checks would fail, and what could an attacker do?
2. Why does the test file switch to `anon` and try to read, instead of only testing Ana and Ben?

Answers

1. "Ana cannot move a row to Ben" would fail. Someone could create rows and then move them into another person's account (spam or fake routines showing up in their list).
2. A logged-out visitor is the easiest attacker: anyone on the internet has the public anon key from `config.js`. That check proves the key alone opens nothing.

## Task 5.1: Share a routine (2026-12-04)

### What we built
A fourth tab, **Community**. On any of your routines, "Share" opens a small form: a title, an optional description and a nickname. The post shows up for everyone with an account, newest first. On someone else's post, "Save a copy" puts it in your routines with a "From the community: ..." line. Your own posts carry a "You" badge and an "Unshare" button (with the same "Keep / Unshare" confirm step as deleting a routine). Sharing the same routine again updates your post instead of making a second one, and the form fills itself with what you wrote last time.

The plan for this task was:
- a new public table `community_routines`, with rules that let everyone logged in read and only the owner change
- three requests in `cloud.js` (list, share, delete) and three wrappers in `storage.js`
- two safety functions in `logic.js`: `publicRoutine` (share as little as possible) and `cleanPost` (trust nothing that comes back)
- the tab, the form and the post cards in `index.html` / `app.js`
- tests for all of it, in JavaScript and in SQL

### New concepts

**Public data needs different rules.** Until now every table was private: "only you see your rows". A shared post is the opposite for reading (everyone logged in) but the same for writing (only you). So the read policy is `using (true)` and the three write policies still compare `auth.uid()` to `user_id`. Logged-out visitors still get nothing, because `anon` has no rights on the table at all.

**Share as little as possible.** Whatever you put in a public table, assume strangers will read it. `publicRoutine` copies only the name, exercises, sets, reps and rest. Not your device's ids, not your dates, not the "forked from" of your private copies. The nickname refuses `@`, both in the app and in the database, so nobody publishes their email by accident.

**Never trust what comes back.** Someone can skip our app and send anything straight to the database with the public key. The database checks some shapes, but `cleanPost` checks every field again before the page uses it: real uuids, text lengths, whole numbers in range, at most 20 exercises. A post that fails is simply not shown, so one weird post can't break the list for everybody. And titles still go into the page with `textContent`, so `<b>Full body</b>` shows those characters instead of bold text (see the test that checks it).

**Triggers that overrule the client.** Without one, a post could send `created_at: 2030` and sit at the top of "New" forever. The trigger `community_routines_stamp` sets the dates itself and, on an edit, puts back the original `user_id` and `created_at`. A second trigger caps each account at 50 posts, so a bot can't flood the list. Editing a post you already have still works when you're at 50.

**Upsert on a pair of columns.** `on_conflict=user_id,source_id` tells Supabase: "if this person already shared this routine, update that row". `source_id` is the routine's id on your device. That's why sharing twice gives an "Update" button instead of a duplicate.

### The important lines
```sql
create policy "Everyone logged in reads posts" on public.community_routines
  for select to authenticated using (true);
```
The one place where `using (true)` is on purpose: the whole point of the table is to be read.

```js
if (!ex.sets.every((set) => set && isWholeIn(set.reps, 1, LIMITS.maxReps))) return null;
```
From `cleanPost`: a post with a set of a billion reps (or reps written as text) is dropped instead of shown.

### Files changed
- `supabase/migrations/20261204220000_community_routines.sql` (new): the table, the two triggers, the rules.
- `supabase/tests/community.sql` (new): 12 checks (Dan can read Cleo's post but not change it, no fake dates, no email as name, the 50 cap, logged-out sees nothing, deleting an account deletes its posts).
- `logic.js`: `COMMUNITY`, `publishProblem`, `publicRoutine`, `cleanPost`, `routineFromPost`, `myPostFor`.
- `cloud.js`: `listPosts`, `publishPost`, `deletePost`, and two calm messages for the table's refusals.
- `storage.js`: `loadCommunity`, `shareRoutine`, `unshareRoutine`, and the remembered nickname.
- `app.js`, `index.html`, `style.css`: the tab, the Share form, the post cards.
- `tests.js`: 12 new tests (80 in total).

### Decisions
- **You need an account to browse**, not only to post. It keeps strangers and scrapers out while the community is small, and task 5.5 (moderation, 18+) builds on it.
- **"Save a copy" is in 5.1**, not only 5.4: a list you can only read isn't useful. 5.4 will add the public part (the fork count and the link back).
- **Newest first, 50 posts.** Sorting by votes comes with 5.2.

### Quiz
1. Why is the nickname checked for `@` in both `publishProblem` and the database?
2. A post has a perfect title but one exercise with `restSec: -5`. What does the Community tab show?

Answers

1. The app check gives a friendly sentence right away. The database check is the real lock: someone could send a post without our app, and only the database sees every request.
2. Every other post, but not that one. `cleanPost` returns `null` for it and `loadCommunity` filters it out.

## Task 5.2: Upvotes and sorting (2026-12-04)

### What we built
Each post now has an upvote button (▲ and the total). Press it once to upvote, again to take it back; it turns navy when it's yours. Above the list, **Top** shows the most upvoted first and **New** the newest first. One upvote per person per post, and nobody can see who voted, only the total.

### New concepts

**A primary key made of two columns.** `community_votes` has `primary key (post_id, user_id)`. A table can't hold two rows with the same key, so the second upvote from the same person on the same post is refused by the database itself (error `23505`, "unique violation"). The app treats that answer (HTTP 409) as "already done", which is exactly right if you voted from your phone earlier.

**A stored total, kept by a trigger.** Counting every vote of every post at each page load gets slow as the app grows. Instead each post has a `vote_count` column, and a trigger adds 1 when a vote row appears and removes 1 when it goes away (also when an account is deleted, through `on delete cascade`). "Top" is then just `order=vote_count.desc`.

**`security definer`, carefully.** The trigger has to change someone else's post (yours, when I vote on it), which the rules forbid for me. So that one function runs with its owner's rights. That's powerful, so it does one single `update` of one column, with `search_path = ''` so it can't be tricked into calling a fake function.

**Column privileges.** With a stored total, a new hole appears: the owner of a post could `update ... set vote_count = 9999`. Row Level Security is about WHICH rows you can touch; `grant update (title, description, ...)` is about WHICH COLUMNS. `vote_count` isn't in the list, so changing it by hand gives "permission denied", even on your own post. The same trick means a post can't be created with votes already on it, and a vote can only send `post_id` (who voted comes from the login).

**Optimistic updates.** When you press ▲, the number changes right away and the request goes out after. If the internet says no, `withVote` kept the old post as it was, so we put it back and show the reason. A second click while the first is still on its way is ignored, so an "unvote" can never overtake its "vote".

### The important lines
```sql
grant update (user_id, source_id, title, description, author_name, routine) on public.community_routines to authenticated;
```
Everything an owner may change. `vote_count` is missing on purpose.

```js
if (!result.ok && result.status === 409) return { ok: true };
```
From `cloud.js`: "you already upvoted this" is a success, not an error.

### Files changed
- `supabase/migrations/20261204230000_community_votes.sql` (new): the votes table and its rules, `vote_count` with its trigger and index, the column grants, and the date trigger updated so a vote doesn't count as an edit.
- `supabase/tests/votes.sql` (new): 10 checks (one vote each, no voting in someone's name, no fake totals, votes are private, editing keeps votes, deleted accounts lose their votes). `community.sql` now expects sending your own date to be refused outright.
- `logic.js`: `cleanPost` reads `votes`, new `withVote`.
- `cloud.js`: `listPosts(token, sort)`, `listMyVotes`, `vote`, `unvote`.
- `storage.js`: `loadCommunity(sort)` marks your votes, new `setVote`.
- `app.js`, `index.html`, `style.css`: the Top / New toggle and the vote button.
- `tests.js`: 5 new tests (85 in total).

### Decisions
- **Top is the default**, and it's "most upvotes ever" (with the newest first on a tie). Reddit's "Hot" mixes votes and age; with a small community, plain Top is easier to understand. Easy to change later.
- **You can upvote your own post.** Reddit does it automatically; blocking it would add a rule for little gain.

### Quiz
1. Row Level Security already says "only the owner can update a post". Why wasn't that enough to protect `vote_count`?
2. You press ▲ and your wifi drops. What do you see?

Answers

1. RLS chooses rows, not columns. The owner IS allowed to update their own row, so they could have set their own `vote_count`. The column grant closes that.
2. The count goes up for a moment, then goes back to what it was, with the message "No connection right now. Your data is still on this device."

## Task 5.3: Comments (2026-12-04)

### What we built
Each post has a "Comments (n)" button. It opens the conversation under the post, oldest first, with a small form: your comment (up to 500 characters) and the name shown (it remembers your nickname). Your own comments have a Delete button. There's no "edit": to fix a typo, delete and post again.

### New concepts

**A rate limit in the database.** A trigger counts your comments from the last 10 minutes and refuses the 11th. A person chatting never hits it; a bot pasting ads does. It lives in the database, not the app, because a bot wouldn't use our app.

**Keeping a draft through redraws.** `renderCommunity` rebuilds the whole list each time something changes (an upvote, for example). Without care, that would wipe what you were typing. So every key press saves the text in `community.commentDraft`, and the redraw puts it back in the box. Same idea as React's "controlled inputs", by hand.

**Only open what's needed.** The list shows the comment COUNT (kept on the post by a trigger, like votes), and the comments themselves load only when you open them. Fifty posts with all their comments would be a lot of data for something you mostly don't read.

### The important lines
```sql
if (select count(*) from public.community_comments
    where user_id = new.user_id and created_at > now() - interval '10 minutes') >= 10 then
  raise exception 'Too many comments, slow down';
```
The spam brake. `created_at` can't be sent by the app (column grants), so nobody can dodge it with fake dates.

```js
box.value = community.commentDraft.body;
```
From `renderComments`: the redrawn textarea gets back what you typed.

### Files changed
- `supabase/migrations/20261204240000_community_comments.sql` (new): the comments table and rules, the spam brake, `comment_count` and its trigger.
- `supabase/tests/comments.sql` (new): 11 checks (no commenting as someone else, no backdating, blank and too long refused, only the author deletes, the spam brake, count follows, comments go with their post).
- `logic.js`: `commentProblem`, `cleanComment`, `commentCount` in `cleanPost`.
- `cloud.js`: `listComments`, `addComment`, `deleteComment`, a calm message for the spam brake.
- `storage.js`: `loadComments`, `postComment`, `removeComment`.
- `app.js`, `style.css`: the Comments button, the conversation and its form.
- `tests.js`: 5 new tests (90 in total).

### Decisions
- **No editing comments.** Editing after people replied can change what their answer meant. Delete and repost is simpler and honest.
- **The post's owner can't delete other people's comments yet.** That's moderation, task 5.5 (report button and an admin view).

### Quiz
1. Why is the "10 comments in 10 minutes" rule in the database instead of in `app.js`?
2. You type half a comment, then upvote the post. Why is your text still there?

Answers

1. A spammer doesn't use our app: they send requests straight to Supabase with the public key. Only the database sees every request.
2. Each key press saved it in `community.commentDraft`, and `renderComments` puts it back in the new textarea after the redraw.

## Task 5.4: Public forks (2026-12-04)

### What we built
When you "Save a copy" of a community routine, change it and share it, your post now says "⑂ Forked from <the original>". The original shows "1 fork", "12 forks"... Pressing that shows only its forks; pressing "Forked from" shows the original. "Back to all posts" returns to the full list.

### New concepts

**A table that points at itself.** `forked_from` is a column of `community_routines` that holds the id of another row of the same table (a "self-reference"). The foreign key makes sure it points at a post that really exists, and a check stops a post from being its own parent.

**`on delete set null`.** If the original is deleted, its forks shouldn't vanish with it (they belong to other people). So instead of `cascade`, the link is just cleared: the fork stays, without its "Forked from" line.

**Counting on update too.** Votes and comments are only added or removed. A fork's link can also change (sharing the same routine again with a different parent), so the `fork_count` trigger also runs `after update of forked_from`: minus one on the old parent, plus one on the new one.

**Filters in the web address.** `?forked_from=eq.<id>` asks for only the forks of one post. The id is checked to be a real uuid before it goes in the address, so nobody can slip extra conditions in.

### Files changed
- `supabase/migrations/20261204250000_community_forks.sql` (new): `forked_from`, `fork_count`, the trigger, the index, the grants.
- `supabase/tests/forks.sql` (new): 7 checks (counted once, can't set the count by hand, no self-fork, no fork of a missing post, unsharing lowers the count, deleting the original keeps the forks).
- `logic.js`: lineage in `cleanPost`, `lineageOf`, `forkCountText`. `cloud.js`: filters in `listPosts`, `listTitles`, `forked_from` when sharing. `storage.js`: the original's title for each fork.
- `app.js`, `index.html`, `style.css`: the lineage links and the "Forks of ..." view.
- `tests.js`: 5 new tests (95 in total).

### Decisions
- **Only public forks count.** "12 forks" means 12 shared posts came from this one. Saving a private copy doesn't count: nobody else can see it, and counting it would need another table.
- **The link only follows "Save a copy".** If you then "Make a copy" of that copy, the new one has no public lineage. Simple to explain, and it's rare.

### Quiz
1. Why `on delete set null` and not `on delete cascade` for `forked_from`?
2. What stops someone from sending `forked_from` = the id of their own post?

Answers

1. Cascade would delete everyone's forks when the original is deleted. Their posts are theirs: they should stay.
2. The check `forked_from <> id` in the table, and `cleanPost` in the app ignores a post that points at itself.

## Task 5.5: Moderation and the 18+ rule (2026-12-04)

### What we built
Before seeing the community, you now confirm "I'm 18 or older" once and press "Join the community". Every post and comment that isn't yours has a small **Report** button: pick a reason (spam, rude, unsafe advice, something else), add a note if you want, send. Admins (you, once you add yourself, see below) get a **Reports** button: each report shows the post or comment it's about, with **Hide it** / **Show it again** and **Dismiss report**. A hidden post or comment disappears for everyone except its author (who sees "Hidden by a moderator") and the admins.

### Why the community is 18+ for now
- **Strangers can talk to each other here.** Comments are the part of any app where young people meet adults they don't know. Keeping that space adults-only is the simplest way to avoid putting minors in that situation.
- **One part-time moderator.** Right now the only admin is you. Big apps with teenagers have teams, filters and fast response times. Until there's more than one person watching, adults only is the honest choice.
- **The law asks more for kids.** Rules like COPPA (United States, under 13) and Québec's Law 25 (under 14 needs a parent's consent for personal information) add work an app like this can't do properly yet.
- **What it is not:** a real age check. Anyone can tick the box. It's a clear rule people agree to, which makes it fair to remove someone who lies, not a lock. Everything else in Rep Book (routines, logging, Learn) stays open to everyone.
- **Later:** with more moderators and filters, it could open to 16+ with comments limited or off for younger accounts.

### New concepts

**Membership as a table.** Joining is one row in `community_members`. The read rule of posts, comments and votes now says "only if you're a member". So a logged-in person who didn't join gets an empty list from the database itself, not just a hidden screen.

**Functions that answer a yes/no question.** `community_is_member()` and `community_is_admin()` look in tables the caller can't read (the admins list is invisible to everyone), and only ever answer about the caller. They're `security definer` for that reason, and `stable` (same answer within one request) so Postgres can reuse the answer.

**A table nobody can write from the app.** `community_admins` has Row Level Security on and zero policies and zero grants. That means the app can't read or write it at all, not even with a bug. The only way in is the SQL Editor, which runs as the database owner. That's where you add yourself.

**Admin actions as functions ("RPC").** Instead of letting admins update posts directly (which would need rules for every column), there are two tiny functions: `community_set_post_hidden` and `community_set_comment_hidden`. Each checks "are you an admin?" first and changes one column of one row. The app calls them at `/rest/v1/rpc/<name>`.

**Unique per person.** `unique (user_id, post_id)` on reports: you can report a thing once. 50 reports from one angry person count as one. A daily cap (20) stops reports from being used to spam the admin.

### The important lines
```sql
create policy "Members read posts" on public.community_routines
  for select to authenticated using (
    (select public.community_is_member())
    and (not hidden or (select auth.uid()) = user_id or (select public.community_is_admin()))
  );
```
Read it as: you must have joined, and the post must be visible, unless it's yours or you're an admin.

```sql
insert into public.community_admins (user_id)
select id from auth.users where email = 'YOUR EMAIL HERE';
```
How you become admin, once, in the SQL Editor (also in docs/SETUP-NEEDED.md).

### Files changed
- `supabase/migrations/20261204260000_community_moderation.sql` (new): members, admins, `hidden`, the members-only rules, reports with their rules and daily cap, the two admin functions.
- `supabase/tests/moderation.sql` (new): 16 checks. The other community test files now make their pretend people members first.
- `logic.js`: `REPORT_REASONS`, `reportReasonLabel`, `reportProblem`, `cleanReport`, `hidden` in posts and comments.
- `cloud.js`: `membership`, `join`, `isAdmin`, `report`, `listReports`, `listCommentsById`, `dismissReport`, `setHidden`, an `ids` filter in `listPosts`.
- `storage.js`: membership check in `loadCommunity`, `joinCommunity`, `sendReport`, `loadReports`, `hideThing`, `dismissOneReport`.
- `app.js`, `index.html`, `style.css`: the join card, Report buttons and form, hidden badges, the admin Reports view.
- `tests.js`: 6 new tests (101 in total).

### Decisions
- **Hide, don't delete.** A mistake can be undone ("Show it again"), and the author still sees what was hidden, so it isn't a mystery.
- **Reports are anonymous to the person reported.** Only the reporter and admins see a report.
- **No "leave the community" button yet.** Deleting your account removes everything; a softer "leave" can come later.

### Quiz
1. Max is logged in but never ticked the 18+ box. He sends a request straight to Supabase asking for all posts. What does he get, and which line decides it?
2. Why is `community_admins` safe even though the app has the public anon key and every user has a login token?

Answers

1. An empty list. The "Members read posts" policy calls `community_is_member()`, which is false for him.
2. It has no policies and no grants, so no request from the app (anon or logged in) can read or change it. Only the database owner can, in the SQL Editor.

## Task 6.1: Muscle map (2026-12-10)

### What we built
The Log tab has a new card, **This week**, above Progress. It shows a simple body from the front and the back. Each muscle gets darker the more sets it did in the last 7 days, and is fully dark at about 10 sets. Under the drawing, a list gives the exact number per muscle, with a small bar and a line at 10.

Every exercise now lists its **primary** muscles (doing most of the work) and **secondary** ones (helping). A ticked bench press set counts 1 set for the chest and ½ for the shoulders and triceps. That's why you can see "7.5".

### New concepts

**SVG, drawing with numbers.** SVG is a picture written as text: `<ellipse cx="30" cy="49" rx="9" ry="8">` is an oval centred at (30, 49). The `viewBox="0 0 120 240"` says "my drawing is 120 wide and 240 tall", and the browser stretches it to fit the screen without going blurry. Our body is about 25 rounded shapes listed in `data/muscles.js`.

**`createElementNS`.** HTML and SVG are two different "languages" (namespaces) inside one page. `document.createElement('ellipse')` makes an HTML element the browser doesn't know how to draw. `document.createElementNS('http://www.w3.org/2000/svg', 'ellipse')` makes a real SVG one.

**Opacity as a scale.** Instead of choosing colours for "a little" and "a lot", every muscle uses the same navy ink, and `fill-opacity` goes from 0 (invisible) to 1 (solid). `muscleShade(sets)` is just `sets / 10`, capped at 1. One colour keeps the signature theme and works the same in dark mode.

**A rolling week.** "This week" means today and the 6 days before, not Monday to Sunday. Otherwise every Monday the map would go blank, which feels like losing progress. `daysBefore(date, today)` counts the days with `Date.UTC`, so daylight-saving changes can't make a day 23 hours long.

**The security rule bit us (debugging story).** The bars first showed up empty. Theory: the page's Content-Security-Policy says `style-src 'self'`, which also blocks `style="width: 50%"` attributes. Evidence: the opacity on the SVG (an attribute, not a style) worked, the widths didn't. Fix: set `fill.style.width = '50%'` from JavaScript, which the rule allows (it only blocks style written into the HTML).

### The important lines
```js
info.primary.forEach((muscle) => add(muscle, done));
(info.secondary || []).forEach((muscle) => add(muscle, done / 2));
```
For each exercise in a recent workout: the number of ticked sets goes to each primary muscle, and half of it to each secondary muscle.

```js
if (age < 0 || age > 6) return; // older than a week, or a future date
```
Only workouts from the last 7 days count. A date in the future (a phone with the wrong clock) is skipped instead of counted forever.

### Files changed
- `data/muscles.js` (new): the 12 muscles and the drawing (outline + muscle shapes, front and back).
- `data/exercises.js`: `primary` and `secondary` muscles on all 32 exercises.
- `logic.js`: `MUSCLE_GUIDE_SETS`, `daysBefore`, `weeklyMuscleSets`, `muscleShade`, `setsText`.
- `app.js`: `svgShape`, `bodyView`, `renderMuscleMap`.
- `index.html`, `style.css`: the card and its styles.
- `tests.js`: 6 new tests (107 in total), including "every exercise names real muscles" and "every muscle is drawn".

### Decisions
- **Our own drawing, not body-highlighter.** PLAN.md named that library, but it's built for React, and this app has no React and no build step. Shipping React just for a picture would more than double the page. The drawing is ~25 simple shapes: a guide, not an anatomy chart.
- **Secondary muscles count ½ set.** A common way to count "fractional sets" in training research. Counting them as 0 would hide real work, counting them as 1 would overstate it.
- **10 sets is a line, not a goal.** It's shown as a thin line, with no red, no warning and no "you missed it". Fewer sets can be the right call (a light week, a beginner, a busy exam week).
- **Muscles that are on no exercise aren't drawn** (forearms, neck). They'd always be empty.

### Quiz
1. This morning you ticked 3 sets of push-ups. What does the list show for Core?
2. Why does the drawing use `fill-opacity` instead of a different colour per level?

Answers

1. 1.5: Core is a secondary muscle of the push-up, so each set counts ½.
2. One navy colour at different strengths keeps the app's single-colour theme, and it works the same way in light and dark mode (the dark theme only changes what "navy" looks like).

## Task 6.2: Recently worked shading (2026-12-10)

### What we built
The "This week" card has a switch: **Sets** (task 6.1) and **Recent**. In Recent, the same body is shaded by how lately each muscle was worked: solid today, a bit lighter each day, gone after a week. Muscles that only helped (secondary) are half as dark. The list says "Today", "Yesterday", "3 days ago", or a dash. The note under it says plainly that it's an estimate from your log, not a measure of recovery.

### New concepts

**The strongest mark wins (`Math.max`), it doesn't add up.** In the Sets view, two workouts add their sets together. In Recent, a muscle worked today and also 3 days ago is just "today": `shade: Math.max(before.shade, fade * weight)` keeps the darkest one. Adding would make a muscle trained 4 times this week look "more recent" than one trained once today, which isn't what the view means.

**Why we call it an estimate.** Real recovery depends on sleep, food, how hard the sets were, stress, age. A date can't measure any of that. Calling the shading "recovered" or "ready" would be a made-up claim, so the app only says what it knows: when you last logged that muscle.

**One state variable, one render function.** `muscleView` is either `'sets'` or `'recent'`. The buttons only change that variable and call `renderMuscleMap()` again, which redraws everything from scratch. No "if the other view is showing, hide this, show that" code to get out of sync.

### The important lines
```js
const fade = 1 - age / RECENT_FADE_DAYS;
```
Today (age 0) gives 1, three days ago gives 4/7, six days ago gives 1/7. Seven days or more is skipped before this line.

### Files changed
- `logic.js`: `RECENT_FADE_DAYS`, `recentMuscles`, `daysAgoText`.
- `app.js`: `muscleView`, the notes for each view, the Recent list, the two button handlers.
- `index.html`, `style.css`: the Sets / Recent switch.
- `tests.js`: 3 new tests (110 in total).

### Decisions
- **Fade over 7 days, in straight steps.** PLAN said "about 6 days". With 7, six days ago is still faintly visible, then it's gone the day it leaves the "last 7 days" window of the Sets view, so both views agree on what "this week" means.
- **The view isn't remembered.** It opens on Sets each time. Remembering it would be one line in `storage.js` if it ever feels annoying.
- **No colours for "ready" or "tired".** Same navy ink as everything else, and no green/red that would read as advice.

### Quiz
1. You did 3 sets of hip thrusts yesterday and 3 sets of glute bridges today. In Recent, what does Glutes say, and how dark is it?
2. Why `Math.max` and not `+` when the same muscle shows up twice?

Answers

1. "Today", fully dark (glutes are primary on the bridge, worked today: shade 1).
2. The view answers "how lately", not "how much". Adding would mix the two (that's the Sets view's job).

## Polish pass: less text, calmer look (2026-12-06)

The owner felt the apps had too much writing. Research (Apple's writing guidelines, Nielsen Norman Group on mobile reading, Apple's Journal app) agreed: on a phone, text is about twice as hard to follow, so every word has to earn its place. Long explanations were cut to a few words or moved behind a tap, and cards got a softer "journal" look.

### New concept

**CSS outside a layer beats Tailwind.** Tailwind puts its classes in a CSS *layer*. A plain rule written outside any layer wins over layered rules, so one rule like `.bg-card.border { border-color: transparent; }` restyles every card in the app without editing each file. (In plain-CSS apps the same idea is simpler: a rule further down the file wins over an equal one above it.)

### Files changed

- The stylesheet: soft cards (no outline, rounder corners, light shadow in light mode).
- Several components: shorter text, and some forms tucked into `<details>` so they stay closed until needed.

### Try it yourself

Find one more sentence in the app longer than 12 words and rewrite it in 6 or fewer. Read it out loud: if it still makes sense, keep it.

## Its own look: "plate room" (2026-12-11)

Rep Book used to wear the same navy theme as every other app. Now it looks like a weight room: chalk-white walls, black iron buttons, and the yellow of a 15 kg bumper plate. Titles, tabs and every number you lift are in a condensed font, like the numbers cast into a plate. In dark mode the page is the rubber floor and the buttons turn plate yellow.

### New concepts

**A font stack with no download.** `--condensed` lists condensed fonts that are already on most devices: DIN Condensed (iPhone, Mac), Bahnschrift (Windows), Roboto Condensed (Android). The browser uses the first one it has, and falls back to the normal font if none is there. Nothing to download, so the app stays fast and works offline.

**A colour that's decoration only.** Plate yellow on white has a contrast of 1.6:1, far under the 4.5:1 that text needs. So in light mode `--plate` is only used for stripes and dots (the open tab, a done set, the plate before the title), never for words. In dark mode it's bright enough on the black floor to be the button colour, with dark text on it.

**Drawing a plate with one gradient.** `h1::before` is an empty box made round (`border-radius: 50%`). `radial-gradient(circle, ink 0 18%, plate 20% 100%)` paints a dark hole in the middle and yellow around it.

**Same border on every tab.** The open tab's stripe is 4px. If only the open tab had a 4px border, its text would sit 4px lower and jump when you switch tabs. So every tab has a 4px border, transparent when closed.

### Files changed

- `style.css`: the palette at the top, then a "plate room" section at the very end (later rules win): condensed titles and numbers, the plate before the name, the yellow tab stripe, the yellow tick on a done set (with a small "click" animation), dashed boxes for empty lists, a press effect.
- `index.html`: a tab icon and the browser bar colour.
- New: `icon.svg`.

### Quiz
1. Why is the plate yellow never used for text in light mode?
2. What happens on a laptop that has none of the condensed fonts?

Answers

1. Its contrast on white is 1.6:1; text needs at least 4.5:1 to be readable for everyone.
2. The browser reaches the end of the list and uses the normal system font. The app still works; it just looks less condensed.

### Exercise
Swap the plate colour for another bumper plate: blue (20 kg, try `#1f5fbf`) or green (10 kg, `#2e8b3d`). Which one makes the done sets easiest to spot?

## Delete my account (2026-12-11)

**Why:** if an app lets you make an account, it should let you delete it. App stores require it, and it's the honest thing to do.

**New ideas**
- **RPC (remote procedure call):** instead of asking for rows from a table, you ask the database to run a function. The address is `/rest/v1/rpc/` plus the function's name.
- **security definer:** a normal user can't touch the login table (`auth.users`), and that's what keeps accounts safe. `delete_my_account()` runs with the owner's rights, but it only ever deletes `auth.uid()`: the person whose token called it. So nobody can delete someone else.
- **on delete cascade:** every table points at your login with this rule, so deleting the login deletes your routines, workouts, posts, votes and comments in one go. Other people's forks of your posts stay, because `forked_from` uses `on delete set null`.
- **Type-to-confirm:** the red button stays off until you type DELETE. A two-step "are you sure?" is easy to click through by habit; typing a word isn't.

**Files changed**
- `cloud.js`: `deleteAccount(token)` calls the function.
- `storage.js`: `deleteAccount()` gets a fresh login, calls it, and only if that worked logs out and forgets the account's copy on this device. If you're offline, nothing is deleted anywhere.
- `index.html`, `app.js`, `style.css`: the folded "Delete my account" part of the Account card.
- `supabase/migrations/20261211100000_delete_my_account.sql`: the database function. You run it once (see docs/SETUP-NEEDED.md).
- `tests.js`: 3 tests, using the pretend Supabase.

**Exercise:** in `storage.js`, `deleteAccount()` calls `clearTimeout(pushTimer)` before logging out. What could go wrong without it? (Hint: what does `pushChanges` try to do 800 ms after you edit a routine?)

## Three things to start (2026-12-11)

**Why:** a new person opens Routines, sees two lists and a lot of buttons, and has to guess where to begin. The card gives three steps in order, and each one ticks itself.

**How it works**
- `logic.js`: `firstSteps({ routineCount, workoutCount })` and `showFirstSteps(steps, hidden)`. Pure functions, so `tests.js` checks them without a browser.
- `storage.js`: `loadFirstStepsHidden()` / `saveFirstStepsHidden()` remember Hide (storage.js is still the only file that touches localStorage).
- `app.js`: `renderFirstSteps()` draws the card. It runs from `renderRoutines()` and `renderLog()`, so making a routine or finishing a workout ticks a step right away.
- Ticked steps get a hidden " (done)" for screen readers (`.visually-hidden`), because a ✓ alone means nothing when read aloud.

**Exercise:** the third step needs 3 workouts. Find that number in logic.js, change it to 5, and run `node tests.js`. Which test fails, and why is that a good thing?

## Records and plate math (2026-12-11)

**What you see:** when you finish a workout that beats your best on an exercise, a "New record" card is stamped onto the Log tab ("Bench press: 62.5 kg, your heaviest yet (was 60 kg)"). History marks those workouts with a yellow "Record" tag. During a workout, "Plate math" under the exercises tells you what to load on each side of the bar; tapping a weight box fills it in.

### New concepts

**Comparing sets of different sizes.** Is 60 kg × 10 better than 65 kg × 3? The Epley formula guesses what you could lift once: `weight × (1 + reps / 30)`. 60 × 10 gives 80, 65 × 3 gives 71.5, so the 10-rep set is the stronger one. It's a guess that gets worse with many reps, so `estimatedMax` gives 0 (no guess) above 12 reps.

**Compare with the past, not with yourself.** `newRecords(workout, earlier)` gets the workout AND the list of workouts before it. In app.js we filter the new workout out of the list first; forgetting that would compare it with itself and never find a record. `recordsByWorkout` sorts by date and compares each workout only with the ones before it.

**A greedy algorithm.** For the plates: take the biggest plate that still fits, and repeat. Simple, and with normal gym plates it gives the fewest plates. We count in hundredths (`Math.round(x * 100)`) so 2.5 + 1.25 doesn't turn into 3.7499999 (computers store decimals in binary, and some can't be stored exactly).

**Restarting a CSS animation.** Removing a class and adding it back in the same moment does nothing: the browser only looks at the end result. Reading `card.offsetWidth` in between forces it to notice the class was gone, so the stamp plays again.

**Fixed while here:** the delete-account box used `var(--border)`, a colour that doesn't exist in this app (it's `--line`), so its dashed line didn't show.

### Files changed
`logic.js` (estimatedMax, bestSets, newRecords, recordText, recordsByWorkout, PLATES, platesPerSide), `tests.js` (8 tests), `index.html` (record card, plate math), `app.js`, `style.css`.

### Exercise
Some gyms have 0.5 kg micro plates. Add 0.5 to the kg plates in `PLATES`, then write a test for 21 kg. What should `perSide` be now?

## Share card (2026-12-11)

**What you can do now:** open a workout in History and press **Share card**.
On a phone the share sheet opens (Messages, Instagram, and so on). On a
computer a PNG lands in your downloads. The card shows the routine, the date,
sets, weight moved, how long it took, each exercise's best set, and a stamp
if you set records. Exercises with a record get a yellow star.

**Concepts**

- **Work out the data, then draw it.** `shareCardData` in `logic.js` decides
  WHAT goes on the card and is tested in `tests.js`. `drawShareCard` in
  `app.js` only paints it. Bugs in the numbers get caught by `node tests.js`,
  without opening a browser.
- **Canvas.** A `<canvas>` is a picture you paint with code: `fillRect` for
  boxes, `arc` for circles, `fillText` for words. `measureText` tells you how
  wide a word will be, which `fitText` uses to cut long names with "...".
- **Blob and File.** `canvas.toBlob` turns the painting into PNG bytes in
  memory. A `File` is a Blob with a name. `navigator.share({ files })` hands it
  to the phone's share sheet; when that's missing, a temporary download link
  does the same job as the backup button.
- **Don't trust a clock blindly.** `workoutMinutes` drops times that are
  missing, backwards, or over 5 hours (a workout left open overnight), so the
  card never says "614 min".
- **Nothing leaves the device by itself.** The picture is made in your
  browser. Only you decide where it goes.

**Files changed**

- `logic.js`: `longDate`, `workoutMinutes`, `shareCardData` (+ 4 tests in `tests.js`).
- `app.js`: `shareRow`, `shareWorkout`, `fitText`, `drawShareCard`; History rows get the button.
- `style.css`: `.share-row`.

**Try it by hand**

1. Open `index.html`, go to Log, finish a workout with a few ticked sets.
2. Scroll to History, open that workout, press **Share card**.
3. On a computer, open the PNG from your downloads and check the numbers match the History row.

**Exercise:** the card shows at most 5 exercises. Change `SHARE_MAX_LINES` to 4
and run `node tests.js`. One test fails: read its message, then fix the test so
it expects 4 lines and 3 more.

## Road to a goal lift (2026-12-11)

**What you see:** under the Progress chart, a "Goal lift" box. Type 100 for bench press and Rep Book says something like "At this pace, around Friday, Jan 8, 2027 (in about 4 weeks). You gain about 2.5 kg a week. It is a rough guess." With too little data, a flat stretch or a goal more than a year away, it says so instead of making up a date.

### New concepts

**A line of best fit ("least squares").** Each workout day becomes a point: x = the day, y = your strongest set as an estimated one-rep max. The best straight line through the points is the one whose misses, squared and added up, are as small as possible. Its slope is `sum((x - meanX)(y - meanY)) / sum((x - meanX)²)`: how many kg you gain per day. Then: days to goal = (goal − where the line is today) ÷ slope. Same maths as the trend line in a lab report.

**Knowing when not to answer.** A line through 2 points always looks perfect, so the app wants 3 workout days spread over 2 weeks. A slope near zero would give a date in the year 3000, so flat lines and anything past a year get words, not a date.

**Storing in one unit.** You type the goal in kg or lb, but it's saved in kg like every other weight, so switching units never changes your goal.

### Files changed
`logic.js` (`strengthHistory`, `goalProjection`, `goalText`, + 3 tests), `storage.js` (`loadGoals`, `saveGoals`), `index.html` (the goal box), `app.js` (`renderGoal` and the form), `style.css`.

### Exercise
Change `GOAL_WINDOW_DAYS` to 28 and run the tests. Which one changes and why? Then think: is a shorter window better for a beginner (fast gains early) or worse (more noise)?

## Task 6.6: card of the day (2026-12-11)

**What it does:** the Learn tab opens on one short card from public guidelines (training, sleep or food), with a link to the page it comes from. A new card each day.

**Concepts**
- **Data in its own file:** the 31 cards live in `data/reading-cards.js`, like the exercises and splits. Changing a card never touches the app's code.
- **Modulo (%) to wrap around:** `cardForDay` counts the days since 2026-01-01 and takes `days % 31`. Day 31 gives 0 again, so the list loops. For a date before the start, `days` is negative and `-1 % 31` is `-1` in JavaScript, so we write `((n % len) + len) % len` to always land between 0 and 30.
- **Sources you can check:** every card says the guideline in plain words and names its source. Health text should always point back to where it came from, so you (or a teacher) can check it and see if it changed.
- **Shown as text:** the card goes in with `textContent`, not `innerHTML`, like every other piece of text in Rep Book.

**Where the cards come from (read on 2026-12-11):**
- Canada's 24-Hour Movement Guidelines for adults 18 to 64: https://csepguidelines.ca/adults-18-64/
- Canada's food guide, healthy eating recommendations: https://food-guide.canada.ca/en/healthy-eating-recommendations/
- WHO physical activity fact sheet: https://www.who.int/news-room/fact-sheets/detail/physical-activity

**Files changed:** `data/reading-cards.js` (new), `logic.js` (`cardForDay`), `tests.js` (2 tests), `index.html` (card and script tag), `app.js` (`renderDailyCard`), `style.css` (`.daily-card`).

**How to test:** `node tests.js` (133 pass). Open `index.html`, go to Learn: the card is at the top. To see tomorrow's card, change your computer's date, or in the console run `cardForDay(READING_CARDS, '2026-12-12')`.

**Exercise:** add a "Next card" button that shows the following card without changing the day (hint: keep an offset number and pass a moved date, or index the list yourself).

## Share a routine by link (extra, 2026-12-11)

**What it does:** each routine has a "Copy link" button. The link has the whole routine packed inside it, after `#routine=`. A friend opens it, sees "Push day: 4 exercises. Add to my routines?", and taps Add. It works with accounts off, because no server is involved.

**Concepts**
- **The hash never reaches a server.** In `https://site/index.html#routine=eyJu...`, the part after `#` is the "hash". The browser keeps it to itself: it asks the server only for `index.html`. So the routine travels from your phone to your friend's phone inside the link, and GitHub Pages never sees it.
- **base64url.** A link can't hold any character: spaces, `{`, `"` and accents get mangled. So we turn the routine into JSON text, then into UTF-8 bytes (`TextEncoder`, so "é" and "ç" become 2 bytes each), then into base64: only letters, digits and two symbols. "url" means we swap `+` and `/` (they mean things in a URL) for `-` and `_`, and drop the `=` padding. Decoding does the same steps backwards.
- **Never trust what comes in.** Anyone can edit a link. So `routineFromHash` caps the length (8000 characters), catches broken base64 or JSON with `try/catch`, and runs the SAME `isValidRoutine` and `routineProblem` checks as a saved or imported routine. If anything fails, you get a calm sentence and nothing is saved.
- **Only the plan travels.** `routineToLink` reuses `publicRoutine` (from task 5.1): name, exercises, sets and reps. No ids, dates, history or weights. Routines have no notes field, so there are no notes to send.
- **`history.replaceState`** changes the address bar without reloading, so after Add or Dismiss the `#routine=...` is gone and a reload doesn't ask again.

**The key line:**
```js
return pageUrl + LINK_PREFIX + toBase64Url(JSON.stringify(publicRoutine(routine)));
```
Read it from the inside out: keep only the plan, turn it into text, make the text link-safe, glue it after the page address.

**Files changed:** `logic.js` (`toBase64Url`, `routineToLink`, `routineFromHash`, `freeName`, `routineFromLink`), `tests.js` (6 tests: 133 → 139), `index.html` (the Add/Dismiss card and the fallback link box), `app.js` ("Copy link" button, `copyRoutineLink`, `checkRoutineLink`, `forgetRoutineLink`).

**How to test:** `node tests.js`. Open `index.html`, copy a starter split, press "Copy link" on a routine, paste the link in a private window: the card appears, Add puts the routine in your list, and the `#routine=` part disappears from the address bar.

**Exercise:** paste a link, then change one letter in the middle of the code and open it. What message do you get, and which line of `routineFromHash` caught it? (Hint: try a few letters; some break the base64, some the JSON, some only the shape check.)

## UI pass (Dec 2026)

A look-and-feel pass, plus one small new button. The rest timer is now the big thing on screen while it runs, it got a −15 s button, and a plate-yellow stripe fills as you tick sets. "Last time" was already shown beside each set (`lastSetText`), so it stayed as it was.

### New concepts
- **Clamping a time.** `adjustRestEnd(endsAtMs, nowMs, deltaSec)` in logic.js moves the moment the rest ends by +15 or −15 seconds, but `Math.max(nowMs, ...)` stops it from going into the past. So −15 s with 10 s left just ends the rest now instead of making a "negative" rest. Both buttons use it.
- **Animating with `transform: scaleX()` instead of `width`.** The yellow stripe's fill is always full width; app.js squashes it with `scaleX(0.33)` for 33%. Browsers can animate transform without redrawing the page, which is smoother than changing width. `transform-origin: left` makes it grow from the left edge.
- **`role="progressbar"` and `aria-valuenow`.** The stripe is a picture, so a screen reader can't "see" it. These attributes let it say "Sets done, 33 percent". `setsDonePercent` rounds down, so it only says 100 when every set is ticked.
- **Motion tokens, reduced motion and `@media (hover: hover)`.** `--dur-fast`, `--dur` and `--ease` in `:root` give every movement the same feel; all motion sits inside `prefers-reduced-motion: no-preference`. The bouncy easings on the tick and the record stamp were replaced with the calm one. Hover colours only apply with a real mouse, so a tapped button on a phone doesn't stay lit.
- **`:has()`.** `body:has(.rest-timer:not([hidden])) main` means "the main part of a page whose timer is showing". It adds bottom room so the bigger timer never hides your last set.

### Files changed
- `logic.js`: `adjustRestEnd`, `setsDonePercent` (exported for tests).
- `tests.js`: 2 tests for them.
- `index.html`: −15 s button in the timer (with the other two in a `.rest-buttons` row), the sets stripe under the workout title.
- `app.js`: −15 s handler, +15 s now uses `adjustRestEnd`, the stripe updates in `updateActiveProgress`.
- `style.css`: motion tokens, big timer panel, sets stripe, hover gating, focus rings on `summary` and links, 44px for the small toggles and summaries.

### Exercise
Change the stripe so it turns `--ok` green when every set is ticked. Hint: in `updateActiveProgress`, toggle a class like `is-complete` on `#sets-stripe` when `percent === 100`, then add one CSS rule for it.

### Landmarks (accessibility check, Dec 2026)
An automated checker (axe) flagged content sitting outside any "landmark". Landmarks are the big regions a screen reader can jump between: header, nav, main, aside, footer, or a section with a label. Everything on the page should live inside one, so nothing gets skipped. Exercise: open the page with your browser's accessibility tree (DevTools, Accessibility panel) and list the landmarks you see.

### Tabs you can drive with the keyboard (Dec 2026)
The tab bar now follows the standard tabs pattern: Tab lands on the open tab only ("roving tabindex": the others have `tabIndex = -1`), then the Left/Right arrows move between tabs and Home/End jump to the first/last. Screen-reader users expect exactly this from anything marked `role="tab"`. Exercise: make the Up/Down arrows do the same as Left/Right.
Follow-up fixes: the tablist wrapper now uses `display: flex` instead of `display: contents` (some screen readers forget the role of a `contents` box), and the rest timer never "drops" keyboard focus: when −15 s disables itself or the panel hides, focus moves to +15 s or back to the open tab.

Follow-up: `scrollIntoView({ behavior: "smooth" })` now goes through `scrollMotion()`, which answers "auto" (an instant jump) when the device asks for reduced motion. Smooth scrolling counts as motion too.

## Bug hunt (Dec 2026)

A search for bugs in `logic.js`, with a failing test written first for each one, then the
smallest fix. Three found.

1. **Fake records after switching to lb.** The weight box shows your saved kg rounded to one
   decimal in your unit: 60 kg shows as "132.3" lb. When you ticked the set, the app read
   "132.3" back and turned it into kg again: 60.01 kg. A tiny bit heavier, so the History said
   "132.3 lb, your heaviest yet (was 132.3 lb)". *Why:* rounding throws information away, so
   converting the rounded number back can't land on the exact start. *Fix:* `typedWeightToKg`
   in logic.js keeps the saved kg when the box still shows exactly what the app put in it; only
   a number you changed is converted. Used for the set boxes and the goal box in app.js.
   Test: "bug hunt: an untouched weight box keeps the saved kg".
2. **Two routines with the same name.** Adding a shared routine whose name is already 40
   characters long gives "...(2)", cut to fit the limit. But `freeName` checked whether the
   UNcut name "...(2)" was taken, which it never is, so adding it a third time gave a second
   identical name. *Fix:* check the cut name. Test: "bug hunt: freeName never gives two
   routines the same long name".
3. **A tampered routine link could bring impossible numbers.** The link check only made sure
   reps and rest ARE numbers, so a hand-edited link with -30 s of rest, 2.5 reps or no sets at
   all was added. *Fix:* `routineFromHash` now holds a link to the editor's own limits (whole
   numbers, at least one set, reps 1 to 100, rest 0 to 600 s). Test: "bug hunt: a link with
   impossible numbers is refused".

Also added tests for typed weights, lb plates surviving the trip to kg, day counts across clock
changes and Feb 29, the 7-day muscle window, newest-first sorting, old saved workouts, the sync
diff and how cloud.js sends deletes (100 ids at a time). 144 tests before, 156 now.

**Try it:** in tests.js, add a line to the first bug-hunt test for 100 kg seen in lb
(`logic.typedWeightToKg(220.5, 100, 'lb')`). Before running it, guess the answer. Then change
220.5 to 220.4 and guess again: why is the answer no longer 100?

## Bug hunt 2: the screens (Dec 2026)

This time the search looked at app.js and storage.js: what happens with double clicks, slow
network answers, full storage and two things happening at once. Three bugs found.

1. **A routine saved during a sync could vanish for good.** When you're logged in, the page
   pulls your account's data (on load, after logging in, or with Sync). The pull waits for the
   server, then wrote the server's list over yours. A routine you saved during that wait wasn't
   in the server's list yet, so it was erased, and because the "snapshot" was also reset, the
   next push didn't know to send it either. Shown with a scratch script that ran storage.js
   with a fake server: the routine was there before the pull and gone after. *Fix:*
   `withPendingChanges` in logic.js lays the changes you made meanwhile on top of the server's
   list, and storage.js schedules a push for them. Test: "bug hunt 2: a routine saved during a
   pull is kept on top of the server list".
2. **The community list could show the wrong posts.** Pressing Top then New (or a fork link,
   then Back) quickly sends two requests. They can answer in either order, and whichever
   answered LAST drew the list, so you could see the forks under no filter, or the Top order
   under the New button. *Fix:* each load takes a ticket from `makeLatestTracker` (logic.js);
   an answer whose ticket isn't the newest is thrown away. Test: "bug hunt 2: an old community
   answer is dropped once a newer request started".
3. **Finish, refused, then Finish again saved the workout twice.** If the browser refused to
   save (storage full), the finished workout had already been added to the list in memory.
   The workout stayed "in progress" as promised, so pressing Finish again added a second copy
   with the same id. *Fix:* build the new list on the side and only keep it once it's saved.
   This one lives in app.js (it needs the page), so there's no test: the comment above the
   fix explains it.

Checked and fine: every text from the network or a backup goes in with `el()` (textContent),
the rest timer clears its interval and its 8-second hide timer, the vote button ignores a
second click while the first is travelling, the Share, Post comment, Join and Send report
buttons are disabled while waiting, and an open comments list ignores an answer for a post
you already closed. 156 tests before, 158 now.

**Try it:** in tests.js, in the first "bug hunt 2" test, delete `b` on this device too (leave
it out of the list given to `diffById`). Before running, guess what `merged` becomes. Which
line of `withPendingChanges` handles it?

## Security review (Dec 2026)

This review read every migration and the code that talks to Supabase (cloud.js, storage.js,
the community parts of app.js, config.js), looking for ways one account could read or change
what it shouldn't. One real hole, now fixed.

**Hidden posts kept their conversation.** When an admin hides a post, the old rules only hid
the post itself. Its comments had their own rule ("not hidden, or yours, or you're an admin"),
which never looked at the post they belong to. So any member who knew the post's id could
still read every reply under it, add new replies and upvote it. Getting the id is easy: a fork
of the hidden post keeps it in `forked_from`, and anyone who saw the post before it was hidden
already has it. The new test proves it: without the fix, "Max can read the comments of a
hidden post" stops the run.

*Fix:* migration `20261219100000_security_review.sql` (a NEW file: old migrations are never
edited, so the history stays honest). Reading a comment, writing a comment and upvoting now
also need `exists (select 1 from community_routines p where p.id = post_id)`.

New concept, **a policy that leans on another table's policy**: inside a policy, a query on
another table still goes through THAT table's Row Level Security. So "does this post exist?"
really asks "does this post exist *for you*?", and the answer is no when the post is hidden
from you. That lets the comment rule reuse the post rule instead of copying it, so the two can
never disagree later.

Files: `supabase/migrations/20261219100000_security_review.sql` (the three new rules),
`supabase/tests/security_review.sql` (7 checks: comments of a hidden post disappear, no new
comments or votes on it, you still see your own comment, the author and admins still see it,
un-hiding brings everything back).

Checked and fine: you can't edit or delete someone else's post or comment, vote twice, vote or
comment in someone else's name, set `hidden` or a count by hand, read other people's votes or
reports, or make yourself admin. The admin functions check `community_is_admin()` first, and
every `security definer` function has `set search_path = ''`. All text from the network goes on
the page with `textContent`.

**Try it:** can Max still REPORT the hidden post? First decide whether that should be allowed
(is it harmful or useful?). Then read the "Members report as themselves" policy in the
moderation migration, guess the answer, and add a `do $$ ... $$` block to
`supabase/tests/security_review.sql` that proves it. Run `tools/supabase-test/run.sh
apps/workout-app` from the repo root to check your guess.

## Map of the code (Dec 2026)

Read the files in this order. Each line says what the file does, then the one function worth reading first.

1. `data/exercises.js`, `data/splits.js`, `data/muscles.js`, `data/reading-cards.js`: plain lists (exercises, ready-made splits, the muscle map, the daily cards). Skim one entry of `exercises.js`.
2. `logic.js`: every rule as pure functions (routines, workouts, records, plates, goals, sync diffs, cleaning community posts). Read `startWorkout` first, then `estimatedMax` and `newRecords`.
3. `config.js`: the Supabase address and public key (empty means "no online accounts").
4. `cloud.js`: the only file that talks to Supabase; every call answers `{ ok, ... }` and never throws. Read `call`.
5. `storage.js`: localStorage first, then a quiet sync to the database in the background. Read `loadList`, then `pushChanges` and `pullFromCloud`.
6. `app.js`: all the screens (routines, live workout, history, progress, community). Read `renderActive` (the workout you're doing) and the rest timer just after it.
7. `index.html`: the tabs and screens; the script tags at the bottom load the files in the order above (Chart.js comes first, from a CDN).
8. `style.css`: the "plate room" look (chalk, black iron, plate yellow). Read the colour tokens at the top.
9. `supabase/migrations/`: the database tables and their security rules, oldest first. Read `20261204200000_workout_tables.sql` (Row Level Security).
10. `tests.js` and `supabase/tests/`: checks for logic.js, and SQL tests that prove one account can't read or change another's rows. Read `supabase/tests/rls.sql`.

## Bug hunt 3: data and time (Dec 2026)

This hunt asked three things: does a backup or a link give back exactly the same data, does the app hold up after a year of workouts, and does the page notice that time passed? Two bugs found.

1. **"(copy)" could cut an emoji in half, and that routine could never sync.** Routine names can be 40 characters. "Make a copy" cuts the name to fit " (copy)", and "(2)" does the same when a shared routine's name is taken. JavaScript counts most emoji as 2 characters, so a cut between them kept only the first half: a broken box on screen. Worse, the database refuses that text ("Unicode low surrogate must follow a high surrogate": checked on a real PostgreSQL), so every push of that routine would fail. *Fix:* `cutText` in logic.js drops a lone first half after cutting. Test: "bug hunt 3: "(copy)" and "(2)" never cut an emoji in half".
2. **A page left open kept yesterday's date.** The muscle map, History ("Today", "Yesterday") and the reading card were only redrawn when you did something. Left open overnight, the map still counted a workout from 7 days ago as "this week". *Fix:* `app.js` checks once a minute (and when you come back to the tab) whether the date changed, and then redraws those three parts. Not the workout in progress, so a weight you're typing at midnight isn't wiped. Test (the rule the redraw relies on): "bug hunt 3: the muscle week rolls forward with the date".

**Checked and fine (now with tests):** export then import gives back routines, workouts and settings unchanged; a copied routine keeps its exact name through a share link; an old workout with no `targetReps`, `startedAt` or `finishedAt` loads, gives no hint and no "NaN min"; an empty account gives empty lists and zeros. Measured: a year of workouts (200 workouts, 4,800 sets) is a 0.37 MB backup, and the slowest thing, `recordsByWorkout`, takes about 8 ms. It grows with the square of the number of workouts (about 365 ms at 1,300 workouts, several years of daily training), so it's fine for now but would be the first thing to speed up one day. 158 tests before, 165 now.

**Concept: O(n²).** `recordsByWorkout` compares each workout with every workout before it. Double the workouts and it does about four times the work. That's called "O of n squared". It's fine while n is small; measure before rewriting it.

**Try it yourself.** In node, run `require('./logic.js').cutText('ab\u{1F4AA}', 3)`. How many characters does it return, and why not 3? Then try a limit of 4.

## Bug hunt 4: fuzzing (Dec 2026)

**What fuzzing is.** A small program throws thousands of random or broken inputs at a function (emoji halves, null characters, `Infinity`, made-up JSON, very long text) and checks that it never crashes and that every answer is still valid. `mulberry32` makes the random numbers from a "seed": the same seed always gives the same numbers, so a failure can be repeated.

Fuzzed: `parseWeight`, `parseWholeNumber`, `routineFromHash` (random text, random base64, random JSON, and real links with one part broken), `readBackup`, `searchExercises`, and the community clean-ups (`cleanPost`, `cleanComment`, `cleanReport`). No crashes, no `NaN`, nothing slow on 10,000 characters.

**Bug 1: a routine link could carry a "muscle" that isn't text.** The link checks made sure reps and rest were sensible numbers, but never looked at `muscle`. The editor shows it with `String(muscle)`, and `String()` of `{"toString":1}` throws ("Cannot convert object to primitive value"), so opening that routine in the editor crashed. Fix: `routineFromHash` now also refuses a link whose muscle isn't text. Test: "bug hunt 4: a routine link whose muscle is not text is refused".

**Bug 2: a backup listing the same id twice added it twice.** `mergeById` only compared the file's ids with the ones already here, not with each other, so two routines with one id both got in, and Edit or Delete could act on the wrong one. Fix: each id is remembered as soon as it's added, so the first one wins. Test: "bug hunt 4: importing a backup that lists the same id twice adds it once".

Also added: a link round trip with accents and emoji (decode(encode(x)) gives x back), a seeded fuzz test and a speed test. 165 tests before, 170 now.

**Try it yourself.** In tests.js, use `linkFor` to make a link whose exercise `name` is 5,000 letters long. Does `routineFromHash` accept it? Should it? (Look at how `cleanPost` limits names to 80.)

## Accessibility pass 2 (Dec 2026)

axe already passed. This pass reads every screen as a keyboard and screen-reader user would.

- **Focus no longer falls to the top of the page.** Many buttons hide or get redrawn once pressed: Delete/Keep it on a routine, Make a copy, Start (it switches tab), Finish, Discard, Close on the records card, Hide, Add/Dismiss on a shared link, Save/Cancel in the editor, every button in Community. Each now sends the focus somewhere sensible: the same button on the redrawn card, the next routine (`neighbourAfterRemoval`), or a heading. Community remembers which button had focus before each redraw and finds its twin after (`rememberFocus` / `restoreFocus`, with `attributeSelector` from logic.js to build the selector).
- **Up/Down in the editor** at the top or bottom: that button turns disabled and can't hold focus, so the focus moves to the row's other arrow.
- **The rest timer talks once, not every second.** The digits stay silent; a hidden `#announcer` says "Rest 1:30.", "1:45 left." after ±15 s, and "Rest done." When the panel hides, focus goes back to the set you ticked.
- **Errors point at their box.** New `routineCheck`, `publishCheck`, `commentCheck` (logic.js) and `credentialsProblemField` (cloud.js) say WHICH box is wrong; the page marks it (`aria-invalid` + `aria-describedby`) and puts the cursor there. A refused tick or Finish goes to the wrong box or the first tick.
- **Announcements:** search results count (once typing pauses), routine saved/deleted/copied, comment posted/deleted, shared, joined. Comment errors were in a line rebuilt on every redraw (often not read), so they go through the announcer too.
- `.form-message:empty` was `display: none`, which removes a live region from the accessibility tree; its first message was often never read. It is now moved out of sight instead.
- "Saved to your routines" and "Reported" use `aria-disabled` instead of `disabled`, so the button keeps the focus you pressed it with. Escape backs out of Discard, Unshare and the report form.

**Concept: one announcer.** A live region (`role="status"`) is read when its text changes. If the element itself is thrown away and rebuilt with the text already in it, many screen readers say nothing. One permanent, invisible `#announcer` that only ever changes its text is the reliable way.

**Try it yourself.** Start a workout, tick a set, and press +15 s with the keyboard. Then open app.js, find `announce(formatSeconds(...) + ' left.')`, and change it to also say which exercise you're resting for. Where can you find that name?

### Review fixes

- **Routine links with no muscle work again.** `routineFromHash` turned away a whole link when a muscle wasn't text; imported routines may have none. Now, like `routineFromPost`, anything that isn't text becomes `''` (still no crash from `{"toString":1}`).
- **Escape in the community list** only cancels "Stop sharing?" or a report form when you press it inside them, so Escape in a comment box no longer throws away a report draft.
- **Closing the routine editor cancels the pending "N exercises found"** (`clearTimeout`), so it isn't read after the editor is gone.

## Three logging fixes (Dec 2026)

1. **Delete a workout from History.** Open a workout, **Delete**, then "Keep it" or "Delete" (Escape keeps it). Before, a workout logged by mistake stayed in your chart and records for good. If you're logged in, it is deleted from your account too (`diffById` already sent deletes).
2. **The weight carries down.** Type 20 in set 1 and the next sets become 20 as well, so three ticks no longer save 20, 0, 0. A set that is ticked, or that already has its own weight, is left alone.
3. **Your own exercises.** When the list has no exercise with exactly the name you typed, a button under the results offers **Add "leg extension"**. It works in links, backups, sync, history and the chart. It isn't on the muscle map, because the app can't know which muscles it trains.

**Concept: an id made from the name.** Other ids here are random. A custom exercise's id is its name, tidied up (`custom-leg-extension`), because the id is what links this week's sets to last week's. Type the same name in another routine and the history follows. The price: "Leg ext" and "Leg extension" are two different exercises.

**Files:** `logic.js` (`customExercise`, `canAddCustom`, `carryWeight`), `app.js` (`renderSearchResults`, `readSetRow`, `askDeleteWorkout`, `keepWorkout`, `deleteWorkout`), `index.html`, `style.css`, `tests.js` (4 tests: 176 before, 180 now). No database change: the tables store the whole routine or workout as JSON and don't check exercise names.

**Try it yourself.** In tests.js, add a set list 60, 60, 80 to the `carryWeight` test and change set 1 to 65. Which sets do you expect to follow? Run it, then decide: should the 80 become 85?

## Design review fixes (Dec 2026)

1. **Rows that open now show it.** "How it works", "What's inside", "Plate math", "Delete my account" and every History row are `<details>` boxes, but nothing said so: they looked like headings. Each now ends with a **+** (closed) or **−** (open).
2. **A smaller rest timer.** It was a quarter of the screen and sat on the next set you wanted to fill in. Digits and buttons are about a third smaller (buttons still 44px), and on a computer it is exactly as wide as the cards.
3. **Wording and defaults in Log.**
   - Progress opens on the first exercise that has a chart, not on "Dead bug" (bodyweight, so an empty chart).
   - "Plank (seconds)" is written in seconds: "30 s", not "30 reps", in History, "Last:", records and the share card (`isTimed` and `formatSet` in logic.js).
   - With no routine, the Log tab now has a **Go to Routines** button under its note.
   - A missing full stop in one reading card.
4. **Two small ones.** A gap between "Nothing matches" and the Add button. With accounts switched off, Community no longer shows Refresh, Top and New, which did nothing.
5. **Seconds all the way.** For "Plank (seconds)" the workout screen's column says **Sec**, the routine editor's box says **Seconds**, a screen reader hears "set 1 seconds", and the hint says "try a few more seconds per set" (`progressionText` now takes the exercise's name).
6. **"kg moved" skips held exercises.** `workoutSummary` added weight × reps for every set, so a 10 kg plank held 30 seconds counted as 300 kg moved. Timed exercises still count as sets done, but add nothing to the total. Only the number shown changes; saved workouts are untouched.
7. **Progress remembers only what you pick.** The exercise list used to keep whatever was selected, including the app's own first guess. Now a variable (`progressChoice`) is set only in the list's `change` event, which fires when YOU change it. Until then the app works out its default again on every redraw.

**Concept: why `<summary>` lost its triangle.** The triangle is drawn because a summary is a "list item" (`display: list-item`). Give it `display: flex` or `grid` and it stops being one, so the triangle goes. `::after` adds a made-up last child to an element from CSS, here the + sign; `content: '+' / ''` gives it an empty spoken text, so a screen reader says only "collapsed" or "expanded".

**Files:** `logic.js` (`isTimed`, `formatSet`, `lastSetText`, `recordText`, `shareCardData`, `workoutSummary`, `progressionText`), `app.js` (`renderProgress` and `progressChoice`, `renderDraft`, `renderActive`, `renderHints`, the Go to Routines button, `loadAndShowCommunity`, two `formatSet` calls), `index.html`, `style.css`, `data/reading-cards.js`, `tests.js` (3 tests: 180 before, 183 now). No change to saved data.

**Try it yourself.** Make your own exercise called "Wall sit (seconds)", log a set, and look at History. Why does it show seconds without any other change? Then write a test for `isTimed('Wall sit (Seconds)')` (capital S): what should it answer?

## Task 6.3, first half: food diary (2027-01-02)

**What we built.** A Food tab. Each day has four meals. "Add food" opens a picker: favourites first, then what you logged most recently, then the rest. "New food" is a form in the same order as a Canadian Nutrition Facts label: you copy the numbers once, then it's one tap forever. The arrows at the top go back to other days. Portions can be 0.5 or 1,5.

**What's missing.** The plan wants a search in the Canadian Nutrient File (Health Canada's table of thousands of foods). That file couldn't be downloaded from here, and made-up numbers would be worse than none. When the file is added, its foods only need the same shape as yours to show up in the same picker.

**Concept: "unknown" is not zero.** If a label doesn't mention iron, the food has no `iron` at all in its data, instead of `iron: 0`. The day's total then shows `1.3+ mg`, which means "at least 1.3". Saving 0 would look exact and be wrong.

```js
if (value === null) continue; // not on the label: leave it out
```

**Concept: a snapshot.** A diary line copies the food's numbers instead of pointing at the food:

```js
nutrients: { ...food.nutrients }
```

`{ ...x }` makes a new object with the same contents. So if you fix a typo in the food next month, or delete it, last week's diary doesn't change. The downside: a typo you fix is not fixed in the past lines.

**Files:** `food.js` (new: the whole Food tab), `logic.js` ("Food diary": reading the form, totals, search), `storage.js` (`loadFood`, `saveFood`), `app.js` (backup file, new day), `index.html`, `style.css` (also: smaller tab words so five tabs fit), `tests.js` (6 new tests).

**Decisions.** The diary stays on the device, even when you're logged in, because syncing it needs a new database table. It is in the backup file.

**Exercise.** Add `sodium` to `NUTRIENTS` in logic.js. How many other lines do you have to change for it to show up in the form and in the totals?

**Quiz.** 1. You log a yogurt, then change its calories from 120 to 130. What does yesterday's total say? 2. Why does `parseAmount` give `null` for an empty box and `NaN` for "abc"?

**Answers.** 1. Still 120: the line has its own copy. 2. They need different reactions: empty is fine (skip it), "abc" is a mistake to point out.

## Task 6.4: nutrient guides (2027-01-02)

**What we built.** The top card of the Food tab shows calories as a plain number, then five bars: fibre, protein, potassium, calcium, iron. A full bar is one day's reference amount from Health Canada. Past it, the bar just stays full: no red, no warning.

**Where the numbers come from** (both read on 2027-01-02): the [table of daily values](https://www.canada.ca/en/health-canada/services/technical-documents-labelling-requirements/table-daily-values/nutrition-labelling.html) for ages 4 and up: fibre 28 g, potassium 3400 mg, calcium 1300 mg, iron 18 mg. Protein isn't in that table, so it uses 56 g from the [reference intakes](https://www.canada.ca/en/health-canada/services/food-nutrition/healthy-eating/dietary-reference-intakes/tables/reference-values-macronutrients.html), the highest of the recommended amounts (46 to 56 g a day from age 14).

**Concept: capping with Math.min.**

```js
return Math.min(100, (amount / guide) * 100);
```

`Math.min` gives the smaller of two numbers, so 90 g of fibre gives 100 and not 321. Without it, the yellow would run out of its track and off the card.

**Files:** `logic.js` (`guide` in `NUTRIENTS`, `guidePercent`), `food.js` (`renderFoodTotals`), `index.html`, `style.css`, `tests.js` (1 new test).

**Decisions.** One guide for everybody instead of asking your age, sex and weight: less to fill in, a bit less exact. Sodium is left out because it's a "stay under" number, and a bar that fills up would say the opposite.

**Exercise.** The bars share their look with the muscle map (`muscle-bar`, `muscle-fill`). Find the one CSS line that makes these yellow, and try `var(--ok)` instead.

**Quiz.** 1. What does `guidePercent(5, 20)` give? 2. Why don't calories have a `guide`?

**Answers.** 1. 25. 2. The app never sets a calorie target: it shows the number and stops there.

## Task 6.5: copy a meal, save a recipe (2027-01-02)

**What we built.** An empty meal now offers **Same as yesterday** (or "Same as Dec 30" if you skipped a few days). A meal with two foods or more offers **Save as recipe**: give it a name, and it shows at the top of "Add food". Tapping it logs all its foods at once. Portions works on recipes too: 0.5 logs half of everything.

**Concept: one function, two features.** Copying yesterday's breakfast and adding a recipe are the same job: take some lines, give them a new id, a new day and a new meal. So both use `copyToMeal`:

```js
copyToMeal(previousMeal(food.entries, foodDay, mealId), 1, foodDay, mealId, ...)  // same as yesterday
copyToMeal(recipe.items, servings, foodDay, foodMeal, ...)                          // a recipe
```

**Concept: taking an object apart.** `({ foodId, name, portion, servings, nutrients }) => ...` picks those five things out of a diary line and ignores the rest (id, date, meal). It's called destructuring.

**Files:** `logic.js` (`previousMeal`, `recipeItems`, `copyToMeal`, `isValidRecipe`), `food.js`, `storage.js`, `index.html`, `style.css`, `tests.js` (3 new tests).

**Decisions.** The copy button only shows on an empty meal, so tapping twice can't log it twice. A recipe can't be edited: delete it and save the meal again.

**Exercise.** Make "Save as recipe" show for a meal with a single food too. It's one number in `renderFoodDay`.

**Quiz.** 1. You save a recipe, then delete one of its foods from your food list. Does the recipe still work? 2. Why does `copyToMeal` need new ids?

**Answers.** 1. Yes: it keeps its own copy of the numbers, like a diary line. 2. Remove looks up a line by its id. With the same id on two days, it would remove both.

### Review fixes (2027-01-02)

Someone else read the food diary and tried to break it. Fixed:

- **Left open overnight**, the picker logged breakfast on yesterday. It now follows the new day, and its title says the day when it isn't today ("Lunch · Yesterday").
- **Two tabs open:** the last one to save erased the other's food. Now a tab reloads the diary when another tab saves.
- "Oats added." was off the screen in a long list; it now sticks to the top.
- Copying 0.125 portion gave 0.13. Copies stay exact now.
- Removing a food from one meal wiped a recipe name being typed in another.
- A backup now takes what's on screen, even if the browser couldn't save it.

**Concept: the `storage` event.** Each tab loads the diary once and keeps it in memory, so two tabs are like two people editing their own photocopy. When one tab writes to localStorage, the browser sends a `storage` event to all the others (never to itself), and they fetch a fresh copy.

## Extra: your own protein guide (2027-01-02)

**What we built.** Settings (Log tab) has a "Protein guide" box. Type 110 and the protein bar fills up at 110 g. Empty it and it goes back to 56 g.

**Concept: spreading the old settings.** Changing kg to lb used to write `{ unit: 'lb' }`, a brand-new settings object. With a second setting, that would have erased your protein number every time. So now:

```js
cleanSettings({ ...state.settings, unit: radio.value })
```

`...state.settings` copies everything that was there, then `unit` replaces just that one value. The order matters: what comes last wins.

**Files:** `logic.js` (`cleanSettings`, `isProteinGuide`, `guideFor`), `app.js`, `food.js`, `index.html`, `tests.js` (1 new test).

**Quiz.** What would `{ unit: 'lb', ...state.settings }` do when the saved unit is kg? **Answer.** It stays in kg: the saved unit comes last and wins.

## Extra: fix a saved workout (2027-01-02)

**What we built.** Open a workout in History and tap **Edit**. Each set you did becomes two boxes, and the date can change too. Emptying the reps removes that set. Before, a typo like 800 instead of 80 stayed in your chart and records unless you deleted the whole workout.

**Concept: change a copy, then swap it in.** `fixWorkout` starts with `deepCopy(workout)` and edits the copy. If box 7 has a typo, the function stops halfway and the saved workout hasn't moved. Records, chart and "last time" are worked out from the saved workouts each time, so they fix themselves.

**Files:** `logic.js` (`fixWorkout`), `app.js` ("Fix a workout in History"), `style.css`, `tests.js` (3 new tests).

**Exercise.** Right now a set you skipped can't be added back. Which line in `openWorkoutForm` leaves those sets out?

**Quiz.** Why does `fixWorkout` get today's date as an input instead of asking the computer? **Answer.** So a test can pick any "today" and always get the same answer.

## Extra: change the plan during a workout (2027-01-02)

**What we built.** **+ Set** under each exercise, and **Add an exercise** at the bottom of a workout in progress, for the day the machine is taken. Both only change today's workout: the routine stays as you wrote it.

**Concept: a function that receives a function.** Adding a set and adding an exercise need the same three steps around them: read the boxes you typed in, save, redraw. So `changeActive` does those, and you hand it the one step that differs:

```js
changeActive((exercises) => exercises.push(extraExercise(exercise, state.workouts)));
```

`(exercises) => ...` is a small function without a name. `changeActive` calls it at the right moment, like `addEventListener` calls yours when a click happens.

**Files:** `logic.js` (`extraSet`, `extraExercise`), `app.js` (the exercise search is now shared with the routine editor: `drawExerciseResults`), `index.html`, `tests.js` (2 new tests).

**Quiz.** Why read the boxes before redrawing? **Answer.** A redraw builds new boxes from `state.active`. Anything typed but not read yet would vanish.

## Extra: change a portion, see the week (2027-01-02)

**What we built.** The number of portions in a diary line is now a box: change 1 to 2 and the totals follow. The top card has a **Day / Week** switch. Week shows your average day over the last 7.

**Concept: what do you divide by?** An average is a sum divided by a count, and the count is the part people get wrong. If you logged 3 days out of 7, dividing by 7 treats the 4 empty days as days without eating. So `weekAverage` counts only the days with something in them:

```js
const days = new Set(week.map((entry) => entry.date)).size;
```

A `Set` is a list that refuses duplicates. Put in every line's date, and its size is the number of different days.

**Files:** `logic.js` (`weekAverage`), `food.js`, `index.html`, `style.css`, `tests.js` (1 new test).

**Decision.** A day where you only logged breakfast still counts as a full day, so it pulls the average down. The app can't know you skipped writing the rest.

**Quiz.** What does `new Set(['a', 'b', 'a']).size` give? **Answer.** 2.

## Extra: two columns on a laptop (2027-01-02)

**What we built.** From 1000px wide, the Log and Food tabs use two columns, and routines sit side by side. On a phone nothing changed.

**Concept: mobile first.** The normal CSS rules are for a phone. Bigger screens get extra rules inside `@media (min-width: 1000px) { ... }`. A browser under that width skips the whole block, so this change can't break the phone version.

**Files:** `style.css` (the last block), `index.html` (two `<div class="column">` around the Log cards).

**Exercise.** In the browser, press F12, make the window narrower and narrower, and find the exact width where it changes. Then try 800px instead.

## Break-it session (2027-01-02)

Two reviewers used the whole app at phone size and tried to break it. The ones worth knowing, all fixed:

- **Two tabs erased each other's workouts and routines**, like the food diary did. `onOtherTab` (storage.js) now covers every kind of data.
- **Full storage was silent during a workout.** Now it says so at the first tick, not once it's too late. A food that can't be saved isn't shown as logged.
- **Finish ignored a typo.** "8o" in a ticked set saved the old number. Now the cursor goes to the box and nothing is saved until it's fixed.
- **Finish could miss your tap.** The message above it appeared or vanished in the middle of the tap and moved the button. The message is under the buttons now.
- **"1,000" mg was saved as 1**, because a comma is a decimal here (1,5). It is refused now, and the message says to type 1000.
- **Backups:** big ones are accepted, kg/lb and the protein guide come back on a new device, and a failed load says it failed.
- **The same exercise twice in a routine** is refused: "last time" and the chart only ever saw the first one.

**Concept: looks like a date, isn't one.** `/^\d{4}-\d{2}-\d{2}$/` checks the shape, so 2026-02-31 passes. `isRealDate` converts the text to a date and back. The computer reads February 31 as March 3, so the text that comes back is different, and that gives it away.

**Exercise.** Open the app in two windows side by side, start a workout in one and watch the other. Then comment out the `onOtherTab(...)` block at the end of app.js and try again.
