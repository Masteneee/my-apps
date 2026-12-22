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
  assert.deepStrictEqual(grid.cells[11], { text: '', block: false, color: '' });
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
  assert.deepStrictEqual(grid.cells[0], { text: '', block: true, color: '' });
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
  assert.deepStrictEqual(clean.cells[0], { text: 'SC', block: false, color: 'mint' });
  assert.deepStrictEqual(clean.cells[1], { text: '', block: true, color: '' });
  assert.deepStrictEqual(clean.cells[2], { text: 'B', block: false, color: '' });
  assert.deepStrictEqual(clean.cells[3], { text: '', block: false, color: '' });
});

test('isGridComplete is true only when every white box holds something', () => {
  let grid = gridFrom(['.#', '..']);
  assert.strictEqual(logic.isGridComplete(grid), false, 'empty grid');
  grid = logic.setText(grid, 0, 0, 'A');
  grid = logic.setText(grid, 1, 0, 'B');
  assert.strictEqual(logic.isGridComplete(grid), false, 'one white box still empty');
  grid = logic.setText(grid, 1, 1, '12');
  assert.strictEqual(logic.isGridComplete(grid), true, 'blocks are skipped, digits count');
  assert.strictEqual(logic.isGridComplete(gridFrom(['##', '##'])), false, 'all blocks: nothing to fill');
});

// ---------- bug hunt (Dec 2026) ----------

test('bug hunt: cutting a long clue or name never leaves half an emoji', () => {
  // An emoji is 2 "characters" to JavaScript. Cutting at 120 used to keep
  // only its first half, which shows as a broken box (and travels in links).
  const clue = 'a'.repeat(logic.CLUE_LIMIT - 1) + '🎉';
  const kept = logic.cleanClues({ across: { 0: clue }, down: {} }).across['0'];
  assert.strictEqual(kept, 'a'.repeat(logic.CLUE_LIMIT - 1));
  assert.ok(!/[\uD800-\uDBFF]$/.test(kept), 'ends on half an emoji');
  const name = logic.cleanName('b'.repeat(39) + '🎉', []);
  assert.strictEqual(name, 'b'.repeat(39));
  // A whole emoji that fits stays.
  assert.strictEqual(logic.cleanClues({ across: { 0: 'Party 🎉' } }).across['0'], 'Party 🎉');
});

test('share link round trip: random grids with blocks, colours, accents and clues', () => {
  // A fixed "random" sequence, so the test does the same thing every run.
  let seed = 7;
  const next = (n) => { seed = (seed * 9301 + 49297) % 233280; return Math.floor((seed / 233280) * n); };
  const texts = ['', 'A', 'É', '12', 'Ñ', '7'];
  const colors = ['', 'sun', 'mint', 'sky', 'rose', 'lilac'];
  for (let round = 0; round < 50; round += 1) {
    let grid = logic.createGrid(5 + next(11), 5 + next(11));
    grid = { ...grid, cells: grid.cells.map(() => (next(5) === 0
      ? { text: '', block: true, color: '' }
      : { text: texts[next(texts.length)], block: false, color: colors[next(colors.length)] })) };
    const clues = round % 2 ? { across: { 0: 'Dr. Who "quoted" -_*.' }, down: { 1: 'Été 🎉' } } : null;
    // The page adds encodeURIComponent on the way out and decodeURIComponent on the way in.
    const text = decodeURIComponent(encodeURIComponent(logic.encodeGrid(grid, clues)));
    assert.deepStrictEqual(logic.decodeGrid(text), grid);
    assert.deepStrictEqual(logic.decodeClues(text), logic.cleanClues(clues));
  }
});

test('decodeGrid: a bad colour digit means no colour, broken clue JSON keeps the grid', () => {
  const grid = logic.decodeGrid('1.3.3.A-_-*-_-_-_-_-_-_.0001x0009');
  assert.ok(grid);
  assert.strictEqual(grid.cells[3].color, 'sun');
  assert.strictEqual(grid.cells[4].color, '', 'x is not a colour');
  assert.strictEqual(grid.cells[8].color, '', '9 is past the list');
  assert.strictEqual(grid.cells[2].block, true);
  const v2 = '2.3.3.' + Array(9).fill('_').join('-') + '.000000000.{broken';
  assert.ok(logic.decodeGrid(v2));
  assert.deepStrictEqual(logic.decodeClues(v2), { across: {}, down: {} });
  assert.strictEqual(logic.decodeGrid('1.0.0..'), null, 'a 0 x 0 grid');
  assert.strictEqual(logic.decodeGrid(''), null);
});

