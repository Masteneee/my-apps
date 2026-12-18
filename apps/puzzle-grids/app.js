// app.js: the page. It keeps the current state, draws the grid, and turns
// taps and key presses into calls to the functions in logic.js.

// Everything the page needs to remember, in one object.
const saved = loadSaved();
const state = {
  grid: saved ? saved.grid : createGrid(9, 9),
  row: 0,
  col: 0,
  direction: saved ? saved.direction : 'across',
  showNumbers: saved ? saved.showNumbers : true,
  mirror: saved ? saved.mirror : false, // "Mirror blocks": a block also places its twin
  clues: saved ? saved.clues : { across: {}, down: {} }, // kept by start box, see wordStarts
  // The two modes for logic puzzles. Not saved: a reload starts with both off,
  // so nobody opens the app and wonders why their letters come out tiny.
  pencil: false, // typing goes into the box's corner marks
  lines: false, // tapping near a box's side draws a thick line
};

const board = document.getElementById('board');
const typing = document.getElementById('typing');
const statusLine = document.getElementById('status');
const directionButton = document.getElementById('direction');
const numbersBox = document.getElementById('numbers');
const mirrorBox = document.getElementById('mirror');
const rowsSelect = document.getElementById('rows');
const colsSelect = document.getElementById('cols');
const swatches = document.querySelectorAll('.swatch');
const undoButton = document.getElementById('undo');
const redoButton = document.getElementById('redo');
const pencilButton = document.getElementById('pencil');
const linesButton = document.getElementById('lines');
const sudokuButton = document.getElementById('sudoku');

// Undo and redo (see the history functions in logic.js). Kept in memory only:
// a reload starts a fresh history, but the grid itself is saved.
let undoHistory = emptyHistory();

// The hidden text box always holds one space. Phones don't tell us reliably
// which key was pressed, but they do change the text box: if the space is
// gone, that was a backspace; if there's more than the space, that's what
// was typed. This trick works the same on Android, iPhone and a computer.
const SENTINEL = ' ';

// ---------- drawing ----------

// Rebuilds the grid's boxes. At most 25 x 25 = 625 buttons, which a phone
// redraws faster than you can see, so there's no need for anything cleverer.
function render() {
  const grid = state.grid;
  const numbers = clueNumbers(grid);
  const word = wordCells(grid, state.row, state.col, state.direction);
  const selected = indexOf(grid, state.row, state.col);

  // The CSS uses --cols to size the columns and the letters.
  board.style.setProperty('--cols', grid.cols);
  board.style.setProperty('--rows', grid.rows); // used by the print size
  board.replaceChildren(); // empties the board

  grid.cells.forEach((cell, i) => {
    const box = document.createElement('button');
    box.type = 'button';
    box.className = 'cell';
    box.dataset.index = i;
    if (cell.block) box.classList.add('is-block');
    if (cell.color) box.classList.add('color-' + cell.color);
    if (word.includes(i)) box.classList.add('in-word');
    if (i === selected) box.classList.add('is-selected');
    // Thick lines on each side (style.css draws them). A line between two
    // boxes is drawn by both, so it looks the same from either side.
    const row = Math.floor(i / grid.cols);
    const col = i % grid.cols;
    ['top', 'right', 'bottom', 'left'].forEach((side) => {
      if (hasEdge(grid, row, col, side)) box.classList.add('edge-' + side);
    });

    if (state.showNumbers && numbers[i] > 0) {
      const number = document.createElement('span');
      number.className = 'num';
      number.textContent = numbers[i];
      box.appendChild(number);
    }
    const letter = document.createElement('span');
    letter.className = 'letter';
    // textContent, never innerHTML: whatever is in a box is shown as plain text.
    letter.textContent = cell.text;
    box.appendChild(letter);

    if (cell.marks) {
      const marks = document.createElement('span');
      marks.className = 'marks';
      marks.textContent = cell.marks;
      box.appendChild(marks);
    }

    // What a screen reader says for this box, e.g. "Row 2, column 5, A, notes 1 4".
    const notes = cell.marks ? ', notes ' + cell.marks.split('').join(' ') : '';
    box.setAttribute('aria-label', 'Row ' + (row + 1) + ', column ' + (col + 1) + ', ' + (cell.block ? 'block' : cell.text || 'empty') + notes);
    board.appendChild(box);
  });

  directionButton.textContent = state.direction === 'down' ? 'Down ↓' : 'Across →';
  numbersBox.checked = state.showNumbers;
  mirrorBox.checked = state.mirror;
  undoButton.disabled = undoHistory.past.length === 0;
  redoButton.disabled = undoHistory.future.length === 0;
  pencilButton.setAttribute('aria-pressed', state.pencil ? 'true' : 'false');
  linesButton.setAttribute('aria-pressed', state.lines ? 'true' : 'false');
  // The same button adds the boxes, or takes them away once they're there.
  sudokuButton.textContent = hasSudokuBoxes(grid) ? 'Remove boxes' : 'Sudoku boxes';
  board.classList.toggle('drawing-lines', state.lines);

  renderClues();

  // Ring the swatch that matches the selected box's colour.
  const selectedColor = grid.cells[selected].color;
  swatches.forEach((swatch) => {
    swatch.setAttribute('aria-pressed', swatch.dataset.color === selectedColor ? 'true' : 'false');
  });
}

