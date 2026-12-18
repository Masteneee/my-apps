// tests.js: checks the pure functions in logic.js.
// Run it with: node tests.js
// No test library: Node's built-in "assert" throws an error when something
// isn't what we expected, and the little runner below counts the results.

const assert = require('assert');
const logic = require('./logic.js');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed += 1;
  } catch (error) {
    failed += 1;
    console.log('FAIL: ' + name);
    console.log('   ' + error.message.split('\n').join('\n   '));
  }
}

// Builds a grid from a picture: '#' is a block, '.' is a white cell.
// Much easier to read in a test than a list of 25 objects.
function gridFrom(lines) {
  let grid = logic.createGrid(lines.length, lines[0].length);
  lines.forEach((line, row) => {
    [...line].forEach((ch, col) => {
      if (ch === '#') grid = logic.toggleBlock(grid, row, col);
    });
  });
  return grid;
}

// ---------- createGrid ----------

test('createGrid makes rows x cols empty white cells', () => {
  const grid = logic.createGrid(3, 4);
  assert.strictEqual(grid.cells.length, 12);
  assert.deepStrictEqual(grid.cells[11], { text: '', block: false, color: '', edges: 0, marks: '' });
});

// ---------- cleanText ----------

test('cleanText: uppercase, accents kept', () => {
  assert.strictEqual(logic.cleanText('a'), 'A');
  assert.strictEqual(logic.cleanText('é'), 'É');
});

test('cleanText: numbers up to 2 characters', () => {
  assert.strictEqual(logic.cleanText('12'), '12');
  assert.strictEqual(logic.cleanText('123'), '12');
});

test('cleanText: drops spaces, symbols and non-strings', () => {
  assert.strictEqual(logic.cleanText(' <b> '), 'B');
  assert.strictEqual(logic.cleanText('!?'), '');
  assert.strictEqual(logic.cleanText(42), '');
  assert.strictEqual(logic.cleanText(undefined), '');
});

// ---------- setText, toggleBlock, setColor ----------

test('setText writes in a cell and leaves the old grid alone', () => {
  const before = logic.createGrid(3, 3);
  const after = logic.setText(before, 1, 2, 'x');
  assert.strictEqual(after.cells[5].text, 'X');
  assert.strictEqual(before.cells[5].text, '', 'the original grid must not change');
});

test('setText on a block does nothing', () => {
  const grid = gridFrom(['#..', '...', '...']);
  assert.strictEqual(logic.setText(grid, 0, 0, 'A').cells[0].text, '');
});

test('toggleBlock clears text and colour, and toggles back to white', () => {
  let grid = logic.createGrid(3, 3);
  grid = logic.setText(grid, 0, 0, 'A');
  grid = logic.setColor(grid, 0, 0, 'mint');
  grid = logic.toggleBlock(grid, 0, 0);
  assert.deepStrictEqual(grid.cells[0], { text: '', block: true, color: '', edges: 0, marks: '' });
  grid = logic.toggleBlock(grid, 0, 0);
  assert.strictEqual(grid.cells[0].block, false);
});

test('setColor accepts known colours, refuses unknown ones and blocks', () => {
  let grid = logic.createGrid(3, 3);
  grid = logic.setColor(grid, 0, 1, 'sky');
  assert.strictEqual(grid.cells[1].color, 'sky');
  assert.strictEqual(logic.setColor(grid, 0, 1, 'red; background:url(x)'), grid);
  grid = logic.setColor(grid, 0, 1, ''); // '' means "no colour"
  assert.strictEqual(grid.cells[1].color, '');
  const blocked = gridFrom(['#..', '...', '...']);
  assert.strictEqual(logic.setColor(blocked, 0, 0, 'sun').cells[0].color, '');
});

// ---------- clueNumbers ----------

test('clueNumbers: an open 3x3 grid numbers the top row and left column', () => {
  const numbers = logic.clueNumbers(logic.createGrid(3, 3));
  // 1 2 3
  // 4 . .
  // 5 . .
  assert.deepStrictEqual(numbers, [1, 2, 3, 4, 0, 0, 5, 0, 0]);
});

