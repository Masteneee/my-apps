// logic.js: the pure functions of Quadrillé. No page, no storage here.
// Every function takes a grid and returns a NEW grid (or a value), and never
// changes the one it was given. That makes them easy to test, and undo is
// just keeping the old grid.
//
// A grid looks like this:
//   { rows: 9, cols: 9, cells: [ { text: '', block: false, color: '' }, ... ] }
// The cells are stored in one flat list, row after row (like reading a page):
// the cell at row r, column c is cells[r * cols + c].

// The sizes you can pick, and the colours a cell can have. Colours are saved
// by NAME, not by hex code, so style.css decides what "mint" looks like and a
// dark mode can change it without touching saved grids.
const SIZES = [5, 7, 9, 11, 13, 15];
const COLORS = ['', 'sun', 'mint', 'sky', 'rose', 'lilac'];
const MIN_SIZE = 3;
const MAX_SIZE = 25;

// Makes an empty grid: every cell white, no text, no colour.
function createGrid(rows, cols) {
  const cells = [];
  for (let i = 0; i < rows * cols; i += 1) {
    cells.push(emptyCell());
  }
  return { rows: rows, cols: cols, cells: cells };
}

function emptyCell() {
  return { text: '', block: false, color: '' };
}

// Turns a row and column into the position in the flat list.
function indexOf(grid, row, col) {
  return row * grid.cols + col;
}

// True when (row, col) is inside the grid.
function inside(grid, row, col) {
  return row >= 0 && row < grid.rows && col >= 0 && col < grid.cols;
}

// True when (row, col) is outside the grid OR a black block. Both stop a word,
// which is what the numbering rule below needs.
function isWall(grid, row, col) {
  if (!inside(grid, row, col)) return true;
  return grid.cells[indexOf(grid, row, col)].block;
}

// Cleans what was typed into a box: keeps letters (accents too, so É works)
// and digits, makes letters uppercase, and keeps at most 2 characters, so a
// box can hold "A", "É" or "12". Anything else (spaces, emoji, "<") is dropped.
// \p{L} means "any letter in any language"; the u flag turns that on.
function cleanText(typed) {
  if (typeof typed !== 'string') return '';
  const kept = typed.toUpperCase().match(/[\p{L}0-9]/gu);
  if (!kept) return '';
  return kept.slice(0, 2).join('');
}

// Returns a copy of the grid with one cell changed. "changes" is an object
// with the fields to replace, for example { text: 'A' }.
// If nothing would actually change (Erase on an empty box, the same colour
// twice), it returns the SAME grid, so the page knows there's nothing to undo.
function updateCell(grid, row, col, changes) {
  const i = indexOf(grid, row, col);
  const cell = grid.cells[i];
  const differs = Object.keys(changes).some((key) => cell[key] !== changes[key]);
  if (!differs) return grid;
  const cells = grid.cells.slice(); // a copy of the list, so the old grid stays as it was
  // Later properties win: the old cell is copied first, then "changes" overwrites
  // only the fields it names (text, block or color).
  cells[i] = { ...cell, ...changes };
  return { ...grid, cells: cells };
}

// Writes text in a cell. A block can't hold text, so typing on one does nothing.
function setText(grid, row, col, typed) {
  if (isWall(grid, row, col)) return grid;
  return updateCell(grid, row, col, { text: cleanText(typed) });
}

// Turns a white cell into a black block, or a block back into a white cell.
// A new block loses its text and colour: you can't see them on black anyway,
// and leaving them would bring back surprise letters when it turns white.
function toggleBlock(grid, row, col) {
  const cell = grid.cells[indexOf(grid, row, col)];
  return setBlock(grid, row, col, !cell.block);
}

// Makes a box a block (on = true) or white (on = false).
function setBlock(grid, row, col, on) {
  if (!on) return updateCell(grid, row, col, { block: false });
  return updateCell(grid, row, col, { block: true, text: '', color: '' });
}

// Real crosswords look the same when you turn the page upside down: every
// block has a twin on the opposite side, through the centre. The twin of
// (row, col) is (last row - row, last column - col).
function mirrorOf(grid, row, col) {
  return { row: grid.rows - 1 - row, col: grid.cols - 1 - col };
}

// Like toggleBlock, but the twin gets the SAME state (both black or both
// white), even if it didn't match before. In the centre of an odd grid the
// box is its own twin, which works out fine.
function toggleBlockMirrored(grid, row, col) {
  const on = !grid.cells[indexOf(grid, row, col)].block;
  const twin = mirrorOf(grid, row, col);
  return setBlock(setBlock(grid, row, col, on), twin.row, twin.col, on);
}

