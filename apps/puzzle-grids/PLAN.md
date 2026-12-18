# PLAN.md: Quadrillé (puzzle grids)

## Why
Make crossword-style grids and mark boxes with colours, letters and numbers,
clean and simple on a phone. Penpa+ and puzz.link do this but are dense and
fiddly on a small screen (App Ideas, #4 in the build order, checked Dec 11, 2026).
It needs no server, so it's small and finishable, and it's good practice in
grids, state and touch input.

## How it's built
Plain HTML, CSS and JavaScript, like workout-app and budget-app: no framework,
no npm packages, no build step. Open `index.html` and it runs. Tests: `node tests.js`.
See CLAUDE.md in this folder for the file rules.

## Stage 1: One grid you can fill in (done 2026-12-11, marathon)
- [x] 1.1 Square grid from 5 × 5 to 15 × 15, tap a box to select it, type to fill it.
- [x] 1.2 Black blocks, and crossword numbers that follow the newspaper rule by themselves.
- [x] 1.3 Five cell colours, an "across / down" direction, erase, backspace and arrow keys.
- [x] 1.4 Saved on the device; broken saved data starts a fresh grid instead of a blank page.
- [x] 1.5 Its own look ("puzzle page": newsprint, ink, pen-blue cursor), light and dark.

## Stage 2: Keep and share
- [x] 2.1 Several grids: a list with names, open, rename, delete (with an "are you sure"). *(Done 2026-12-11, marathon, without a Rename button: save under the new name and delete the old copy.)*
- [x] 2.2 Undo and redo (the logic already returns a new grid each time, so undo is a list of old grids). *(Done 2026-12-11, marathon.)*
- [x] 2.3 Share by link: the grid packed into the address after `#`, so a friend opens it with no account. *(Done 2026-12-11, marathon. Links only reach friends once the page is online.)*
- [x] 2.4 Print or save as a picture, with clue numbers and without letters (a blank puzzle to hand out). *(Done 2026-12-11, marathon: Print and Print blank; saving goes through the print window's "Save as PDF", no picture export.)*

## Stage 3: More kinds of grids
- [x] 3.1 Rectangular grids (rows and columns picked separately). *(Done 2026-12-11, marathon.)*
- [x] 3.2 Symmetry helper: placing a block also places its mirror, like real crosswords. *(Done 2026-12-11, marathon: the "Mirror blocks" box.)*
- [x] 3.3 Thick region borders (sudoku boxes, killer cages) and small pencil marks in a corner. *(Done 2026-12-18: Pencil, Lines and Sudoku boxes buttons; 4, 6 and 8 added to the sizes; version 3 share links.)*
- [x] 3.4 A clue list (Across / Down) typed next to the grid, using the same numbers. *(Done 2026-12-11, marathon. Clues are saved, printed and in share links, as version 2 links.)*
