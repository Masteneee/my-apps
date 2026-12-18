// logic.js: the pure functions of Quadrillé. No page, no storage here.
// Every function takes a grid and returns a NEW grid (or a value), and never
// changes the one it was given. That makes them easy to test, and undo is
// just keeping the old grid.
//
// A grid looks like this:
//   { rows: 9, cols: 9, cells: [ { text: '', block: false, color: '', edges: 0, marks: '' }, ... ] }
// "edges" and "marks" are for sudoku-style grids (see "regions and pencil
// marks" further down): thick lines between boxes, and small notes in a corner.
// The cells are stored in one flat list, row after row (like reading a page):
// the cell at row r, column c is cells[r * cols + c].

// The sizes you can pick, and the colours a cell can have. Colours are saved
// by NAME, not by hex code, so style.css decides what "mint" looks like and a
// dark mode can change it without touching saved grids.
// 4, 6 and 8 are there for sudoku-style grids (2 x 2, 2 x 3 and 2 x 4 boxes);
// crosswords are usually odd, like 13 x 13 or 15 x 15.
const SIZES = [4, 5, 6, 7, 8, 9, 11, 13, 15];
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
  return { text: '', block: false, color: '', edges: 0, marks: '' };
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
// Its thick edges stay: they are lines BETWEEN boxes, not part of the box.
function setBlock(grid, row, col, on) {
  if (!on) return updateCell(grid, row, col, { block: false });
  return updateCell(grid, row, col, { block: true, text: '', color: '', marks: '' });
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
      const text = list[key].slice(0, CLUE_LIMIT);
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

// ---------- regions and pencil marks ----------
// Sudoku boxes and killer cages are drawn with THICK lines between some boxes.
// Each line sits between two boxes, so to store it only once, a box only
// keeps its RIGHT and BOTTOM lines. The line on a box's left is its left
// neighbour's right line; the line on top is the box above's bottom line.
// The two are packed in one small number with "bit flags":
//   0 = none, 1 = thick right, 2 = thick bottom, 3 = both (1 + 2).
// "edges & EDGE_RIGHT" asks "is the right bit on?" (& keeps only shared bits).
const EDGE_RIGHT = 1;
const EDGE_BOTTOM = 2;

// For a side of the box at (row, col), which box stores that line and which bit.
// Returns null for the grid's outside edge: the board's frame is already thick.
function edgeOwner(grid, row, col, side) {
  let owner = null;
  if (side === 'right') owner = { row: row, col: col, bit: EDGE_RIGHT };
  if (side === 'bottom') owner = { row: row, col: col, bit: EDGE_BOTTOM };
  if (side === 'left') owner = { row: row, col: col - 1, bit: EDGE_RIGHT };
  if (side === 'top') owner = { row: row - 1, col: col, bit: EDGE_BOTTOM };
  if (!owner || !inside(grid, owner.row, owner.col)) return null;
  // The right line of the last column, or the bottom line of the last row, is the frame.
  if (owner.bit === EDGE_RIGHT && owner.col === grid.cols - 1) return null;
  if (owner.bit === EDGE_BOTTOM && owner.row === grid.rows - 1) return null;
  return owner;
}

// True when that side of the box has a thick line (the frame doesn't count).
function hasEdge(grid, row, col, side) {
  const owner = edgeOwner(grid, row, col, side);
  if (!owner) return false;
  return (grid.cells[indexOf(grid, owner.row, owner.col)].edges & owner.bit) !== 0;
}

// Turns one thick line on or off. "^" (XOR) flips just that one bit and
// leaves the other as it was. The frame can't be turned off: grid unchanged.
function toggleEdge(grid, row, col, side) {
  const owner = edgeOwner(grid, row, col, side);
  if (!owner) return grid;
  const cell = grid.cells[indexOf(grid, owner.row, owner.col)];
  return updateCell(grid, owner.row, owner.col, { edges: cell.edges ^ owner.bit });
}

// Which side of a box a tap was closest to, from where it landed inside the
// box: x and y go from 0 (left / top) to 1 (right / bottom). A tap in the
// middle (further than "reach" from every side) returns null: it just selects.
function edgeFromTap(x, y, reach) {
  const limit = typeof reach === 'number' ? reach : 0.3;
  const distances = [
    { side: 'left', d: x },
    { side: 'right', d: 1 - x },
    { side: 'top', d: y },
    { side: 'bottom', d: 1 - y },
  ];
  distances.sort((a, b) => a.d - b.d); // the closest side first
  return distances[0].d <= limit ? distances[0].side : null;
}

// The size of a sudoku box for an n x n grid, or null if there's none.
// The box is "boxRows" tall and "boxCols" wide with boxRows x boxCols = n:
// 9 gives 3 x 3, 6 gives 2 x 3, 8 gives 2 x 4. We look for the smallest
// width that is at least the square root, so boxes are as square as possible.
// A prime size (5, 7, 11, 13) can't be cut into boxes, and a grid that
// isn't square isn't a sudoku.
function sudokuBox(grid) {
  if (grid.rows !== grid.cols) return null;
  const n = grid.rows;
  for (let width = Math.ceil(Math.sqrt(n)); width < n; width += 1) {
    if (n % width === 0) return { boxRows: n / width, boxCols: width };
  }
  return null;
}

// Draws the sudoku boxes: every thick line is replaced by the box pattern,
// so this is one step to undo. Returns the same grid if it has no box size.
function setSudokuBoxes(grid) {
  const box = sudokuBox(grid);
  if (!box) return grid;
  return withEdges(grid, (row, col) => {
    let edges = 0;
    if ((col + 1) % box.boxCols === 0) edges += EDGE_RIGHT;
    if ((row + 1) % box.boxRows === 0) edges += EDGE_BOTTOM;
    return edges;
  });
}

// Removes every thick line.
function clearEdges(grid) {
  return withEdges(grid, () => 0);
}

// True when the grid's thick lines are exactly its sudoku boxes, so the
// button can take them away again.
function hasSudokuBoxes(grid) {
  // setSudokuBoxes gives back the SAME grid when there's nothing to change.
  return sudokuBox(grid) !== null && setSudokuBoxes(grid) === grid;
}

// A copy of the grid with every box's edges set by "edgesAt(row, col)".
// The outside edge is never stored (cleanEdges below drops it), so all grids
// with the same lines look the same to the code that compares them.
// Returns the SAME grid if nothing changes, so there's nothing to undo.
function withEdges(grid, edgesAt) {
  let changed = false;
  const cells = grid.cells.map((cell, i) => {
    const row = Math.floor(i / grid.cols);
    const col = i % grid.cols;
    const edges = cleanEdges(edgesAt(row, col), grid, row, col);
    if (edges === cell.edges) return cell;
    changed = true;
    return { ...cell, edges: edges };
  });
  return changed ? { ...grid, cells: cells } : grid;
}

// Keeps a saved "edges" value only if it's 0 to 3, and drops a line that
// would sit on the frame (the last column's right, the last row's bottom).
function cleanEdges(raw, grid, row, col) {
  if (!Number.isInteger(raw) || raw < 0 || raw > 3) return 0;
  let edges = raw;
  if (col === grid.cols - 1) edges &= ~EDGE_RIGHT; // "&= ~X" turns bit X off
  if (row === grid.rows - 1) edges &= ~EDGE_BOTTOM;
  return edges;
}

// Pencil marks: up to 9 small letters or digits in a corner, like the
// candidates you jot in a sudoku box ("1 4 7"), or a killer cage's sum.
// They're kept sorted with no repeats, so "4", "1", "4" ends up "1".
const MARK_LIMIT = 9;

function cleanMarks(raw) {
  if (typeof raw !== 'string') return '';
  const kept = raw.toUpperCase().match(/[\p{L}0-9]/gu) || [];
  const unique = [...new Set(kept)]; // a Set keeps each value once
  unique.sort((a, b) => a.localeCompare(b)); // digits come before letters
  return unique.slice(0, MARK_LIMIT).join('');
}

// Typing a character in pencil mode: adds it to the box's marks, or takes
// it away if it's already there. A full box (9 marks) ignores a new one.
function toggleMark(grid, row, col, typed) {
  if (isWall(grid, row, col)) return grid;
  const mark = cleanText(typed).slice(0, 1);
  if (mark === '') return grid;
  const marks = grid.cells[indexOf(grid, row, col)].marks;
  if (marks.includes(mark)) return updateCell(grid, row, col, { marks: marks.replace(mark, '') });
  if (marks.length >= MARK_LIMIT) return grid;
  return updateCell(grid, row, col, { marks: cleanMarks(marks + mark) });
}

// Clears a box's marks (Backspace in pencil mode, and Erase).
function clearMarks(grid, row, col) {
  if (isWall(grid, row, col)) return grid;
  return updateCell(grid, row, col, { marks: '' });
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
//
// Version 3 adds the thick lines and pencil marks, before the clues:
//   3.rows.cols.boxes.colours.edges.marks.clues
// "edges" is one digit (0 to 3) per box, like the colours, and "marks" is
// written like the boxes ("_" for none, "-" between boxes). The clue part may
// be empty. It's only used when a grid HAS lines or marks, so crosswords keep
// their shorter version 1 and 2 links, and old links still open.
const SHARE_VERSION = '1';
const SHARE_VERSION_CLUES = '2';
const SHARE_VERSION_REGIONS = '3';

function encodeGrid(grid, clues) {
  const boxes = grid.cells.map((cell) => {
    if (cell.block) return '*';
    return cell.text === '' ? '_' : cell.text;
  });
  const colors = grid.cells.map((cell) => COLORS.indexOf(cell.color)).join('');
  const parts = [grid.rows, grid.cols, boxes.join('-'), colors];
  const clean = cleanClues(clues);
  const hasClues = Object.keys(clean.across).length + Object.keys(clean.down).length > 0;
  const hasRegions = grid.cells.some((cell) => cell.edges > 0 || cell.marks !== '');
  if (hasRegions) {
    const edges = grid.cells.map((cell) => cell.edges).join('');
    const marks = grid.cells.map((cell) => cell.marks || '_').join('-');
    return [SHARE_VERSION_REGIONS].concat(parts, [edges, marks, hasClues ? JSON.stringify(clean) : '']).join('.');
  }
  if (!hasClues) return [SHARE_VERSION].concat(parts).join('.');
  return [SHARE_VERSION_CLUES].concat(parts, [JSON.stringify(clean)]).join('.');
}

// The clues in a version 2 link, cleaned. A version 1 link, or clues that
// can't be read, give an empty list (the grid itself still opens).
function decodeClues(text) {
  if (typeof text !== 'string') return cleanClues(null);
  // Where the clue part starts: after the 5 grid parts (version 2), or the 7
  // parts with lines and marks (version 3). Version 1 links have no clues.
  let start = 0;
  if (text.startsWith(SHARE_VERSION_CLUES + '.')) start = 5;
  if (text.startsWith(SHARE_VERSION_REGIONS + '.')) start = 7;
  if (start === 0) return cleanClues(null);
  // The JSON may itself contain dots ("Dr. Who"), so everything after the
  // fifth dot (seventh in version 3) is the clue part.
  const json = text.split('.').slice(start).join('.');
  if (json === '') return cleanClues(null); // a version 3 link with no clues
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
  const v3 = parts[0] === SHARE_VERSION_REGIONS && parts.length >= 8; // lines, marks, then clues
  if (!v1 && !v2 && !v3) return null;
  // Only plain digits count as a size ("3e0" and "0x3" would also be 3 to Number()).
  if (!/^[0-9]+$/.test(parts[1]) || !/^[0-9]+$/.test(parts[2])) return null;
  const rows = Number(parts[1]);
  const cols = Number(parts[2]);
  const boxes = parts[3].split('-');
  const colors = parts[4];
  if (!Number.isInteger(rows) || !Number.isInteger(cols)) return null;
  if (boxes.length !== rows * cols || colors.length !== rows * cols) return null;
  // Version 1 and 2 links have no lines or marks: every box gets none.
  const edges = v3 ? parts[5] : '';
  const marks = v3 ? parts[6].split('-') : [];
  if (v3 && (edges.length !== rows * cols || marks.length !== rows * cols)) return null;
  const cells = boxes.map((box, i) => ({
    text: box === '_' || box === '*' ? '' : box,
    block: box === '*',
    color: COLORS[Number(colors[i])] || '', // a digit past the list means "no colour"
    edges: v3 ? Number(edges[i]) : 0, // cleanGrid turns anything that isn't 0 to 3 into 0
    marks: v3 && marks[i] !== '_' ? marks[i] : '',
  }));
  return cleanGrid({ rows: rows, cols: cols, cells: cells });
}

// True when nothing has been put in the grid yet: no text, no block, no
// colour, no thick line, no pencil mark.
function isBlankGrid(grid) {
  return grid.cells.every((cell) => cell.text === '' && !cell.block && cell.color === '' && cell.edges === 0 && cell.marks === '');
}

// ---------- my grids (the shelf) ----------
// Grids you saved by name, as a list of { id, name, grid }. The grid you're
// working on is separate; saving puts a COPY on the shelf.
const SHELF_LIMIT = 50;
const NAME_LIMIT = 40;

// Tidies a typed name: spaces at the ends removed, at most 40 characters.
// An empty name becomes "Grid 1", "Grid 2"... whichever is free.
function cleanName(typed, shelf) {
  const name = typeof typed === 'string' ? typed.trim().slice(0, NAME_LIMIT) : '';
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
  const shape = { rows: rows, cols: cols }; // all cleanEdges needs to know
  const cells = raw.cells.map((cell, i) => {
    if (!cell || typeof cell !== 'object') return emptyCell();
    const block = cell.block === true;
    return {
      text: block ? '' : cleanText(cell.text),
      block: block,
      color: !block && COLORS.includes(cell.color) ? cell.color : '',
      // Grids saved before lines and marks existed have neither: they get 0 and ''.
      edges: cleanEdges(cell.edges, shape, Math.floor(i / cols), i % cols),
      marks: block ? '' : cleanMarks(cell.marks),
    };
  });
  return { rows: rows, cols: cols, cells: cells };
}

// Makes these functions usable from tests.js (Node) and from the page.
// In the browser "module" doesn't exist, so the functions are just global.
if (typeof module !== 'undefined') {
  module.exports = {
    createGrid, indexOf, cleanText, setText, toggleBlock,
    setColor, clueNumbers, nextCell, previousCell, moveBy, cleanGrid,
    typeInto, wordCells, HISTORY_LIMIT, emptyHistory, record, undo, redo,
    encodeGrid, decodeGrid, decodeClues, isBlankGrid, mirrorOf, toggleBlockMirrored,
    SHELF_LIMIT, cleanName, addToShelf, removeFromShelf, cleanShelf,
    wordStarts, cleanClues, CLUE_LIMIT, SIZES,
    EDGE_RIGHT, EDGE_BOTTOM, hasEdge, toggleEdge, edgeFromTap, sudokuBox,
    setSudokuBoxes, clearEdges, hasSudokuBoxes, MARK_LIMIT, cleanMarks, toggleMark, clearMarks,
  };
}
