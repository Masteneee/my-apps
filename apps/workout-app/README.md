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
| `data/exercises.js` | the exercise list (32 exercises) |
| `data/splits.js` | starter routines |
| `LEARNING.md` | study notes, one section per task |

See `PLAN.md` for what's built and what's next.