test('clueNumbers: blocks start new words, single white cells get no number', () => {
  const grid = gridFrom([
    '..#..',
    '.....',
    '#.#.#',
  ]);
  // Row 0: (0,0) across+down = 1, (0,1) down = 2, (0,3) across+down = 3, (0,4) down = 4
  // Row 1: (1,0) across = 5; (1,2) starts down? above is a block, below is a block -> no
  // Row 2: (2,1) and (2,3) are single cells between blocks -> no number
  assert.deepStrictEqual(logic.clueNumbers(grid), [
    1, 2, 0, 3, 4,
    5, 0, 0, 0, 0,
    0, 0, 0, 0, 0,
  ]);
});

test('clueNumbers: a cell below a block starts a down word', () => {
  const grid = gridFrom([
    '.#.',
    '...',
    '...',
  ]);
  // (1,1) has a block above and white below, so it starts a down word.
  const numbers = logic.clueNumbers(grid);
  assert.strictEqual(numbers[logic.indexOf(grid, 1, 1)], 4);
});

// ---------- moving the cursor ----------

test('nextCell moves across or down, and stays put at a block or the edge', () => {
  const grid = gridFrom(['..#', '...', '...']);
  assert.deepStrictEqual(logic.nextCell(grid, 0, 0, 'across'), { row: 0, col: 1 });
  assert.deepStrictEqual(logic.nextCell(grid, 0, 1, 'across'), { row: 0, col: 1 }, 'block on the right');
  assert.deepStrictEqual(logic.nextCell(grid, 1, 2, 'across'), { row: 1, col: 2 }, 'right edge');
  assert.deepStrictEqual(logic.nextCell(grid, 0, 0, 'down'), { row: 1, col: 0 });
  assert.deepStrictEqual(logic.nextCell(grid, 2, 0, 'down'), { row: 2, col: 0 }, 'bottom edge');
});

test('previousCell steps back the same way', () => {
  const grid = gridFrom(['#..', '...', '...']);
  assert.deepStrictEqual(logic.previousCell(grid, 0, 2, 'across'), { row: 0, col: 1 });
  assert.deepStrictEqual(logic.previousCell(grid, 0, 1, 'across'), { row: 0, col: 1 }, 'block on the left');
  assert.deepStrictEqual(logic.previousCell(grid, 2, 1, 'down'), { row: 1, col: 1 });
});

test('moveBy can land on a block but never leaves the grid', () => {
  const grid = gridFrom(['#..', '...', '...']);
  assert.deepStrictEqual(logic.moveBy(grid, 0, 1, 0, -1), { row: 0, col: 0 });
  assert.deepStrictEqual(logic.moveBy(grid, 0, 0, -1, 0), { row: 0, col: 0 });
});

// ---------- typeInto and wordCells ----------

test('typeInto: a letter replaces the box and moves on', () => {
  assert.deepStrictEqual(logic.typeInto('B', 'a'), { text: 'A', advance: true });
});

test('typeInto: digits stay and build up to 2 digits, a third starts over', () => {
  assert.deepStrictEqual(logic.typeInto('', '1'), { text: '1', advance: false });
  assert.deepStrictEqual(logic.typeInto('1', '2'), { text: '12', advance: false });
  assert.deepStrictEqual(logic.typeInto('12', '3'), { text: '3', advance: false });
  assert.deepStrictEqual(logic.typeInto('A', '7'), { text: '7', advance: false });
});

test('typeInto: a symbol changes nothing', () => {
  assert.deepStrictEqual(logic.typeInto('A', '?'), { text: 'A', advance: false });
});

test('wordCells finds the whole run of white cells around the cursor', () => {
  const grid = gridFrom([
    '.#...',
    '.....',
    '..#..',
  ]);
  assert.deepStrictEqual(logic.wordCells(grid, 0, 3, 'across'), [2, 3, 4]);
  assert.deepStrictEqual(logic.wordCells(grid, 1, 2, 'down'), [2, 7]);
  assert.deepStrictEqual(logic.wordCells(grid, 0, 1, 'across'), [], 'on a block');
});

// ---------- undo and redo ----------

