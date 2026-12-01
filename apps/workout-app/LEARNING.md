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
