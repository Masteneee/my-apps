# Workout App Plan

> **Colours:** use the shared navy-ink palette in `design/theme.css` (white + navy in light mode, black + navy in dark mode). Copy its variables into this app's stylesheet when styling starts.

One task = one Claude Code session. Do them in order. Each task ends with
working code, passing tests (`node tests.js`), an updated LEARNING.md and a commit.

How to start a session: "Read CLAUDE.md and PLAN.md. Do the next unchecked task only."

---

## Phase 0: Setup

- [x] **0.1 Project skeleton.** Create index.html, style.css, app.js, logic.js,
  storage.js, data/splits.js, tests.js and LEARNING.md. The page has three empty
  tabs: Routines, Log, Learn. tests.js runs one trivial test.

## Phase 1: Routine builder

- [x] **1.1 Exercise list.** A starter list of about 30 common exercises in
  data/exercises.js (name, muscle group, equipment). Searchable by name.
- [x] **1.2 Create a routine.** Name it, add exercises, set sets, reps and rest time
  per exercise. Save through storage.js. Explain nested data (a routine holds
  exercises, an exercise holds sets) in LEARNING.md.
- [x] **1.3 Edit, reorder, delete.** Change a routine, move exercises up or down,
  delete with a confirm step.
- [x] **1.4 Fork.** "Make a copy" creates a new routine with "forkedFrom" set to the
  original's id and name. Show "Forked from X" on the copy. Test the copy logic
  (the copy must not change when the original changes).
- [x] **1.5 Phone-friendly layout.** Big tap targets, one column, works one-handed.

## Phase 2: Log workouts

- [x] **2.1 Start a workout.** Pick a routine, then log weight and reps for each set,
  ticking sets as done. Save the finished workout with a date.
- [x] **2.2 Last time.** Next to each set, show what I did last time for that
  exercise. Logic in logic.js with tests.
- [x] **2.3 Rest timer.** Starts automatically when a set is ticked, using the
  routine's rest time. Explain setInterval in LEARNING.md.
- [x] **2.4 History and progress.** A history list, and a chart per exercise of best
  weight over time (Chart.js from a CDN).
- [x] **2.5 Export and import.** Download all data as JSON and load it back.

## Phase 3: Beginner layer

- [x] **3.1 Starter splits.** In data/splits.js, 4 original starter routines:
  full body (3 days), upper/lower (4 days), push/pull/legs (3 or 6 days),
  and a no-equipment home routine. One tap to copy any into my routines (a fork).
- [x] **3.2 Why this split.** Each split gets a short card: who it's for, days per
  week, how long a session takes, how to progress. Max 100 words, plain language.
- [x] **3.3 Progression hints.** If I hit all target reps two sessions in a row,
  suggest a small weight increase. Neutral wording. Tested in logic.js.
- [x] **3.4 Learn tab.** 6 short cards: progressive overload, sets and reps, rest
  days, warm-up, form over weight, sleep and food basics. No calorie targets.

## Phase 4: Accounts and an online database

- [x] **4.0 Choose a backend.** Compare Supabase and Firebase for this app in
  LEARNING.md: free tier, how login works, how to keep users from editing each
  other's data, and what changes in storage.js. Recommend one and STOP. I will
  choose and create the account myself before 4.1.
- [x] **4.1 Sign up and log in.** Email login. Logged-out users still see the app.
- [x] **4.2 Move data online.** storage.js saves routines and workouts to the
  database for logged-in users. Offer to upload existing local data once.
- [x] **4.3 Security rules.** Users can only read and edit their own private data.
  Explain the rules in LEARNING.md and test them.

## Phase 5: The community

- [x] **5.1 Publish a routine.** Make a routine public with a title and description.
  A "Community" tab lists public routines.
- [x] **5.2 Upvotes and sorting.** One upvote per user per routine. Sort by Top and New.
- [x] **5.3 Comments.** Comment on a public routine. Delete your own comments.
- [x] **5.4 Public forks.** Copying a public routine records the lineage. Show
  "forked from X" and "12 forks", with a link to the forks.
- [x] **5.5 Moderation.** Report button, and an admin view for me to hide posts.
  Community is 18+ at first; explain why in LEARNING.md.
- [x] **Extra (marathon, Dec 11): share a routine by link.** A "Copy link" button on
  each routine packs it into the link (`#routine=...`), so a friend opens it and adds
  it in one tap. No account or server needed. See LEARNING.md.

- [x] **Extras (marathon, Dec 11), already built but not tasks above:** personal records and
  a plate calculator, a share card picture of a workout, "road to a goal lift", "Three things
  to start", and Delete my account. Each has its own section in LEARNING.md.

## Phase 6: The must-haves (approved 2026-12-04)

See the research report for reasons and sources: https://claude.ai/artifact/TAAdBXL2sUujkyVNCUc5EH (approved by Mastene on 2026-12-04). One stage at a time, in this order.
Nutrition defaults (proposed by Claude, not yet confirmed by Mastene): nutrients first, calories visible but never a red "over the limit" alarm, no streaks on food logging. Navy-ink theme.

- [x] **6.1 Muscle map (M).** *(Done 2026-12-10, with our own SVG drawing instead of body-highlighter: see LEARNING.md.)* A body drawing (body-highlighter, MIT licence, plain JS) coloured by sets done this week per muscle, with a 10-sets guide line. Each exercise gets primary and secondary muscles.
- [x] **6.2 Recently worked shading (S).** *(Done 2026-12-10.)* Muscles you trained recently are shaded, fading over about 6 days. Labelled as an estimate, not a recovery measurement.
- [ ] **6.3 Food diary (L).** *(Half done 2027-01-02: the Food tab works with foods you type in from their label, by meal, with recent and favourite foods. Left: the built-in Canadian Nutrient File search, which needs Health Canada's download.)* Search foods from the Canadian Nutrient File (bundled with the app, French names included) and log them by meal, with recent and favourite foods.
- [x] **6.4 Nutrient targets (M).** *(Done 2027-01-02.)* Calm bars for protein, fibre, calcium, iron and the others, compared with public guidelines.
- [x] **6.5 Copy a meal, save a recipe (S).** *(Done 2027-01-02.)* Copy yesterday's breakfast to today; save a group of foods as a recipe.
- [x] **6.6 Daily reading card (M).** *(Done 2026-12-11: 31 cards in data/reading-cards.js, written from three pages checked that day; see LEARNING.md.)* About 30 short cards from public guidelines (training, sleep, food), one a day, each with a source link.

- [x] **Extras (2027-01-02):** your own protein guide, edit a saved workout, add a set or an exercise
  during a workout, change portions and see a week average in Food, two columns on a laptop.
  Each has its own section in LEARNING.md.

## Later (not now)

- AI helper with the Claude API ("adapt this routine to 3 days"). Needs a small
  server to hide the API key and a Console account with paid API credits.