// ---------- clue list ----------

// The clue boxes are only rebuilt when the WORDS change (a block added, a new
// grid), not on every letter: rebuilding would throw away the text box you're
// typing a clue in. "cluesShape" remembers which words the list was built for.
let cluesShape = '';

// Which clues go with which grid, so Undo after Open or Start over brings
// back your own clues with your own grid. A WeakMap is a list of pairs whose
// keys are objects (here, grids); old grids nobody uses any more are
// forgotten by the browser on their own.
const cluesFor = new WeakMap();

// Call before swapping in other clues (Open, Start over, a shared link).
function rememberClues() {
  cluesFor.set(state.grid, state.clues);
}

function renderClues() {
  const words = wordStarts(state.grid);
  const shape = JSON.stringify(words);
  if (shape === cluesShape) return;
  cluesShape = shape;
  fillClueList(document.getElementById('clues-across'), words.across, 'across');
  fillClueList(document.getElementById('clues-down'), words.down, 'down');
}

function fillClueList(list, words, direction) {
  list.replaceChildren();
  words.forEach((word) => {
    const item = document.createElement('li');
    const label = document.createElement('label');
    label.className = 'clue-number';
    label.textContent = word.number;
    const box = document.createElement('input');
    box.type = 'text';
    box.className = 'clue-text';
    box.maxLength = CLUE_LIMIT;
    box.id = 'clue-' + direction + '-' + word.index;
    label.htmlFor = box.id;
    box.placeholder = word.length + ' letters';
    box.value = state.clues[direction][word.index] || '';
    box.addEventListener('input', () => {
      if (box.value.trim() === '') delete state.clues[direction][word.index];
      else state.clues[direction][word.index] = box.value;
      save(state);
    });
    item.append(label, box);
    list.appendChild(item);
  });
}

// Every change goes through here: remember the old grid for undo, keep the
// new one, save it, redraw. If nothing changed (a symbol typed, Erase on an
// empty box), there's nothing to undo, so the history is left alone.
function commit(newGrid) {
  if (newGrid === state.grid) return;
  if (!cluesFor.has(state.grid)) cluesFor.set(state.grid, state.clues);
  undoHistory = record(undoHistory, state.grid);
  state.grid = newGrid;
  if (save(state)) {
    statusLine.textContent = '';
  } else {
    statusLine.textContent = "This browser won't let the page save. Your grid is gone if you close it.";
  }
  render();
  keepTyping();
}

// Pressing a tool button moves the focus to that button, so the next key
// would go nowhere and a phone would close its keyboard. This hands the focus
// back to the hidden text box, once you've started using the grid.
function keepTyping() {
  if (hasTapped) typing.focus({ preventScroll: true });
}

function moveTo(position) {
  state.row = position.row;
  state.col = position.col;
  lastDigitBox = -1;
  render();
}

// ---------- tapping the grid ----------

let hasTapped = false; // becomes true after the first tap on a box