test('undo brings back the grid before a change, redo goes forward again', () => {
  const g0 = logic.createGrid(3, 3);
  const g1 = logic.setText(g0, 0, 0, 'A');
  const g2 = logic.setText(g1, 0, 1, 'B');
  let history = logic.record(logic.emptyHistory(), g0);
  history = logic.record(history, g1);

  const back = logic.undo(history, g2);
  assert.strictEqual(back.grid, g1);
  const back2 = logic.undo(back.history, back.grid);
  assert.strictEqual(back2.grid, g0);
  assert.strictEqual(logic.undo(back2.history, back2.grid), null, 'nothing left to undo');

  const forward = logic.redo(back2.history, back2.grid);
  assert.strictEqual(forward.grid, g1);
  assert.strictEqual(logic.redo(forward.history, forward.grid).grid, g2);
});

test('a new change after an undo wipes the redo list', () => {
  const g0 = logic.createGrid(3, 3);
  const g1 = logic.setText(g0, 0, 0, 'A');
  const back = logic.undo(logic.record(logic.emptyHistory(), g0), g1);
  const history = logic.record(back.history, back.grid);
  assert.strictEqual(logic.redo(history, g1), null);
});

test('the history keeps at most HISTORY_LIMIT grids', () => {
  let history = logic.emptyHistory();
  const grid = logic.createGrid(3, 3);
  for (let i = 0; i < logic.HISTORY_LIMIT + 20; i += 1) history = logic.record(history, grid);
  assert.strictEqual(history.past.length, logic.HISTORY_LIMIT);
});

test('a change that changes nothing gives back the same grid (no empty undo step)', () => {
  let grid = logic.createGrid(3, 3);
  assert.strictEqual(logic.setText(grid, 0, 0, ''), grid, 'erase an empty box');
  grid = logic.setColor(grid, 0, 0, 'sun');
  assert.strictEqual(logic.setColor(grid, 0, 0, 'sun'), grid, 'same colour twice');
  grid = logic.setText(grid, 0, 1, 'C');
  assert.strictEqual(logic.setText(grid, 0, 1, 'c'), grid, 'C typed over C');
});

test('isBlankGrid is true only for an untouched grid', () => {
  const grid = logic.createGrid(3, 3);
  assert.strictEqual(logic.isBlankGrid(grid), true);
  assert.strictEqual(logic.isBlankGrid(logic.setText(grid, 1, 1, 'A')), false);
  assert.strictEqual(logic.isBlankGrid(logic.toggleBlock(grid, 1, 1)), false);
  assert.strictEqual(logic.isBlankGrid(logic.setColor(grid, 1, 1, 'sky')), false);
});

test('mirrorOf finds the twin through the centre', () => {
  const grid = logic.createGrid(5, 5);
  assert.deepStrictEqual(logic.mirrorOf(grid, 0, 1), { row: 4, col: 3 });
  assert.deepStrictEqual(logic.mirrorOf(grid, 2, 2), { row: 2, col: 2 }, 'the centre is its own twin');
});

test('toggleBlockMirrored places and removes both twins together', () => {
  let grid = logic.createGrid(5, 5);
  grid = logic.toggleBlockMirrored(grid, 0, 1);
  assert.strictEqual(grid.cells[logic.indexOf(grid, 0, 1)].block, true);
  assert.strictEqual(grid.cells[logic.indexOf(grid, 4, 3)].block, true);
  grid = logic.toggleBlockMirrored(grid, 4, 3);
  assert.strictEqual(grid.cells[logic.indexOf(grid, 0, 1)].block, false);
  assert.strictEqual(grid.cells[logic.indexOf(grid, 4, 3)].block, false);
  grid = logic.toggleBlockMirrored(grid, 2, 2);
  assert.strictEqual(grid.cells[logic.indexOf(grid, 2, 2)].block, true, 'centre box');
});

test('toggleBlockMirrored makes the twin match even if it did not before', () => {
  let grid = logic.toggleBlock(logic.createGrid(5, 5), 4, 4); // only the twin is black
  grid = logic.toggleBlockMirrored(grid, 0, 0); // (0,0) turns black, so the twin stays black
  assert.strictEqual(grid.cells[0].block, true);
  assert.strictEqual(grid.cells[24].block, true);
});

