# Quadrillé

Draw a crossword-style grid on your phone and fill it in: letters, numbers,
black blocks and five colours. The clue numbers place themselves.

## Run it
Open `index.html` in a browser. That's it: no install, no server, no account.
Your grid is saved in this browser on this device.

## Use it
- Tap a box, then type. Letters move to the next box; digits stay, so "1" then "2" makes 12.
- Tap the same box again to switch between across and down.
- **Block** turns the box black (or back to white). **Erase** empties it.
- Tap a colour to paint the selected box; the crossed-out circle removes the colour.
- **Undo** and **Redo** step through your changes (Ctrl+Z and Ctrl+Y on a computer), Start over included.
- **Share puzzle** and **Share with answers** pack the grid (and its clues) into a link (share sheet on a phone, copied on a computer). Opening it replaces your grid; Undo brings yours back. Links only work for others once the page is online.
- **Share puzzle** sends the grid and clues without your letters, for a friend to solve; **Share with answers** sends the letters too.
- Tick **Mirror blocks** and each block also places its twin on the opposite side, like a newspaper crossword.
- **Print puzzle** prints the grid and clues with the letters left out (numbers stay), to hand out; **Print with answers** prints the letters too. Choose "Save as PDF" in the print window to keep a file.
- **Start over** makes a new empty grid of the size you pick: rows and columns separately, from 5 to 15 each.
- **My grids**: Save this grid keeps a copy under a name (the same name replaces it). Open brings one back, Delete removes it.
- **Clues**: one box per word under Across and Down, numbered like the grid. A box grows when the clue needs more than one line (up to 120 characters). They're saved, printed and included in share links. On a computer screen the clues sit beside the grid.
- On a computer, the arrow keys move the cursor.
- When every white box is filled in, a blue **Complete** stamp lands just above the grid's top-right corner (it checks that boxes are filled, not that answers are right).

## Test it
`node tests.js` (from inside `apps/puzzle-grids`) checks the grid logic:
numbering, cursor moves, typing, undo, mirror blocks, share links (round trip,
broken links and random "fuzz" links), My grids, clues and cleaning saved data.

### Test it by hand
1. Open `index.html` on your phone (or with the browser's phone view).
2. Tap the top-left box and type CAT: the letters go across.
3. Tap the box after T and press Block: a 4 appears in the next box.
4. Tap a box twice and type a word: it goes down.
5. Paint a box yellow, reload the page: everything is still there.