// Paints a cell. Unknown colour names are refused (the grid comes back unchanged).
function setColor(grid, row, col, color) {
  if (!COLORS.includes(color)) return grid;
  if (isWall(grid, row, col)) return grid;
  return updateCell(grid, row, col, { color: color });
}

// The crossword numbering rule, the same one newspapers use:
// a white cell gets the next number if a word STARTS there, going across
// (wall on its left, white cell on its right) or going down (wall above,
// white cell below). Numbers go in reading order: left to right, top to bottom.
// Returns a list as long as cells: the number, or 0 for "no number".
function clueNumbers(grid) {
  const numbers = [];
  let next = 1;
  for (let row = 0; row < grid.rows; row += 1) {
    for (let col = 0; col < grid.cols; col += 1) {
      const startsAcross = !isWall(grid, row, col) && isWall(grid, row, col - 1) && !isWall(grid, row, col + 1);
      const startsDown = !isWall(grid, row, col) && isWall(grid, row - 1, col) && !isWall(grid, row + 1, col);
      if (startsAcross || startsDown) {
        numbers.push(next);
        next += 1;
      } else {
        numbers.push(0);
      }
    }
  }
  return numbers;
}

// The words of the grid, for the clue list: every across and every down word
// of 2 boxes or more, with its clue number, the box it starts in and its length.
// Clues are kept by START BOX, not by number, because numbers shift when a
// block is added earlier in the grid, and a clue must stay with its word.
function wordStarts(grid) {
  const numbers = clueNumbers(grid);
  const words = { across: [], down: [] };
  for (let row = 0; row < grid.rows; row += 1) {
    for (let col = 0; col < grid.cols; col += 1) {
      const i = indexOf(grid, row, col);
      if (numbers[i] === 0) continue;
      if (isWall(grid, row, col - 1) && !isWall(grid, row, col + 1)) {
        words.across.push({ number: numbers[i], index: i, length: wordCells(grid, row, col, 'across').length });
      }
      if (isWall(grid, row - 1, col) && !isWall(grid, row + 1, col)) {
        words.down.push({ number: numbers[i], index: i, length: wordCells(grid, row, col, 'down').length });
      }
    }
  }
  return words;
}

// Cuts text to at most `limit` characters without breaking an emoji in two.
// JavaScript counts an emoji as 2 characters (a "surrogate pair"); a cut
// between them leaves half an emoji, which shows as a broken box. So if the
// last kept character is a first half (code D800 to DBFF), drop it too.
function cutText(text, limit) {
  const cut = text.slice(0, limit);
  return /[\uD800-\uDBFF]$/.test(cut) ? cut.slice(0, -1) : cut;
}

// Checks clues from storage: { across: { "0": "Feline pet" }, down: {...} }.
// Keys must be whole numbers (a start box), texts are cut to 120 characters.
const CLUE_LIMIT = 120;
function cleanClues(raw) {
  const clean = { across: {}, down: {} };
  if (!raw || typeof raw !== 'object') return clean;
  ['across', 'down'].forEach((direction) => {
    const list = raw[direction];
    if (!list || typeof list !== 'object') return;
    Object.keys(list).forEach((key) => {
      if (!/^[0-9]{1,3}$/.test(key) || typeof list[key] !== 'string') return;
      const text = cutText(list[key], CLUE_LIMIT);
      if (text.trim() !== '') clean[direction][key] = text;
    });
  });
  return clean;
}

// Where the cursor goes after typing: one step across or down. If that step
// leaves the grid or lands on a block, it stays put, like in a newspaper app.
function nextCell(grid, row, col, direction) {
  const step = direction === 'down' ? { row: row + 1, col: col } : { row: row, col: col + 1 };
  if (isWall(grid, step.row, step.col)) return { row: row, col: col };
  return step;
}

// Where the cursor goes after a backspace: one step back, same rule.
function previousCell(grid, row, col, direction) {
  const step = direction === 'down' ? { row: row - 1, col: col } : { row: row, col: col - 1 };
  if (isWall(grid, step.row, step.col)) return { row: row, col: col };
  return step;
}