test('mirrorOf works on a rectangular grid', () => {
  const grid = logic.createGrid(5, 13);
  assert.deepStrictEqual(logic.mirrorOf(grid, 0, 1), { row: 4, col: 11 });
  assert.deepStrictEqual(logic.mirrorOf(grid, 2, 6), { row: 2, col: 6 }, 'centre of a 5 x 13');
});

// ---------- my grids (the shelf) ----------

test('addToShelf puts the newest first and replaces a grid with the same name', () => {
  const a = logic.createGrid(5, 5);
  const b = logic.setText(a, 0, 0, 'B');
  let shelf = logic.addToShelf([], 'Monday', a, 'id1');
  shelf = logic.addToShelf(shelf, '  Tuesday ', a, 'id2');
  assert.deepStrictEqual(shelf.map((e) => e.name), ['Tuesday', 'Monday']);
  shelf = logic.addToShelf(shelf, 'monday', b, 'id3');
  assert.deepStrictEqual(shelf.map((e) => e.name), ['monday', 'Tuesday']);
  assert.strictEqual(shelf[0].grid, b);
});

test('addToShelf keeps a copy of the clues, not the live object', () => {
  const clues = { across: { 0: 'Feline pet' }, down: {} };
  const shelf = logic.addToShelf([], 'A', logic.createGrid(5, 5), 'a', clues);
  clues.across[0] = 'changed later';
  assert.strictEqual(shelf[0].clues.across[0], 'Feline pet');
  assert.deepStrictEqual(logic.addToShelf([], 'B', logic.createGrid(5, 5), 'b')[0].clues, { across: {}, down: {} });
});

test('cleanName: empty names get a number, long names are cut', () => {
  assert.strictEqual(logic.cleanName('   ', [{ name: 'Grid 1' }, { name: 'Monday' }]), 'Grid 2');
  assert.strictEqual(logic.cleanName('', [{ name: 'Grid 2' }]), 'Grid 1', 'a free number, not the count + 1');
  assert.strictEqual(logic.cleanName(null, []), 'Grid 1');
  assert.strictEqual(logic.cleanName('x'.repeat(60), []).length, 40);
});

test('removeFromShelf takes out one grid by id', () => {
  const grid = logic.createGrid(5, 5);
  const shelf = logic.addToShelf(logic.addToShelf([], 'A', grid, 'a'), 'B', grid, 'b');
  assert.deepStrictEqual(logic.removeFromShelf(shelf, 'a').map((e) => e.id), ['b']);
});

test('the shelf keeps at most SHELF_LIMIT grids', () => {
  let shelf = [];
  const grid = logic.createGrid(3, 3);
  for (let i = 0; i < logic.SHELF_LIMIT + 5; i += 1) shelf = logic.addToShelf(shelf, 'G' + i, grid, 'id' + i);
  assert.strictEqual(shelf.length, logic.SHELF_LIMIT);
  assert.strictEqual(shelf[0].name, 'G' + (logic.SHELF_LIMIT + 4), 'the newest stays');
});

test('cleanShelf drops broken entries and keeps good ones', () => {
  const good = { id: 'ok', name: 'Good', grid: logic.createGrid(5, 5) };
  const clean = logic.cleanShelf([good, null, { id: 1, name: 'x', grid: good.grid }, { id: 'b', name: 'Bad', grid: { rows: 2 } }]);
  assert.deepStrictEqual(clean.map((e) => e.id), ['ok']);
  assert.deepStrictEqual(clean[0].clues, { across: {}, down: {} }, 'older saves without clues still load');
  assert.deepStrictEqual(logic.cleanShelf('nope'), []);
});

// ---------- clue list ----------