// The box where a digit was JUST typed (-1 for none). A second digit joins it
// only there, so typing 7 in a box that already says 5 gives 7, not 57.
let lastDigitBox = -1;

board.addEventListener('click', (event) => {
  // The tap may land on the small number or letter inside a box, so climb up
  // to the box itself. closest() finds the nearest parent that matches.
  const box = event.target.closest('.cell');
  if (!box) return;
  const i = Number(box.dataset.index);
  const row = Math.floor(i / state.grid.cols);
  const col = i % state.grid.cols;

  // Lines mode: a tap near a side of the box draws (or removes) a thick line
  // there. We work out WHERE in the box the tap landed, as a share of its
  // width and height (0 = left/top, 1 = right/bottom). event.detail is 0 when
  // the "click" came from the keyboard (Enter), which has no position.
  if (state.lines && event.detail > 0) {
    const rect = box.getBoundingClientRect();
    const side = edgeFromTap((event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height);
    if (side) {
      state.row = row;
      state.col = col;
      hasTapped = true;
      commit(toggleEdge(state.grid, row, col, side));
      render(); // the cursor moved even if the tap was on the frame (no change)
      return;
    }
  }

  // Tapping the box that's already selected flips across/down. Not on the very
  // first tap, though: the cursor starts on the top-left box, and tapping it
  // to begin shouldn't secretly switch you to "down".
  const sameBox = row === state.row && col === state.col;
  if (sameBox && hasTapped && !state.grid.cells[i].block) {
    toggleDirection();
  } else {
    moveTo({ row: row, col: col });
  }
  hasTapped = true;
  // Focus the hidden text box so the phone opens its keyboard.
  typing.value = SENTINEL;
  typing.focus({ preventScroll: true });
});

function toggleDirection() {
  state.direction = state.direction === 'down' ? 'across' : 'down';
  save(state);
  render();
  keepTyping();
}

// ---------- typing ----------

typing.addEventListener('input', () => {
  const value = typing.value;
  typing.value = SENTINEL; // put the space back for the next key

  if (value.length < SENTINEL.length) {
    backspace();
    return;
  }
  // replace() rather than slice(): on a computer the text cursor can end up
  // before the space (after the Home key), and the letter would be lost.
  const typed = value.replace(SENTINEL, '');
  const i = indexOf(state.grid, state.row, state.col);
  if (state.grid.cells[i].block) return;

  // Pencil mode: each character is added to (or taken from) the corner
  // marks, and the cursor stays put, because you jot several in one box.
  if (state.pencil) {
    let marked = state.grid;
    for (const ch of typed) marked = toggleMark(marked, state.row, state.col, ch);
    commit(marked);
    return;
  }

  // Phones sometimes send a whole word at once (autocomplete): use each character.
  // The changes go into a local copy first, and commit() keeps it at the end,
  // so one burst of typing is one step to undo.
  let grid = state.grid;
  for (const ch of typed) {
    const cellIndex = indexOf(grid, state.row, state.col);
    const oldText = cellIndex === lastDigitBox ? grid.cells[cellIndex].text : '';
    const result = typeInto(oldText, ch);
    if (result.text === oldText && !result.advance && oldText === '') continue; // a symbol: ignore it
    grid = setText(grid, state.row, state.col, result.text);
    lastDigitBox = result.advance ? -1 : cellIndex;
    if (result.advance) {
      const next = nextCell(grid, state.row, state.col, state.direction);
      state.row = next.row;
      state.col = next.col;
    }
  }
  commit(grid);
  render(); // the cursor may have moved even when nothing was written
});

// Backspace: empty this box, or if it's already empty, step back and empty that one.
function backspace() {
  lastDigitBox = -1;
  // In pencil mode, Backspace clears this box's marks and stays here.
  if (state.pencil) {
    commit(clearMarks(state.grid, state.row, state.col));
    return;
  }
  const i = indexOf(state.grid, state.row, state.col);
  if (state.grid.cells[i].text === '') {
    const back = previousCell(state.grid, state.row, state.col, state.direction);
    state.row = back.row;
    state.col = back.col;
  }
  commit(setText(state.grid, state.row, state.col, ''));
  render(); // the cursor may have stepped back even when no box changed
}

// Arrow keys on a computer. On a phone these keys don't exist, so nothing happens.
typing.addEventListener('keydown', (event) => {
  const moves = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
  const step = moves[event.key];
  if (!step) return;
  event.preventDefault(); // stop the arrow from moving the text cursor instead
  // An arrow along the other direction also switches direction, like most crossword apps.
  const wantsDown = step[0] !== 0;
  if (wantsDown !== (state.direction === 'down')) {
    state.direction = wantsDown ? 'down' : 'across';
    save(state);
  }
  moveTo(moveBy(state.grid, state.row, state.col, step[0], step[1]));
});

// Ctrl+Z / Ctrl+Y (Cmd on a Mac), and Ctrl+Shift+Z for redo too. Listened
// for on the whole page, not just the hidden text box, so they still work
// after pressing a button like Start over (which keeps the focus).
document.addEventListener('keydown', (event) => {
  if (!(event.ctrlKey || event.metaKey) || typeof event.key !== 'string') return;
  if (event.target.classList && event.target.classList.contains('clue-text')) return; // the clue box's own undo
  const key = event.key.toLowerCase();
  if (key === 'z' && !event.shiftKey) {
    event.preventDefault();
    stepHistory(undo);
  } else if (key === 'y' || (key === 'z' && event.shiftKey)) {
    event.preventDefault();
    stepHistory(redo);
  }
});

// Keep the space in the box even if something else changed it.
typing.addEventListener('focus', () => {
  typing.value = SENTINEL;
});

// ---------- tools ----------

// Undo or redo: "step" is the undo or redo function from logic.js.
function stepHistory(step) {
  const result = step(undoHistory, state.grid);
  if (!result) return;
  undoHistory = result.history;
  cluesFor.set(state.grid, state.clues); // so redo brings these clues back too
  state.grid = result.grid;
  const clues = cluesFor.get(state.grid);
  if (clues && clues !== state.clues) {
    state.clues = clues;
    cluesShape = ''; // other clues: rebuild the boxes
  }
  // The grid we went back to may be smaller (after Start over): keep the cursor inside.
  state.row = Math.min(state.row, state.grid.rows - 1);
  state.col = Math.min(state.col, state.grid.cols - 1);
  lastDigitBox = -1;
  showSize(state.grid);
  save(state);
  render();
  keepTyping();
}

undoButton.addEventListener('click', () => stepHistory(undo));
redoButton.addEventListener('click', () => stepHistory(redo));

directionButton.addEventListener('click', toggleDirection);

document.getElementById('block').addEventListener('click', () => {
  const flip = state.mirror ? toggleBlockMirrored : toggleBlock;
  commit(flip(state.grid, state.row, state.col));
});

// Erase empties the box: text, colour and marks. Thick lines stay, because
// they belong to the shape of the puzzle (Lines mode takes them off).
document.getElementById('erase').addEventListener('click', () => {
  const cleared = clearMarks(setText(state.grid, state.row, state.col, ''), state.row, state.col);
  commit(setColor(cleared, state.row, state.col, ''));
});

pencilButton.addEventListener('click', () => {
  state.pencil = !state.pencil;
  statusLine.textContent = state.pencil ? 'Pencil on: what you type goes in the corner. Type it again to take it away.' : '';
  render();
  keepTyping();
});

linesButton.addEventListener('click', () => {
  state.lines = !state.lines;
  statusLine.textContent = state.lines ? 'Lines on: tap near the side of a box to draw or remove a thick line.' : '';
  render();
  keepTyping();
});

sudokuButton.addEventListener('click', () => {
  if (hasSudokuBoxes(state.grid)) {
    commit(clearEdges(state.grid));
    return;
  }
  if (!sudokuBox(state.grid)) {
    statusLine.textContent = 'Sudoku boxes need a square grid that splits evenly, like 4, 6, 8 or 9. Pick one under New grid.';
    return;
  }
  commit(setSudokuBoxes(state.grid));
});

swatches.forEach((swatch) => {
  swatch.addEventListener('click', () => {
    commit(setColor(state.grid, state.row, state.col, swatch.dataset.color));
  });
});

mirrorBox.addEventListener('change', () => {
  state.mirror = mirrorBox.checked;
  save(state);
  render();
});

numbersBox.addEventListener('change', () => {
  state.showNumbers = numbersBox.checked;
  save(state);
  render();
});

// Fill the two size menus (rows and columns) from SIZES in logic.js.
[rowsSelect, colsSelect].forEach((select) => {
  SIZES.forEach((size) => {
    const option = document.createElement('option');
    option.value = size;
    option.textContent = size;
    select.appendChild(option);
  });
});

// Shows a grid's size in the menus. A size that isn't in the list (a shared
// 4 x 20, say) leaves that menu as it was.
function showSize(grid) {
  if (SIZES.includes(grid.rows)) rowsSelect.value = grid.rows;
  if (SIZES.includes(grid.cols)) colsSelect.value = grid.cols;
}
rowsSelect.value = 9;
colsSelect.value = 9;
showSize(state.grid);

document.getElementById('new').addEventListener('click', () => {
  const rows = Number(rowsSelect.value);
  const cols = Number(colsSelect.value);
  // confirm() shows the browser's own yes/no box.
  if (!confirm('Start over with an empty ' + rows + ' × ' + cols + ' grid? Undo brings this one back until you reload.')) return;
  state.row = 0;
  state.col = 0;
  state.direction = 'across';
  hasTapped = false; // so tapping the top-left box to begin doesn't flip to down
  rememberClues();
  state.clues = { across: {}, down: {} }; // new grid, new clues
  cluesShape = '';
  commit(createGrid(rows, cols));
});

// ---------- printing ----------

// The browser's own print window does the work (and "Save as PDF" in it saves
// a file). style.css has an @media print part that hides everything but the
// grid. "Print blank" adds a class to the page first, and that CSS hides the
// letters, so you get an empty puzzle with its numbers to hand out.
document.getElementById('print').addEventListener('click', () => {
  // Some in-app browsers never send "afterprint", so make sure a Print blank
  // from before can't leave the letters hidden.
  document.body.classList.remove('print-blank');
  window.print();
});
document.getElementById('print-blank').addEventListener('click', () => {
  document.body.classList.add('print-blank');
  window.print();
});
// "afterprint" fires when the print window closes, printed or cancelled.
window.addEventListener('afterprint', () => document.body.classList.remove('print-blank'));

// ---------- share links ----------

// Builds a link with the whole grid after "#g=". The part after # never
// leaves the phone when the page loads (browsers don't send it to the
// server), so the grid isn't stored anywhere but in the link itself.
function shareLink() {
  const page = location.href.split('#')[0];
  // encodeURIComponent turns É and other special letters into %C3%89 so the link stays valid.
  return page + '#g=' + encodeURIComponent(encodeGrid(state.grid, state.clues));
}

document.getElementById('share').addEventListener('click', async () => {
  const link = shareLink();
  // On a phone, open the share sheet (Messages, WhatsApp...). On a computer,
  // copy the link. If both are refused, show the link so it can be copied by hand.
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Quadrillé', url: link });
      return;
    } catch (error) {
      if (error.name === 'AbortError') return; // closed the share sheet: fine
    }
  }
  try {
    await navigator.clipboard.writeText(link);
    statusLine.textContent = 'Link copied. Whoever opens it gets a copy of this grid.';
  } catch (error) {
    statusLine.textContent = 'Copy this link: ' + link;
  }
});