test('symmetry: mirrored blocks on an even grid, and turning a pair back to white', () => {
  let grid = logic.createGrid(6, 6);
  grid = logic.toggleBlockMirrored(grid, 0, 2);
  assert.strictEqual(grid.cells[logic.indexOf(grid, 5, 3)].block, true);
  grid = logic.toggleBlockMirrored(grid, 5, 3);
  assert.strictEqual(grid.cells[logic.indexOf(grid, 0, 2)].block, false, 'the twin turns white too');
  assert.strictEqual(grid.cells[logic.indexOf(grid, 5, 3)].block, false);
});

test('clueNumbers on a rectangle with blocks matches wordStarts', () => {
  const grid = gridFrom([
    '..#....',
    '.......',
    '....#..',
  ]);
  const numbers = logic.clueNumbers(grid);
  const words = logic.wordStarts(grid);
  // Every word start carries the number of its box, and numbers go up in reading order.
  words.across.concat(words.down).forEach((word) => assert.strictEqual(word.number, numbers[word.index]));
  const used = numbers.filter((n) => n > 0);
  assert.deepStrictEqual(used, used.slice().sort((a, b) => a - b));
  assert.deepStrictEqual(words.across.map((w) => [w.number, w.length]), [[1, 2], [3, 4], [7, 7], [9, 4], [10, 2]]);
  // 8 is a down word only: the box under the top block.
  assert.deepStrictEqual(words.down.map((w) => w.number), [1, 2, 3, 4, 5, 6, 8]);
});

test('cleanShelf: names left empty by an older version get free "Grid N" names', () => {
  const g = logic.createGrid(5, 5);
  const shelf = logic.cleanShelf([{ id: 'a', name: '', grid: g }, { id: 'b', name: '  ', grid: g }]);
  assert.deepStrictEqual(shelf.map((e) => e.name), ['Grid 1', 'Grid 2']);
  assert.deepStrictEqual(shelf[0].clues, { across: {}, down: {} }, 'no clues saved yet = empty clues');
});

// ---------- Bug hunt 3: data round trips and size (no bugs found; these lock it in) ----------

// A grid with a bit of everything, made the way the page makes it.
// "seed" picks which boxes get what, so each call gives a different grid
// but the same seed always gives the same one (no Math.random: a test that
// changes every run is hard to fix when it fails).
function mixedGrid(rows, cols, seed) {
  let grid = logic.createGrid(rows, cols);
  const texts = ['A', 'É', '7', '12', 'ß', 'Ω'];
  for (let i = 0; i < rows * cols; i += 1) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const pick = (i * 7 + seed * 13) % 11;
    if (pick === 0) grid = logic.toggleBlock(grid, r, c);
    else if (pick < 5) grid = logic.setText(grid, r, c, texts[(i + seed) % texts.length]);
    else if (pick < 7) grid = logic.setColor(grid, r, c, 'mint');
  }
  return grid;
}

test('bug hunt 3: share link, then the address bar, then back: the same grid and clues', () => {
  for (let seed = 0; seed < 40; seed += 1) {
    const rows = 3 + (seed % 23);
    const cols = 3 + ((seed * 5) % 23);
    const grid = mixedGrid(rows, cols, seed);
    const clues = { across: {}, down: {} };
    logic.wordStarts(grid).across.forEach((word, k) => {
      // Dots, quotes, % and # are the characters most likely to break a link.
      if (k % 2 === 0) clues.across[word.index] = 'Dr. "Who" 50% #' + k + ' \u{1F389}';
    });
    const text = decodeURIComponent(encodeURIComponent(logic.encodeGrid(grid, clues)));
    assert.deepStrictEqual(logic.decodeGrid(text), grid, 'grid ' + seed);
    assert.deepStrictEqual(logic.decodeClues(text), logic.cleanClues(clues), 'clues ' + seed);
  }
});

test('bug hunt 3: My grids saved as text and read back is exactly the same shelf', () => {
  let shelf = [];
  for (let i = 0; i < 5; i += 1) {
    shelf = logic.addToShelf(shelf, i === 2 ? '' : 'Grille ' + i, mixedGrid(9, 9, i), 'id' + i, { across: { 0: 'Chat' }, down: {} });
  }
  assert.deepStrictEqual(logic.cleanShelf(JSON.parse(JSON.stringify(shelf))), shelf);
});

test('bug hunt 3: a grid saved before clues and colours existed still opens', () => {
  // Stage 1 cells only had text and block; there was no "clues" part at all.
  const old = { rows: 5, cols: 5, cells: Array.from({ length: 25 }, (_, i) => ({ text: i === 0 ? 'a' : '', block: i === 6 })) };
  const grid = logic.cleanGrid(old);
  assert.strictEqual(grid.cells[0].text, 'A');
  assert.strictEqual(grid.cells[0].color, '');
  assert.strictEqual(grid.cells[6].block, true);
  assert.deepStrictEqual(logic.cleanClues(undefined), { across: {}, down: {} });
});