test('wordStarts lists across and down words with number, start box and length', () => {
  const grid = gridFrom([
    '..#',
    '...',
    '#..',
  ]);
  // Numbers: (0,0)=1, (0,1)=2, (1,0)=3, (1,2)=4, (2,1)=5
  const words = logic.wordStarts(grid);
  assert.deepStrictEqual(words.across, [
    { number: 1, index: 0, length: 2 },
    { number: 3, index: 3, length: 3 },
    { number: 5, index: 7, length: 2 },
  ]);
  assert.deepStrictEqual(words.down, [
    { number: 1, index: 0, length: 2 },
    { number: 2, index: 1, length: 3 },
    { number: 4, index: 5, length: 2 },
  ]);
});

test('cleanClues keeps good clues, cuts long ones, drops the rest', () => {
  const clean = logic.cleanClues({
    across: { 0: 'Feline pet', 3: '   ', abc: 'bad key', 7: 42 },
    down: { 1: 'x'.repeat(200) },
    sideways: { 0: 'nope' },
  });
  assert.deepStrictEqual(clean.across, { 0: 'Feline pet' });
  assert.strictEqual(clean.down[1].length, logic.CLUE_LIMIT);
  assert.deepStrictEqual(logic.cleanClues('nope'), { across: {}, down: {} });
});

// ---------- share links ----------

test('encodeGrid packs a grid into the documented format', () => {
  let grid = logic.createGrid(3, 3);
  grid = logic.setText(grid, 0, 0, 'A');
  grid = logic.toggleBlock(grid, 0, 2);
  grid = logic.setColor(grid, 1, 0, 'sun');
  assert.strictEqual(logic.encodeGrid(grid), '1.3.3.A-_-*-_-_-_-_-_-_.000100000');
});

test('decodeGrid gives back the same grid (accents and 2-digit numbers too)', () => {
  let grid = logic.createGrid(5, 5);
  grid = logic.setText(grid, 0, 0, 'É');
  grid = logic.setText(grid, 2, 3, '12');
  grid = logic.setColor(grid, 4, 4, 'lilac');
  grid = logic.toggleBlock(grid, 1, 1);
  assert.deepStrictEqual(logic.decodeGrid(logic.encodeGrid(grid)), grid);
});

test('decodeGrid refuses links that are cut short, from another version, or made up', () => {
  const good = logic.encodeGrid(logic.createGrid(3, 3));
  assert.strictEqual(logic.decodeGrid(good.slice(0, -3)), null, 'cut short');
  assert.strictEqual(logic.decodeGrid('2' + good.slice(1)), null, 'unknown version');
  assert.strictEqual(logic.decodeGrid('1.3.3.x'), null);
  assert.strictEqual(logic.decodeGrid('1.999.999.' + '_'.repeat(5) + '.0'), null, 'wrong counts');
  assert.strictEqual(logic.decodeGrid(undefined), null);
  assert.strictEqual(logic.decodeGrid('1.3e0.3.' + Array(9).fill('_').join('-') + '.000000000'), null, 'odd number spelling');
});

test('a link with clues is version 2 and brings the clues back (dots and accents too)', () => {
  let grid = logic.setText(logic.createGrid(5, 5), 0, 0, 'É');
  const clues = { across: { 0: 'Dr. Who, en français: été' }, down: { 1: 'a-b_c*d' } };
  const link = logic.encodeGrid(grid, clues);
  assert.strictEqual(link[0], '2');
  assert.deepStrictEqual(logic.decodeGrid(link), grid);
  assert.deepStrictEqual(logic.decodeClues(link), clues);
});

test('no clues keeps version 1, and version 1 links have no clues', () => {
  const grid = logic.createGrid(3, 3);
  const link = logic.encodeGrid(grid, { across: { 0: '   ' }, down: {} });
  assert.strictEqual(link[0], '1');
  assert.deepStrictEqual(logic.decodeClues(link), { across: {}, down: {} });
});

test('a version 2 link with broken clues still opens its grid', () => {
  const v1 = logic.encodeGrid(logic.createGrid(3, 3));
  const broken = '2' + v1.slice(1) + '.{not json';
  assert.ok(logic.decodeGrid(broken));
  assert.deepStrictEqual(logic.decodeClues(broken), { across: {}, down: {} });
});

