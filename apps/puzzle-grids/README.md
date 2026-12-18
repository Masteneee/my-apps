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
- **Share link** packs the grid (and its clues) into a link (share sheet on a phone, copied on a computer). Opening it replaces your grid; Undo brings yours back. Links only work for others once the page is online.
- Tick **Mirror blocks** and each block also places its twin on the opposite side, like a newspaper crossword.
- **Print** prints just the grid; **Print blank** leaves the letters out (numbers stay) to hand out. Choose "Save as PDF" in the print window to keep a file.
- **Start over** makes a new empty grid of the size you pick: rows and columns separately, from 4 to 15 each.
- **Pencil** (for sudokus): while it's on, what you type goes in the box's corner as a small note, sorted. Type it again to take it away; Backspace clears the box's notes.
- **Lines**: while it's on, tap near a side of a box to draw or remove a thick line, for killer cages and regions. A tap in the middle still selects.
- **Sudoku boxes** draws the boxes of a square grid that splits evenly (4, 6, 8, 9, 15). Press it again (it then says Remove boxes) to take them off.
- **My grids**: Save this grid keeps a copy under a name (the same name replaces it). Open brings one back, Delete removes it.
- **Clues**: one box per word under Across and Down, numbered like the grid. They're saved, printed and included in share links.
- On a computer, the arrow keys move the cursor.

## Test it
`node tests.js` checks the grid logic (numbering, cursor moves, typing,
cleaning saved data).

### Test it by hand
1. Open `index.html` on your phone (or with the browser's phone view).
2. Tap the top-left box and type CAT: the letters go across.
3. Tap the box after T and press Block: a 4 appears in the next box.
4. Tap a box twice and type a word: it goes down.
5. Paint a box yellow, reload the page: everything is still there.
6. Start over with a 9 × 9 and press Sudoku boxes: thick lines split it in nine 3 × 3 boxes.
7. Press Pencil, tap a box and type 4 1 7: "147" appears small in the top-right corner. Type 4 again: it goes.
8. Press Lines and tap close to the bottom of a box: a thick line appears under it. Tap the same spot again: it goes. Undo works on both.
9. Press Share link, open the link in another tab: the lines and the notes come with it.
