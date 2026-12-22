# Sim Kit

## Why
Makes short, correct physics clips for the "Have you ever wondered" Shorts
channel: a real simulation on a vertical 1080 x 1920 canvas, recorded to a
video file, with the English voiceover added later in the editor.
Learning project: plain JavaScript, numerical integration, tests against
textbook answers. The physics must be right, because the videos teach it.

## What
- Plain HTML, CSS and JavaScript. No frameworks, no build step, no npm packages.
- Files:
  - `index.html` page structure
  - `style.css` page styling (colours copied from design/theme.css)
  - `app.js` UI: reads the form, draws frames on the canvas, plays, records
  - `logic.js` pure functions only (physics steps, simulations, periods,
    auto-scale math, text wrapping, video type picking). No DOM, no canvas.
  - `tests.js` tests for logic.js with Node's built-in `assert`
  - `LEARNING.md` my study notes
- The canvas is always 1080 x 1920 and always dark (it is a video). It uses
  the dark values of the navy-ink palette, written in `C` at the top of app.js.
- Everything that matters on screen stays inside `SAFE` in app.js (bottom
  ~20% and right edge are covered by the Shorts UI).
- Must work by opening `index.html` directly, with no server, and send nothing anywhere.

## How
- Run tests: `node tests.js` (must pass before finishing a task)
- One unchecked stage from PLAN.md per session. Never start the next one.
- Physics constants (g = 9.81 m/s², air 1.225 kg/m³) live at the top of logic.js.
- A new preset needs: pure functions + tests in logic.js/tests.js first
  (checked against a known answer), THEN the drawing in app.js.
- Never use one scale for x and another for y on the canvas: it distorts angles.