test('decodeGrid cleans what is inside a box', () => {
  const grid = logic.decodeGrid('1.3.3.<b>-_-_-_-_-_-_-_-_.900000000');
  assert.strictEqual(grid.cells[0].text, 'B');
  assert.strictEqual(grid.cells[0].color, '', 'colour 9 does not exist');
});

// ---------- cleanGrid (data coming back from storage) ----------

test('cleanGrid keeps a good grid as it was', () => {
  let grid = logic.createGrid(5, 5);
  grid = logic.setText(grid, 0, 0, 'Q');
  grid = logic.setColor(grid, 0, 0, 'rose');
  grid = logic.toggleBlock(grid, 4, 4);
  assert.deepStrictEqual(logic.cleanGrid(JSON.parse(JSON.stringify(grid))), grid);
});

test('cleanGrid refuses broken sizes and wrong cell counts', () => {
  assert.strictEqual(logic.cleanGrid(null), null);
  assert.strictEqual(logic.cleanGrid('nope'), null);
  assert.strictEqual(logic.cleanGrid({ rows: 2, cols: 2, cells: [{}, {}, {}, {}] }), null, 'too small');
  assert.strictEqual(logic.cleanGrid({ rows: 5, cols: 5, cells: [] }), null, 'wrong count');
  assert.strictEqual(logic.cleanGrid({ rows: 5.5, cols: 5, cells: [] }), null, 'not a whole number');
});

test('cleanGrid fixes bad cells instead of throwing the grid away', () => {
  const raw = logic.createGrid(3, 3);
  raw.cells[0] = { text: '<script>', block: false, color: 'mint' };
  raw.cells[1] = { text: 'A', block: true, color: 'sun' }; // a block can't keep text or colour
  raw.cells[2] = { text: 'b', block: 'yes', color: 'purple' }; // "yes" is not true; purple is unknown
  raw.cells[3] = null;
  const clean = logic.cleanGrid(raw);
  assert.deepStrictEqual(clean.cells[0], { text: 'SC', block: false, color: 'mint', edges: 0, marks: '' });
  assert.deepStrictEqual(clean.cells[1], { text: '', block: true, color: '', edges: 0, marks: '' });
  assert.deepStrictEqual(clean.cells[2], { text: 'B', block: false, color: '', edges: 0, marks: '' });
  assert.deepStrictEqual(clean.cells[3], { text: '', block: false, color: '', edges: 0, marks: '' });
});

// ---------- regions and pencil marks (stage 3.3) ----------

test('toggleEdge stores a line once, whichever side you tap', () => {
  let grid = logic.createGrid(3, 3);
  grid = logic.toggleEdge(grid, 0, 1, 'left'); // the line between (0,0) and (0,1)
  assert.strictEqual(grid.cells[0].edges, logic.EDGE_RIGHT, 'kept by the box on the left');
  assert.strictEqual(logic.hasEdge(grid, 0, 0, 'right'), true);
  assert.strictEqual(logic.hasEdge(grid, 0, 1, 'left'), true, 'same line seen from the other box');
  grid = logic.toggleEdge(grid, 0, 0, 'right'); // tapping it from the other side takes it away
  assert.strictEqual(grid.cells[0].edges, 0);
});

test('toggleEdge: top and bottom share the same bit, and both bits can be on', () => {
  let grid = logic.createGrid(3, 3);
  grid = logic.toggleEdge(grid, 1, 1, 'top');
  assert.strictEqual(grid.cells[1].edges, logic.EDGE_BOTTOM, 'the box above keeps it');
  grid = logic.toggleEdge(grid, 0, 1, 'right');
  assert.strictEqual(grid.cells[1].edges, 3, 'right (1) + bottom (2)');
});

test('toggleEdge ignores the outside frame and never changes the old grid', () => {
  const grid = logic.createGrid(3, 3);
  assert.strictEqual(logic.toggleEdge(grid, 0, 0, 'top'), grid);
  assert.strictEqual(logic.toggleEdge(grid, 0, 0, 'left'), grid);
  assert.strictEqual(logic.toggleEdge(grid, 2, 2, 'right'), grid);
  assert.strictEqual(logic.toggleEdge(grid, 2, 2, 'bottom'), grid);
  const changed = logic.toggleEdge(grid, 1, 1, 'right');
  assert.notStrictEqual(changed, grid);
  assert.strictEqual(grid.cells[4].edges, 0, 'the old grid kept its value');
});