// What typing one key does to a box. Letters replace the box and move on.
// Digits stay in the same box so you can type "1" then "2" to get 12 (kakuro
// and sudoku-style puzzles need 2-digit numbers); a third digit starts over.
// Returns the new text and whether the cursor should move on.
function typeInto(oldText, typed) {
  const clean = cleanText(typed).slice(0, 1); // one key = one character
  if (clean === '') return { text: oldText, advance: false };
  // Comparing one-character strings compares their codes, and '0' to '9' are
  // next to each other, so this is a quick "is it a digit?".
  const isDigit = clean >= '0' && clean <= '9';
  if (!isDigit) return { text: clean, advance: true };
  const oldIsOneDigit = /^[0-9]$/.test(oldText);
  return { text: oldIsOneDigit ? oldText + clean : clean, advance: false };
}

// The cells of the word the cursor is in: walk back to the start of the run
// of white cells, then forward to its end. Used to highlight the word.
// Returns a list of indexes (empty when the cursor is on a block).
function wordCells(grid, row, col, direction) {
  if (isWall(grid, row, col)) return [];
  // One loop for both directions: going down means (+1 row, 0 col), going across
  // means (0 row, +1 col). Walking "back" just subtracts the same steps.
  const rowStep = direction === 'down' ? 1 : 0;
  const colStep = direction === 'down' ? 0 : 1;
  let r = row;
  let c = col;
  while (!isWall(grid, r - rowStep, c - colStep)) {
    r -= rowStep;
    c -= colStep;
  }
  const cells = [];
  while (!isWall(grid, r, c)) {
    cells.push(indexOf(grid, r, c));
    r += rowStep;
    c += colStep;
  }
  return cells;
}

// Arrow keys: move one cell, blocks included (so you can select a block to
// turn it white again). Stops at the edge.
function moveBy(grid, row, col, rowStep, colStep) {
  const target = { row: row + rowStep, col: col + colStep };
  if (!inside(grid, target.row, target.col)) return { row: row, col: col };
  return target;
}

// ---------- undo and redo ----------
// The history is two lists of whole grids: "past" (what undo brings back,
// newest last) and "future" (what redo brings back, newest first). This only
// works because every function above returns a NEW grid: the old ones in the
// lists never change behind our back.
const HISTORY_LIMIT = 100; // enough for a long session, small enough for a phone

function emptyHistory() {
  return { past: [], future: [] };
}

// Call this with the grid as it was BEFORE a change. A new change wipes the
// redo list, like in every editor: you've gone a different way.
function record(history, oldGrid) {
  // slice(-100) keeps the LAST 100 items: when the list is full, the oldest undo
  // step falls off the front.
  return { past: history.past.concat([oldGrid]).slice(-HISTORY_LIMIT), future: [] };
}

// Returns { grid, history } with the previous grid, or null if there's none.
function undo(history, currentGrid) {
  if (history.past.length === 0) return null;
  return {
    grid: history.past[history.past.length - 1],
    history: { past: history.past.slice(0, -1), future: [currentGrid].concat(history.future) },
  };
}

// The mirror of undo.
function redo(history, currentGrid) {
  if (history.future.length === 0) return null;
  return {
    grid: history.future[0],
    history: { past: history.past.concat([currentGrid]), future: history.future.slice(1) },
  };
}

// ---------- share links ----------
// A grid packed into a short line of text, so it fits in a link after "#g=".
// Example for a 3 x 3 with "A" in the corner, a block, and a yellow box:
//   1.3.3.A-_-*-_-_-_-_-_-_.000100000
// "1" is the format version (so a later format can still read old links),
// then rows, columns, the boxes ("_" empty, "*" block, otherwise the text,
// separated by "-") and one digit per box for its colour (its place in COLORS).
// Box text is only letters and digits (cleanText), so "-", "_", "*" and "."
// can never be confused with what's in a box.
//
// Version 2 is the same plus a sixth part: the clues, written as JSON (the
// same text format localStorage uses). It's only used when there ARE clues,
// so links without clues stay short and stay version 1.
const SHARE_VERSION = '1';
const SHARE_VERSION_CLUES = '2';

function encodeGrid(grid, clues) {
  const boxes = grid.cells.map((cell) => {
    if (cell.block) return '*';
    return cell.text === '' ? '_' : cell.text;
  });
  // Each colour becomes its position in COLORS ('' is 0, 'sun' is 1...). There
  // are fewer than 10 colours, so every box takes exactly one digit.
  const colors = grid.cells.map((cell) => COLORS.indexOf(cell.color)).join('');
  const parts = [grid.rows, grid.cols, boxes.join('-'), colors];
  const clean = cleanClues(clues);
  const hasClues = Object.keys(clean.across).length + Object.keys(clean.down).length > 0;
  if (!hasClues) return [SHARE_VERSION].concat(parts).join('.');
  return [SHARE_VERSION_CLUES].concat(parts, [JSON.stringify(clean)]).join('.');
}

