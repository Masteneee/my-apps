# Quadrillé (puzzle grids)

## Why
A phone-first editor for crossword-style grids: boxes with letters, numbers,
colours and black blocks. It's also a learning project: I'm a beginner.

## What
- Plain HTML, CSS and JavaScript. No frameworks, no build step, no npm packages
  unless PLAN.md says so. It must work by opening `index.html` directly.
- Files:
  - `index.html` page structure
  - `style.css` all styling (the "puzzle page" look: newsprint, ink, pen blue)
  - `logic.js` pure functions only (grid, numbering, cursor moves, cleaning saved data). No DOM, no storage.
  - `storage.js` the ONLY file that reads or writes saved data (localStorage)
  - `app.js` the page: drawing the grid, taps, typing, tools
  - `tests.js` tests for logic.js using Node's built-in `assert`
  - `LEARNING.md` my study notes (add to it every session)
- Logic functions never change the grid they get: they return a new one.
- Colours are saved by name (`sun`, `mint`...), never as raw CSS.
- Text from a box is shown with `textContent`, never `innerHTML`.

## How
- Run tests: `node tests.js` (must pass before you finish a task).
- One unchecked task from PLAN.md per session. Never start the next stage on your own.
- Explain the plan in 3 to 6 bullets before coding. Small changes, clear names,
  short comments that say why.

## End of every session
1. Tick the task in PLAN.md.
2. Add a section to LEARNING.md: the new concept in plain words, which files
   changed, and one small exercise to try.