test('edgeFromTap picks the closest side, and the middle selects', () => {
  assert.strictEqual(logic.edgeFromTap(0.05, 0.5), 'left');
  assert.strictEqual(logic.edgeFromTap(0.95, 0.4), 'right');
  assert.strictEqual(logic.edgeFromTap(0.5, 0.1), 'top');
  assert.strictEqual(logic.edgeFromTap(0.6, 0.85), 'bottom');
  assert.strictEqual(logic.edgeFromTap(0.5, 0.5), null, 'middle of the box');
  assert.strictEqual(logic.edgeFromTap(0.35, 0.65), null, 'just outside the 0.3 reach');
});

test('sudokuBox finds the box size, or null when there is none', () => {
  assert.deepStrictEqual(logic.sudokuBox(logic.createGrid(9, 9)), { boxRows: 3, boxCols: 3 });
  assert.deepStrictEqual(logic.sudokuBox(logic.createGrid(6, 6)), { boxRows: 2, boxCols: 3 });
  assert.deepStrictEqual(logic.sudokuBox(logic.createGrid(8, 8)), { boxRows: 2, boxCols: 4 });
  assert.deepStrictEqual(logic.sudokuBox(logic.createGrid(4, 4)), { boxRows: 2, boxCols: 2 });
  assert.strictEqual(logic.sudokuBox(logic.createGrid(7, 7)), null, 'prime size');
  assert.strictEqual(logic.sudokuBox(logic.createGrid(6, 9)), null, 'not square');
});

test('setSudokuBoxes draws the 3 x 3 boxes of a 9 x 9, and clearEdges removes them', () => {
  const grid = logic.setSudokuBoxes(logic.createGrid(9, 9));
  assert.strictEqual(logic.hasEdge(grid, 0, 2, 'right'), true, 'after column 3');
  assert.strictEqual(logic.hasEdge(grid, 0, 1, 'right'), false);
  assert.strictEqual(logic.hasEdge(grid, 2, 4, 'bottom'), true, 'under row 3');
  assert.strictEqual(logic.hasEdge(grid, 8, 8, 'right'), false, 'nothing stored on the frame');
  assert.strictEqual(logic.hasSudokuBoxes(grid), true);
  assert.strictEqual(logic.setSudokuBoxes(grid), grid, 'already boxed: nothing to undo');
  const cleared = logic.clearEdges(grid);
  assert.ok(cleared.cells.every((cell) => cell.edges === 0));
  assert.strictEqual(logic.hasSudokuBoxes(cleared), false);
});

test('a hand-drawn line breaks the "already boxed" check', () => {
  const grid = logic.toggleEdge(logic.setSudokuBoxes(logic.createGrid(4, 4)), 0, 0, 'right');
  assert.strictEqual(logic.hasSudokuBoxes(grid), false);
});

test('toggleMark adds, sorts and removes pencil marks', () => {
  let grid = logic.createGrid(3, 3);
  grid = logic.toggleMark(grid, 0, 0, '7');
  grid = logic.toggleMark(grid, 0, 0, '1');
  grid = logic.toggleMark(grid, 0, 0, 'a');
  assert.strictEqual(grid.cells[0].marks, '17A', 'sorted, digits first, uppercase');
  grid = logic.toggleMark(grid, 0, 0, '7');
  assert.strictEqual(grid.cells[0].marks, '1A', 'typing it again takes it away');
  assert.strictEqual(logic.toggleMark(grid, 0, 0, '?'), grid, 'a symbol does nothing');
  assert.strictEqual(logic.clearMarks(grid, 0, 0).cells[0].marks, '');
});

