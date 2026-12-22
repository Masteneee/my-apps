# Car Check

## Why
Tells me in one screen whether a used car ad is a real deal, and what the car
costs me the first year in Quebec (taxes, plates, insurance, gas, upkeep).
Learning project: plain JavaScript, money math in cents, tests.

## What
- Plain HTML, CSS and JavaScript. No frameworks, no build step, no npm packages.
- Files:
  - `index.html` page structure
  - `style.css` all styling (its own look: a windshield "À VENDRE" sign; every colour is a token at the top)
  - `app.js` UI: reads the form, shows results, the shortlist
  - `logic.js` pure functions only (median, taxes, costs, flags). No DOM, no localStorage.
  - `storage.js` the ONLY file that touches localStorage
  - `tests.js` tests for logic.js with Node's built-in `assert`
  - `LEARNING.md` my study notes
- Money is stored in cents as integers.
- Must work by opening `index.html` directly, with no server, and send nothing anywhere.
- No scraping of Marketplace or AutoTrader: comparable prices are pasted by hand.

## How
- Run tests: `node tests.js` (must pass before finishing a task)
- One unchecked stage from PLAN.md per session. Never start the next one.
- Quebec numbers (tax rates, registration, RDPRM fee) live at the top of logic.js
  with the date they were checked. Re-check them before trusting them in a new year.
