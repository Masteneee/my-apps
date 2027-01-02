# Rep Book (workout-app)

A small workout web app for beginners: build routines, log workouts, and learn
why a split works. Plain HTML, CSS and JavaScript, no build step.

## Run it
Open `index.html` in a browser. That's it (it works straight from the file).

## Test it
```
node tests.js        # from inside apps/workout-app: the logic and cloud.js checks
# the database security rules (needs PostgreSQL installed), from the repo root:
tools/supabase-test/run.sh apps/workout-app
```

## Files
| File | Job |
|---|---|
| `index.html` | page structure |
| `style.css` | all styling (navy-ink palette from `design/theme.css`) |
| `app.js` | forms, buttons, showing things |
| `logic.js` | pure functions (math, copying, checks), tested in `tests.js` |
| `storage.js` | the only file that saves or loads data |
| `config.js` | your Supabase project URL and anon key (empty = accounts off) |
| `cloud.js` | the requests to Supabase, only called by `storage.js` |
| `food.js` | the Food tab: diary, food picker, label form |
| `data/exercises.js` | the exercise list (32 exercises) |
| `data/splits.js` | starter routines |
| `data/muscles.js` | the muscles on the body map and how to draw them |
| `data/reading-cards.js` | the 31 daily reading cards, each with its source |
| `LEARNING.md` | study notes, one section per task |

See `PLAN.md` for what's built and what's next.

## Status
Phases 0 to 4 are built: routines (create, edit, reorder, copy), workout
logging with last-time numbers and a rest timer, history and a progress chart,
backups, starter splits, progression hints, the Learn tab, and optional email
accounts that sync routines and workouts between devices, with security rules
tested on a real database. Accounts stay off until `config.js` is filled in
(see `docs/SETUP-NEEDED.md`). Phase 5 (community) is built: with an
account and after confirming you're 18 or older, you can share a routine,
browse (Top or New), upvote, comment, save a copy, see its forks and report
anything; admins hide what breaks the rules.

Phase 6 so far: the muscle map (sets this week, or how recently), a daily
reading card, plus personal records, a plate calculator, a share card picture
and a rough date for a goal lift. The Food tab is a diary for foods you
type in from their label, with calm nutrient bars, a week average, copying a meal and recipes.
Still to do: the built-in food list (Canadian Nutrient File, second half of 6.3).

Share without an account: "Copy link" on a routine copies a link with the
routine packed inside it. A friend opens it and taps Add. No server involved.