test('toggleMark: at most 9 marks, none on a block, and a block wipes them', () => {
  let grid = logic.createGrid(3, 3);
  '123456789'.split('').forEach((digit) => { grid = logic.toggleMark(grid, 1, 1, digit); });
  assert.strictEqual(grid.cells[4].marks, '123456789');
  assert.strictEqual(logic.toggleMark(grid, 1, 1, 'X'), grid, 'a full box ignores a tenth mark');
  const blocked = logic.toggleBlock(grid, 1, 1);
  assert.strictEqual(blocked.cells[4].marks, '');
  assert.strictEqual(logic.toggleMark(blocked, 1, 1, '5'), blocked);
});

test('cleanGrid: old saves get no lines or marks, bad values are dropped', () => {
  const raw = { rows: 3, cols: 3, cells: [] };
  for (let i = 0; i < 9; i += 1) raw.cells.push({ text: '', block: false, color: '' }); // an old save
  raw.cells[0] = { text: '', block: false, color: '', edges: 3, marks: '9 1 1 <b>' };
  raw.cells[1] = { text: '', block: false, color: '', edges: 7, marks: 42 };
  raw.cells[2] = { text: '', block: false, color: '', edges: 3, marks: '' }; // last column: no right line
  raw.cells[8] = { text: '', block: false, color: '', edges: 3, marks: '' }; // corner: neither
  const clean = logic.cleanGrid(raw);
  assert.strictEqual(clean.cells[0].edges, 3);
  assert.strictEqual(clean.cells[0].marks, '19B', 'repeats and symbols dropped, sorted');
  assert.strictEqual(clean.cells[1].edges, 0, '7 is not a valid value');
  assert.strictEqual(clean.cells[1].marks, '');
  assert.strictEqual(clean.cells[2].edges, logic.EDGE_BOTTOM);
  assert.strictEqual(clean.cells[8].edges, 0);
  assert.strictEqual(clean.cells[5].edges, 0, 'an old cell');
  assert.strictEqual(clean.cells[5].marks, '');
});

test('share links: lines and marks travel as version 3, and come back', () => {
  let grid = logic.setSudokuBoxes(logic.createGrid(4, 4));
  grid = logic.setText(grid, 0, 0, '3');
  grid = logic.toggleMark(grid, 1, 1, '2');
  grid = logic.toggleMark(grid, 1, 1, '4');
  const text = logic.encodeGrid(grid, { across: {}, down: {} });
  assert.ok(text.startsWith('3.'), text);
  assert.deepStrictEqual(logic.decodeGrid(text), grid);
  assert.deepStrictEqual(logic.decodeClues(text), { across: {}, down: {} }, 'no clue part');
});

test('share links: version 3 keeps clues with dots, and plain grids stay version 1', () => {
  const grid = logic.toggleEdge(logic.createGrid(5, 5), 0, 0, 'right');
  const clues = { across: { 0: 'Dr. Who' }, down: {} };
  const text = logic.encodeGrid(grid, clues);
  assert.ok(text.startsWith('3.'));
  assert.deepStrictEqual(logic.decodeClues(text), { across: { 0: 'Dr. Who' }, down: {} });
  assert.ok(logic.encodeGrid(logic.createGrid(5, 5)).startsWith('1.'), 'nothing new in it');
});

test('share links: a broken version 3 link is refused', () => {
  const text = logic.encodeGrid(logic.toggleEdge(logic.createGrid(3, 3), 0, 0, 'right'));
  const parts = text.split('.');
  assert.strictEqual(logic.decodeGrid(parts.slice(0, 6).join('.')), null, 'cut short');
  parts[5] = '00';
  assert.strictEqual(logic.decodeGrid(parts.join('.')), null, 'too few edge digits');
});

test('isBlankGrid notices lines and marks', () => {
  const grid = logic.createGrid(4, 4);
  assert.strictEqual(logic.isBlankGrid(logic.setSudokuBoxes(grid)), false);
  assert.strictEqual(logic.isBlankGrid(logic.toggleMark(grid, 0, 0, '1')), false);
});

test('SIZES has the sudoku sizes 4, 6 and 8', () => {
  [4, 6, 8].forEach((n) => assert.ok(logic.SIZES.includes(n)));
});

// ---------- results ----------

console.log(passed + ' passed, ' + failed + ' failed');
if (failed > 0) process.exit(1);
