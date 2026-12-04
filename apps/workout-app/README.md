# Rep Book (workout-app)

A small workout web app for beginners: build routines, log workouts, and learn
why a split works. Plain HTML, CSS and JavaScript, no build step.

## Run it
Open `index.html` in a browser. That's it (it works straight from the file).

## Test it
```
node tests.js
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
| `data/exercises.js` | the exercise list (32 exercises) |
| `data/splits.js` | starter routines |
| `LEARNING.md` | study notes, one section per task |

See `PLAN.md` for what's built and what's next.

## Status
Phases 0 to 3 are built: routines (create, edit, reorder, copy), workout
logging with last-time numbers and a rest timer, history and a progress chart,
backups, starter splits, progression hints and the Learn tab. Phase 4 is in
progress: optional email accounts (4.1) that save your routines and
workouts online and sync them between devices (4.2). Accounts stay off until `config.js` is
filled in (see the root `SETUP-NEEDED.md`).