test('bug hunt 3: a full shelf of the biggest grids still fits in the browser', () => {
  // 50 grids of 25 x 25, every word with a 120-character clue: the most My grids can hold.
  let shelf = [];
  for (let i = 0; i < logic.SHELF_LIMIT; i += 1) {
    const grid = mixedGrid(25, 25, i);
    const clues = { across: {}, down: {} };
    const words = logic.wordStarts(grid);
    words.across.forEach((word) => { clues.across[word.index] = 'x'.repeat(logic.CLUE_LIMIT); });
    words.down.forEach((word) => { clues.down[word.index] = 'x'.repeat(logic.CLUE_LIMIT); });
    shelf = logic.addToShelf(shelf, 'Grid ' + i, grid, 'id' + i, clues);
  }
  // localStorage holds about 5 million characters per site in most browsers.
  const size = JSON.stringify(shelf).length;
  assert.ok(size < 4000000, 'the fullest shelf is ' + size + ' characters');
});

// ---------- Bug hunt 4: fuzzing (Dec 2026) ----------
// "Fuzzing" = throwing thousands of random or broken inputs at a function to
// see if it crashes. mulberry32 is a tiny "seeded" random generator: the same
// seed always gives the same numbers, so a failure can be repeated exactly.
// No bug was found in this app; these tests keep it that way.
function mulberry32(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const FUZZ_PIECES = ['', 'A', 'é', 'É', 'ß', '12', '.', '-', '_', '*', '"', '{', '}', ' ', '😀', '\uD83D', '\uDE00',
  '\u0301', '\u202e', '\u0000', 'Dr. Who', '%', '1.3.3.', '2.'];
function fuzzText(random, maxPieces) {
  let text = '';
  const count = Math.floor(random() * maxPieces);
  for (let i = 0; i < count; i += 1) {
    text += random() < 0.7
      ? FUZZ_PIECES[Math.floor(random() * FUZZ_PIECES.length)]
      : String.fromCharCode(Math.floor(random() * 0x10000));
  }
  return text;
}
// A random grid: any size the app allows, random blocks, letters and colours.
function randomGrid(random) {
  const pick = (list) => list[Math.floor(random() * list.length)];
  let grid = logic.createGrid(pick([3, 5, 9, 15, 25]), pick([3, 7, 13, 25]));
  for (let i = 0; i < 30; i += 1) {
    const row = Math.floor(random() * grid.rows);
    const col = Math.floor(random() * grid.cols);
    if (random() < 0.3) grid = logic.toggleBlock(grid, row, col);
    else grid = logic.setColor(logic.setText(grid, row, col, fuzzText(random, 3)), row, col, pick(['', 'sun', 'mint', 'sky', 'rose', 'lilac']));
  }
  return grid;
}

test('bug hunt 4 (fuzz): a shared link gives back the same grid and clues, through the address bar', () => {
  const random = mulberry32(2026);
  for (let i = 0; i < 300; i += 1) {
    const grid = randomGrid(random);
    const clues = { across: { [Math.floor(random() * 30)]: fuzzText(random, 8) }, down: { 3: 'Dr. Who' } };
    // The page puts the text through encodeURIComponent, and reads it back with decodeURIComponent.
    const text = decodeURIComponent(encodeURIComponent(logic.encodeGrid(grid, clues)));
    assert.deepStrictEqual(logic.decodeGrid(text), grid);
    assert.deepStrictEqual(logic.decodeClues(text), logic.cleanClues(clues));
    // The same link cut short anywhere: never a crash, and either nothing or a clean grid.
    const cut = text.slice(0, Math.floor(random() * text.length));
    const partial = logic.decodeGrid(cut);
    assert.ok(partial === null || logic.cleanGrid(partial) !== null);
    logic.decodeClues(cut);
  }
});

test('bug hunt 4 (fuzz): made-up links and saved data never crash', () => {
  const random = mulberry32(7);
  for (let i = 0; i < 2000; i += 1) {
    const text = fuzzText(random, 10);
    for (const link of [text, '1.3.3.' + text, '2.3.3.' + Array(9).fill('_').join('-') + '.000000000.' + text]) {
      const grid = logic.decodeGrid(link);
      assert.ok(grid === null || logic.cleanGrid(grid) !== null, JSON.stringify(link));
      const clues = logic.decodeClues(link);
      assert.ok(clues.across && clues.down);
    }
    // cleanName and cleanClues use cutText: never longer than the limit, never half an emoji at the end.
    const name = logic.cleanName(text, []);
    assert.ok(name.length <= 40);
    const splitAPair = /[\uD800-\uDBFF]$/.test(name) && /^[\uDC00-\uDFFF]/.test(text.trim().slice(name.length));
    assert.ok(!splitAPair, JSON.stringify(text));
    const clue = logic.cleanClues({ across: { 1: text.repeat(20) } }).across[1] || '';
    assert.ok(clue.length <= logic.CLUE_LIMIT);
  }
});

test('bug hunt 4: cutText never keeps half an emoji (checked through a 40-character name)', () => {
  assert.strictEqual(logic.cleanName('x'.repeat(39) + '😀', []), 'x'.repeat(39)); // the emoji would be cut in half: dropped
  assert.strictEqual(logic.cleanName('x'.repeat(38) + '😀', []), 'x'.repeat(38) + '😀'); // fits exactly: kept
});

test('bug hunt 4: huge or odd links are handled fast (no regex that gets stuck)', () => {
  const inputs = ['1.3.3.' + 'A-'.repeat(5000) + '.0', '2.25.25.' + '_-'.repeat(624) + '_.' + '0'.repeat(625) + '.' + '{'.repeat(10000), '.'.repeat(10000)];
  for (const input of inputs) {
    const start = Date.now();
    logic.decodeGrid(input);
    logic.decodeClues(input);
    assert.ok(Date.now() - start < 50, input.slice(0, 10) + ' took ' + (Date.now() - start) + ' ms');
  }
});

// ---------- accessibility pass 2 ----------

test('cellLabel says the place, the number, the letter and the colour in words', () => {
  let grid = logic.createGrid(3, 3);
  assert.strictEqual(logic.cellLabel(grid, 0, 0, 1), 'Row 1, column 1, number 1, empty');
  grid = logic.setText(grid, 1, 2, 'a');
  grid = logic.setColor(grid, 1, 2, 'mint');
  assert.strictEqual(logic.cellLabel(grid, 1, 2, 0), 'Row 2, column 3, A, mint');
  grid = logic.toggleBlock(grid, 2, 2);
  assert.strictEqual(logic.cellLabel(grid, 2, 2, 0), 'Row 3, column 3, block');
});

test('cursorNews adds which way typing goes', () => {
  const grid = logic.createGrid(2, 2);
  assert.strictEqual(logic.cursorNews(grid, 0, 1, 'down', 2), 'Row 1, column 2, number 2, empty, typing down');
  assert.strictEqual(logic.cursorNews(grid, 0, 1, 'across', 0), 'Row 1, column 2, empty, typing across');
});

test('cellTabIndex: only the selected box is a Tab stop', () => {
  assert.strictEqual(logic.cellTabIndex(4, 4), 0);
  assert.strictEqual(logic.cellTabIndex(3, 4), -1);
});

test('every colour in COLORS has a name to say out loud', () => {
  const COLORS = ['sun', 'mint', 'sky', 'rose', 'lilac'];
  for (const color of COLORS) assert.ok(logic.COLOR_NAMES[color], color);
});

test('freshMessage and neighbourAfterRemoval', () => {
  assert.strictEqual(logic.freshMessage('Link copied.', 'Link copied.'), 'Link copied.\u00a0');
  assert.strictEqual(logic.freshMessage('a', 'b'), 'b');
  assert.strictEqual(logic.neighbourAfterRemoval(['a', 'b'], 'a'), 'b');
  assert.strictEqual(logic.neighbourAfterRemoval(['a', 'b'], 'b'), 'a');
  assert.strictEqual(logic.neighbourAfterRemoval(['a'], 'a'), null);
});

// ---------- critic pass ----------

test('withoutText: a blank link keeps blocks, colours and clues, and leaves the answers out', () => {
  let grid = logic.createGrid(3, 3);
  grid = logic.setText(grid, 0, 0, 'A');
  grid = logic.setColor(grid, 0, 0, 'sun');
  grid = logic.toggleBlock(grid, 1, 1);
  const clues = { across: { 0: 'First letter' }, down: {} };
  const link = logic.encodeGrid(logic.withoutText(grid), clues);
  const opened = logic.decodeGrid(link);
  assert.ok(opened.cells.every((cell) => cell.text === ''));
  assert.strictEqual(opened.cells[0].color, 'sun');
  assert.strictEqual(opened.cells[4].block, true);
  assert.deepStrictEqual(logic.decodeClues(link), clues);
  assert.strictEqual(grid.cells[0].text, 'A'); // your own grid keeps its answers
});

// ---------- results ----------

console.log(passed + ' passed, ' + failed + ' failed');
if (failed > 0) process.exit(1);