// Opening a shared link: the grid in the link replaces yours, and Undo brings
// yours back. Then the #g= part is removed from the address, so a reload
// doesn't open the shared grid again on top of your edits.
function openSharedLink() {
  if (!location.hash.startsWith('#g=')) return;
  let shared = null;
  let sharedClues = { across: {}, down: {} };
  try {
    const text = decodeURIComponent(location.hash.slice(3));
    shared = decodeGrid(text);
    sharedClues = decodeClues(text);
  } catch (error) {
    shared = null; // a broken %-code makes decodeURIComponent throw
  }
  try {
    window.history.replaceState(null, '', location.pathname + location.search);
  } catch (error) {
    // Some browsers refuse this on a file opened from disk: harmless.
  }
  if (!shared) {
    statusLine.textContent = "That link doesn't hold a grid (maybe it was cut short). Here's yours.";
    return;
  }
  // Undo only lasts until the tab is closed, so ask before replacing a grid
  // you've worked on. An untouched grid is replaced without asking.
  if (!isBlankGrid(state.grid) && !confirm('Open the shared grid? It replaces yours on this device (Undo brings yours back until you close the page).')) {
    statusLine.textContent = 'Kept your grid.';
    return;
  }
  state.row = 0;
  state.col = 0;
  hasTapped = false;
  rememberClues();
  state.clues = sharedClues; // version 1 links have none
  cluesShape = '';
  commit(shared); // commit() puts your own grid in the undo list first
  showSize(shared);
  statusLine.textContent = 'Opened a shared grid. Undo brings yours back.';
}

