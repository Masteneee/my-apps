# LEARNING.md: Quadrillé

## Stage 1 (2026-12-11): one grid you can fill in

### Concepts
**A grid as one flat list.** The 81 boxes of a 9 × 9 grid are stored in one
list, row after row, like reading a page. The box at row `r`, column `c` is
number `r * cols + c`. Row 2, column 3 of a 9-wide grid is 2 × 9 + 3 = 21.
Going the other way: row = `Math.floor(i / cols)`, column = `i % cols`.

**The newspaper numbering rule.** A white box gets the next number if a word
starts there: going across (a wall on its left and a white box on its right)
or going down (a wall above and a white box below). A "wall" is the edge of
the grid or a black block. `clueNumbers` in logic.js checks every box in
reading order, so the numbers always come out 1, 2, 3... left to right, top to bottom.

**Functions that return a new grid.** `setText`, `toggleBlock` and `setColor`
never change the grid they are given; they copy it (`slice()` and `{ ...cell }`)
and change the copy. The old grid stays exactly as it was, which is why the
tests can compare "before" and "after", and why undo (stage 2) will be easy.

**The hidden text box trick.** A phone only opens its keyboard for a text
box, and phone keyboards don't always say which key was pressed. So the page
keeps an invisible text box holding one space. Type "a" and it holds " a";
press backspace and the space is gone. app.js reads the difference, then puts
the single space back.

**Never trust saved data.** localStorage can hold anything: an older format,
a half-written save, or something edited by hand. `cleanGrid` checks the size,
the number of boxes and every field, and fixes or refuses what's wrong, so a
bad save gives a fresh grid instead of a broken page.

### Files
- `logic.js`: grid, typing, numbering, cursor moves, `cleanGrid`.
- `storage.js`: load and save, wrapped in try/catch.
- `app.js`: draws the boxes, handles taps, typing and the tools.
- `style.css`: the "puzzle page" look, light and dark.
- `tests.js`: 21 tests for logic.js.

### Decisions
- Digits stay in the same box so 2-digit numbers work (kakuro, sudoku-style); letters move on.
- Tapping the selected box switches across/down, except on the very first tap.
- Colours are saved by name, so the dark theme can show darker versions.

### Try it yourself
Add a sixth colour, "sand". You need to change three files: the name in
`COLORS` (logic.js), a swatch button (index.html), and the colour itself
(style.css, light and dark). Then run `node tests.js`.

## Task 2.2 (2026-12-11): undo and redo

### Concept
**Undo is a list of old grids.** Because every change makes a new grid and
leaves the old one alone, undo doesn't need to know what a change did. Before
each change, `commit()` puts the old grid on the "past" list. Undo takes the
last grid off "past" and puts the current one on "future"; redo does the
opposite. Making any new change empties "future", the same as in Word or Docs.
The lists keep at most 100 grids and live only in memory, so a reload starts
a fresh history (the grid itself is still saved).

### Files
- `logic.js`: `emptyHistory`, `record`, `undo`, `redo` (3 new tests, 24 in all).
- `app.js`: `commit()` records the old grid; `stepHistory()` runs undo or redo; Ctrl+Z, Ctrl+Y and Ctrl+Shift+Z on a computer.
- `index.html`, `style.css`: Undo and Redo buttons, faded when there's nothing to undo.

### Decisions
- Start over can be undone too, so its warning now says so.
- One burst of typing is one undo step (a phone sending a whole word at once).

### Try it yourself
Change `HISTORY_LIMIT` in logic.js to 3, run `node tests.js` (the limit test
still passes: why?), then open the page, make 5 changes and count how many
times Undo works.