// The clues in a version 2 link, cleaned. A version 1 link, or clues that
// can't be read, give an empty list (the grid itself still opens).
function decodeClues(text) {
  if (typeof text !== 'string' || !text.startsWith(SHARE_VERSION_CLUES + '.')) return cleanClues(null);
  // The JSON may itself contain dots ("Dr. Who"), so everything after the
  // fifth dot is the clue part.
  const json = text.split('.').slice(5).join('.');
  try {
    return cleanClues(JSON.parse(json));
  } catch (error) {
    return cleanClues(null);
  }
}

// The reverse. A link can be typed, cut short or made up by anyone, so it's
// checked piece by piece and the result goes through cleanGrid like saved data.
// Returns a grid, or null if the text isn't a grid.
function decodeGrid(text) {
  if (typeof text !== 'string') return null;
  const parts = text.split('.');
  const v1 = parts[0] === SHARE_VERSION && parts.length === 5;
  const v2 = parts[0] === SHARE_VERSION_CLUES && parts.length >= 6; // clues come after the 5 grid parts
  if (!v1 && !v2) return null;
  // Only plain digits count as a size ("3e0" and "0x3" would also be 3 to Number()).
  if (!/^[0-9]+$/.test(parts[1]) || !/^[0-9]+$/.test(parts[2])) return null;
  const rows = Number(parts[1]);
  const cols = Number(parts[2]);
  const boxes = parts[3].split('-');
  const colors = parts[4];
  if (!Number.isInteger(rows) || !Number.isInteger(cols)) return null;
  if (boxes.length !== rows * cols || colors.length !== rows * cols) return null;
  const cells = boxes.map((box, i) => ({
    text: box === '_' || box === '*' ? '' : box,
    block: box === '*',
    color: COLORS[Number(colors[i])] || '', // a digit past the list means "no colour"
  }));
  return cleanGrid({ rows: rows, cols: cols, cells: cells });
}

// A copy of the grid with every letter and number taken out: blocks, colours
// and size stay. For "Share puzzle", so a friend gets the puzzle to solve.
function withoutText(grid) {
  return { ...grid, cells: grid.cells.map((cell) => ({ ...cell, text: '' })) };
}

// True when nothing has been put in the grid yet: no text, no block, no colour.
function isBlankGrid(grid) {
  return grid.cells.every((cell) => cell.text === '' && !cell.block && cell.color === '');
}

// True when every white box has something written in it (and there is at
// least one white box). The page shows its "Complete" stamp when this turns
// true. The app has no answer key, so "complete" means filled in, not checked.
function isGridComplete(grid) {
  const white = grid.cells.filter((cell) => !cell.block);
  return white.length > 0 && white.every((cell) => cell.text !== '');
}

// ---------- my grids (the shelf) ----------
// Grids you saved by name, as a list of { id, name, grid }. The grid you're
// working on is separate; saving puts a COPY on the shelf.
const SHELF_LIMIT = 50;
const NAME_LIMIT = 40;

// Tidies a typed name: spaces at the ends removed, at most 40 characters.
// An empty name becomes "Grid 1", "Grid 2"... whichever is free.
function cleanName(typed, shelf) {
  const name = typeof typed === 'string' ? cutText(typed.trim(), NAME_LIMIT) : '';
  if (name) return name;
  // The first "Grid N" nobody has yet, so a blank name never replaces a saved grid.
  const taken = shelf.map((entry) => (entry.name || '').toLowerCase());
  let n = 1;
  while (taken.includes('grid ' + n)) n += 1;
  return 'Grid ' + n;
}

// Saves a grid on the shelf. A grid with the same name (ignoring capitals)
// is replaced, so saving "Monday" twice keeps one "Monday", the newest.
// Newest first, and at most SHELF_LIMIT grids (the oldest drop off).
// The clues are saved with it (copied, so editing a clue later doesn't
// change the saved copy).
function addToShelf(shelf, typedName, grid, id, clues) {
  const name = cleanName(typedName, shelf);
  const others = shelf.filter((entry) => entry.name.toLowerCase() !== name.toLowerCase());
  const entry = { id: id, name: name, grid: grid, clues: cleanClues(clues) };
  return [entry].concat(others).slice(0, SHELF_LIMIT);
}

function removeFromShelf(shelf, id) {
  return shelf.filter((entry) => entry.id !== id);
}