// ---------- my grids (the shelf) ----------

let shelf = loadShelf();
const shelfList = document.getElementById('shelf-list');

// Draws the list of saved grids: name, size, Open and Delete.
function renderShelf() {
  shelfList.replaceChildren();
  if (shelf.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'shelf-empty';
    empty.textContent = 'Nothing saved yet. "Save this grid" keeps a copy here under a name.';
    shelfList.appendChild(empty);
    return;
  }
  shelf.forEach((entry) => {
    const item = document.createElement('li');
    const name = document.createElement('span');
    name.className = 'shelf-name';
    name.textContent = entry.name; // textContent: a name is shown as plain text
    const size = document.createElement('span');
    size.className = 'shelf-size';
    size.textContent = entry.grid.rows + ' × ' + entry.grid.cols;
    const open = document.createElement('button');
    open.type = 'button';
    open.className = 'tool';
    open.textContent = 'Open';
    open.addEventListener('click', () => openFromShelf(entry));
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'tool';
    remove.textContent = 'Delete';
    remove.addEventListener('click', () => deleteFromShelf(entry));
    item.append(name, size, open, remove);
    shelfList.appendChild(item);
  });
}

// Returns true if the browser kept it.
function storeShelf(newShelf) {
  shelf = newShelf;
  const ok = saveShelf(shelf);
  if (!ok) {
    statusLine.textContent = "This browser won't let the page save your grids.";
  }
  renderShelf();
  return ok;
}

document.getElementById('save-grid').addEventListener('click', () => {
  // prompt() is the browser's own "type a name" box; null means Cancel.
  const typed = prompt('Name for this grid (the same name replaces the old copy):', '');
  if (typed === null) return;
  // A short random id, so two grids with similar names never get mixed up.
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  if (storeShelf(addToShelf(shelf, typed, state.grid, id, state.clues))) {
    statusLine.textContent = 'Saved as "' + shelf[0].name + '".';
  }
});

// Opening a saved grid replaces the one you're working on; Undo brings it back.
function openFromShelf(entry) {
  if (!isBlankGrid(state.grid) && !confirm('Open "' + entry.name + '"? It replaces the grid you are working on (Undo brings it back until you close the page).')) return;
  state.row = 0;
  state.col = 0;
  hasTapped = false;
  rememberClues();
  state.clues = cleanClues(entry.clues); // a fresh copy, so typing a clue doesn't change the saved one
  cluesShape = ''; // rebuild the clue boxes even if the words look the same
  commit(entry.grid);
  save(state); // commit() skips saving when it's the grid you just saved, but the clues changed
  render(); // ...and skips the redraw, but the cursor moved
  showSize(entry.grid);
  statusLine.textContent = 'Opened "' + entry.name + '".';
}

function deleteFromShelf(entry) {
  if (!confirm('Delete "' + entry.name + '" from My grids? This can\'t be undone.')) return;
  storeShelf(removeFromShelf(shelf, entry.id));
}

renderShelf();
render();
openSharedLink();
// A shared link opened in a tab where the app is already open doesn't reload
// the page; it only changes the part after #. "hashchange" catches that.
window.addEventListener('hashchange', openSharedLink);