// Checks a shelf from storage: keeps only entries with an id, a name and a
// grid that passes cleanGrid, so one broken entry can't break the others.
function cleanShelf(raw) {
  if (!Array.isArray(raw)) return [];
  const shelf = [];
  raw.forEach((entry) => {
    if (!entry || typeof entry.id !== 'string' || typeof entry.name !== 'string') return;
    const grid = cleanGrid(entry.grid);
    if (!grid) return;
    // cleanName gets the shelf built SO FAR, so a blank name picks a "Grid N"
    // that no earlier entry has.
    shelf.push({ id: entry.id.slice(0, 40), name: cleanName(entry.name, shelf), grid: grid, clues: cleanClues(entry.clues) });
  });
  return shelf.slice(0, SHELF_LIMIT);
}

// Checks a grid that came from storage. Never trust saved data: it may be
// from an older version, half-written, or edited by hand. Returns a clean
// grid, or null if it can't be used at all.
function cleanGrid(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const rows = raw.rows;
  const cols = raw.cols;
  const sizeOk = (n) => Number.isInteger(n) && n >= MIN_SIZE && n <= MAX_SIZE;
  if (!sizeOk(rows) || !sizeOk(cols)) return null;
  if (!Array.isArray(raw.cells) || raw.cells.length !== rows * cols) return null;
  const cells = raw.cells.map((cell) => {
    if (!cell || typeof cell !== 'object') return emptyCell();
    const block = cell.block === true;
    return {
      text: block ? '' : cleanText(cell.text),
      block: block,
      color: !block && COLORS.includes(cell.color) ? cell.color : '',
    };
  });
  return { rows: rows, cols: cols, cells: cells };
}

// ---------- words for screen readers (accessibility pass 2) ----------

// The names the colour buttons have on the page, so a box's colour can be
// said in words too (a colour is never the only clue).
const COLOR_NAMES = { sun: 'sun yellow', mint: 'mint', sky: 'sky blue', rose: 'rose', lilac: 'lilac' };

// What a screen reader says for one box, e.g. "Row 2, column 5, number 3, A, mint".
// number is its clue number (0 for none, or when numbers are hidden).
function cellLabel(grid, row, col, number) {
  const cell = grid.cells[indexOf(grid, row, col)];
  const parts = ['Row ' + (row + 1), 'column ' + (col + 1)];
  if (number > 0) parts.push('number ' + number);
  parts.push(cell.block ? 'block' : cell.text || 'empty');
  if (cell.color) parts.push(COLOR_NAMES[cell.color] || cell.color);
  return parts.join(', ');
}

// Said when the cursor moves with the arrows: the box, then which way typing goes.
function cursorNews(grid, row, col, direction, number) {
  return cellLabel(grid, row, col, number) + ', typing ' + (direction === 'down' ? 'down' : 'across');
}

// Only the selected box is a Tab stop ("roving tabindex"): Tab jumps over the
// whole grid in one press instead of up to 625, and the arrows move inside it.
function cellTabIndex(index, selectedIndex) {
  return index === selectedIndex ? 0 : -1;
}

// A screen reader only reads a live region (role="status") when its text
// CHANGES: "Link copied." twice in a row would be silent the second time.
// A no-break space makes it new for the browser and the same to the ear.
function freshMessage(previous, next) {
  if (next === '') return '';
  return previous === next ? next + '\u00a0' : next;
}

// After a saved grid is deleted, which one's Delete button gets the focus:
// the next one, else the one before, else null (then the list's heading).
function neighbourAfterRemoval(ids, removedId) {
  const index = ids.indexOf(removedId);
  if (index === -1) return null;
  if (index + 1 < ids.length) return ids[index + 1];
  if (index > 0) return ids[index - 1];
  return null;
}

// Makes these functions usable from tests.js (Node) and from the page.
// In the browser "module" doesn't exist, so the functions are just global.
if (typeof module !== 'undefined') {
  module.exports = {
    createGrid, indexOf, cleanText, setText, toggleBlock,
    setColor, clueNumbers, nextCell, previousCell, moveBy, cleanGrid,
    typeInto, wordCells, HISTORY_LIMIT, emptyHistory, record, undo, redo,
    encodeGrid, decodeGrid, decodeClues, withoutText, isBlankGrid, isGridComplete, mirrorOf, toggleBlockMirrored,
    SHELF_LIMIT, cleanName, addToShelf, removeFromShelf, cleanShelf,
    wordStarts, cleanClues, CLUE_LIMIT,
    COLOR_NAMES, cellLabel, cursorNews, cellTabIndex, freshMessage, neighbourAfterRemoval,
  };
}
