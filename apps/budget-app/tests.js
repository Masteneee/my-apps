// tests.js: checks the pure functions in logic.js.
// Run it with: node tests.js
// No test library needed: Node has a built-in "assert" module that throws an
// error when something isn't what we expected.

const assert = require('assert');
const logic = require('./logic.js');

// A tiny test runner: each test is a name plus a function. If the function
// throws, the test failed. We keep going so we see every failure at once.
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

// Builds an entry for tests, with sensible defaults we can override.
let nextId = 1;
function makeEntry(overrides) {
  const entry = {
    id: 'e' + nextId,
    type: 'expense',
    amountCents: 1000,
    category: 'Food',
    note: '',
    date: '2026-11-05',
    createdAt: nextId,
    ...overrides,
  };
  nextId += 1;
  return entry;
}

// ---------- Skeleton ----------

test('the test runner works (1 + 1 is 2)', () => {
  assert.strictEqual(1 + 1, 2);
});

// ---------- Parsing amounts ----------

test('parseAmountToCents: whole dollars', () => {
  assert.strictEqual(logic.parseAmountToCents('12'), 1200);
});

test('parseAmountToCents: dot decimals', () => {
  assert.strictEqual(logic.parseAmountToCents('12.5'), 1250);
  assert.strictEqual(logic.parseAmountToCents('12.50'), 1250);
  assert.strictEqual(logic.parseAmountToCents('0.05'), 5);
});

test('parseAmountToCents: Quebec comma decimals', () => {
  assert.strictEqual(logic.parseAmountToCents('12,50'), 1250);
  assert.strictEqual(logic.parseAmountToCents('12,5'), 1250);
});

test('parseAmountToCents: dollar sign before or after, and spaces', () => {
  assert.strictEqual(logic.parseAmountToCents('$12'), 1200);
  assert.strictEqual(logic.parseAmountToCents('12 $'), 1200);
  assert.strictEqual(logic.parseAmountToCents('  $ 4,99 '), 499);
  assert.strictEqual(logic.parseAmountToCents('12 $'), 1200); // non-breaking space
});

test('parseAmountToCents: spaces as thousands separator (1 234,56)', () => {
  assert.strictEqual(logic.parseAmountToCents('1 234,56'), 123456);
});

test('parseAmountToCents: leading or trailing separator', () => {
  assert.strictEqual(logic.parseAmountToCents('.5'), 50);
  assert.strictEqual(logic.parseAmountToCents('12.'), 1200);
});

test('parseAmountToCents: no floating point errors', () => {
  // parseFloat('0.29') * 100 gives 28.999999999999996. Ours must give 29.
  assert.strictEqual(logic.parseAmountToCents('0.29'), 29);
  assert.strictEqual(logic.parseAmountToCents('19.99'), 1999);
});

test('parseAmountToCents: rejects things that are not amounts', () => {
  const bad = ['', '   ', '$', '.', 'abc', '12abc', '-5', '0', '0,00',
    '12.345', '12,500', '1,234.56', '1.2.3', '12..5'];
  for (const text of bad) {
    assert.strictEqual(logic.parseAmountToCents(text), null, 'should reject "' + text + '"');
  }
  assert.strictEqual(logic.parseAmountToCents(undefined), null);
  assert.strictEqual(logic.parseAmountToCents(12), null);
});

test('parseAmountToCents: rejects amounts over $1,000,000', () => {
  assert.strictEqual(logic.parseAmountToCents('1000000'), 100000000);
  assert.strictEqual(logic.parseAmountToCents('1000000.01'), null);
});

// ---------- Dates ----------

test('todayISO uses local date and pads with zeros', () => {
  // Month numbers in JavaScript start at 0, so 10 means November.
  assert.strictEqual(logic.todayISO(new Date(2026, 10, 5, 23, 30)), '2026-11-05');
  assert.strictEqual(logic.todayISO(new Date(2026, 0, 9, 0, 1)), '2026-01-09');
});

test('categoriesFor gives the right list for each type', () => {
  assert.deepStrictEqual(logic.categoriesFor('expense'),
    ['Food', 'Transport', 'Fun', 'School', 'Bills', 'Other']);
  assert.deepStrictEqual(logic.categoriesFor('income'), ['Job', 'Gift', 'Other']);
});

test('isValidEntry accepts a good entry and rejects broken ones', () => {
  assert.strictEqual(logic.isValidEntry(makeEntry({})), true);
  assert.strictEqual(logic.isValidEntry(null), false);
  assert.strictEqual(logic.isValidEntry('hello'), false);
  assert.strictEqual(logic.isValidEntry(makeEntry({ amountCents: 12.5 })), false);
  assert.strictEqual(logic.isValidEntry(makeEntry({ amountCents: -100 })), false);
  assert.strictEqual(logic.isValidEntry(makeEntry({ type: 'gift' })), false);
  assert.strictEqual(logic.isValidEntry(makeEntry({ date: 'Nov 5' })), false);
  assert.strictEqual(logic.isValidEntry(makeEntry({ id: '' })), false);
});

// Saved entries go through isValidEntry when the page loads (storage.js).
// A category like 'constructor' used to pass, and then CATEGORY_COLORS['constructor']
// gave back a function instead of a colour, and the totals added text to numbers.
test('isValidEntry rejects categories that are not on the list (even built-in names)', () => {
  for (const category of ['constructor', 'toString', '__proto__', 'Pizza']) {
    assert.strictEqual(logic.isValidEntry(makeEntry({ category })), false, category);
  }
  assert.strictEqual(logic.isValidEntry(makeEntry({ type: 'income', category: 'Job' })), true);
  assert.strictEqual(logic.isValidEntry(makeEntry({ type: 'expense', category: 'Job' })), false);
});

// ---------- Showing the list ----------

test('formatCents shows dollars and cents', () => {
  assert.strictEqual(logic.formatCents(1250), '$12.50');
  assert.strictEqual(logic.formatCents(5), '$0.05');
  assert.strictEqual(logic.formatCents(0), '$0.00');
  assert.strictEqual(logic.formatCents(123456), '$1,234.56');
  assert.strictEqual(logic.formatCents(-500), '-$5.00');
});

test('monthKey and monthLabel', () => {
  assert.strictEqual(logic.monthKey('2026-11-05'), '2026-11');
  assert.strictEqual(logic.monthLabel('2026-11'), 'November 2026');
  assert.strictEqual(logic.monthLabel('2027-01'), 'January 2027');
});

test('addDays crosses month and year boundaries', () => {
  assert.strictEqual(logic.addDays('2026-11-01', -1), '2026-10-31');
  assert.strictEqual(logic.addDays('2027-01-01', -1), '2026-12-31');
  assert.strictEqual(logic.addDays('2028-02-28', 1), '2028-02-29'); // leap year
});

test('friendlyDate says Today, Yesterday, or a short date', () => {
  assert.strictEqual(logic.friendlyDate('2026-11-05', '2026-11-05'), 'Today');
  assert.strictEqual(logic.friendlyDate('2026-11-04', '2026-11-05'), 'Yesterday');
  assert.strictEqual(logic.friendlyDate('2026-10-31', '2026-11-01'), 'Yesterday');
  assert.strictEqual(logic.friendlyDate('2026-11-02', '2026-11-05'), 'Nov 2');
});

test('entriesInMonth keeps only that month', () => {
  const entries = [
    makeEntry({ date: '2026-10-31' }),
    makeEntry({ date: '2026-11-01' }),
    makeEntry({ date: '2026-11-30' }),
    makeEntry({ date: '2025-11-15' }), // same month, other year
  ];
  const result = logic.entriesInMonth(entries, '2026-11');
  assert.deepStrictEqual(result.map((e) => e.date), ['2026-11-01', '2026-11-30']);
});

test('sortNewestFirst: newest date first, then last added first', () => {
  const a = makeEntry({ date: '2026-11-02', createdAt: 100 });
  const b = makeEntry({ date: '2026-11-05', createdAt: 50 });
  const c = makeEntry({ date: '2026-11-05', createdAt: 200 });
  const original = [a, b, c];
  const sorted = logic.sortNewestFirst(original);
  assert.deepStrictEqual(sorted.map((e) => e.id), [c.id, b.id, a.id]);
  // The original list must not be changed.
  assert.deepStrictEqual(original.map((e) => e.id), [a.id, b.id, c.id]);
});

// ---------- Edit and delete ----------

test('centsToInputValue gives text for the amount box', () => {
  assert.strictEqual(logic.centsToInputValue(1250), '12.50');
  assert.strictEqual(logic.centsToInputValue(5), '0.05');
  assert.strictEqual(logic.centsToInputValue(1200), '12.00');
  // Round trip: what we put in the box parses back to the same cents.
  assert.strictEqual(logic.parseAmountToCents(logic.centsToInputValue(1999)), 1999);
});

test('updateEntry changes only the matching entry and keeps its id', () => {
  const a = makeEntry({ amountCents: 100 });
  const b = makeEntry({ amountCents: 200 });
  const original = [a, b];
  const result = logic.updateEntry(original, b.id, { amountCents: 999, note: 'fixed', id: 'hacked' });
  assert.strictEqual(result[0], a); // untouched entry is the same object
  assert.strictEqual(result[1].amountCents, 999);
  assert.strictEqual(result[1].note, 'fixed');
  assert.strictEqual(result[1].id, b.id);
  assert.strictEqual(b.amountCents, 200); // original not changed
});

test('deleteEntry removes only the matching entry', () => {
  const a = makeEntry({});
  const b = makeEntry({});
  const result = logic.deleteEntry([a, b], a.id);
  assert.deepStrictEqual(result.map((e) => e.id), [b.id]);
  assert.strictEqual(logic.deleteEntry([a, b], 'nope').length, 2);
});

// ---------- Income and totals ----------

test('monthTotals: money in, money out, left', () => {
  const entries = [
    makeEntry({ type: 'income', category: 'Job', amountCents: 50000 }),
    makeEntry({ type: 'income', category: 'Gift', amountCents: 2000 }),
    makeEntry({ type: 'expense', amountCents: 1250 }),
    makeEntry({ type: 'expense', amountCents: 799 }),
  ];
  assert.deepStrictEqual(logic.monthTotals(entries), {
    inCents: 52000,
    outCents: 2049,
    leftCents: 49951,
  });
});

test('monthTotals: empty month is all zeros', () => {
  assert.deepStrictEqual(logic.monthTotals([]), { inCents: 0, outCents: 0, leftCents: 0 });
});

test('monthTotals: left can go below zero', () => {
  const entries = [
    makeEntry({ type: 'income', category: 'Gift', amountCents: 1000 }),
    makeEntry({ type: 'expense', amountCents: 1500 }),
  ];
  assert.strictEqual(logic.monthTotals(entries).leftCents, -500);
});

test('monthTotals: adding cents stays exact (no 0.1 + 0.2 problem)', () => {
  const entries = [makeEntry({ amountCents: 10 }), makeEntry({ amountCents: 20 })];
  assert.strictEqual(logic.monthTotals(entries).outCents, 30);
});

// ---------- Totals per category ----------

test('totalsByCategory: sums per category, biggest first', () => {
  const entries = [
    makeEntry({ category: 'Food', amountCents: 1000 }),
    makeEntry({ category: 'Fun', amountCents: 3000 }),
    makeEntry({ category: 'Food', amountCents: 1500 }),
    makeEntry({ category: 'Bills', amountCents: 500 }),
  ];
  assert.deepStrictEqual(logic.totalsByCategory(entries), [
    { category: 'Fun', cents: 3000, percent: 50 },
    { category: 'Food', cents: 2500, percent: 42 },
    { category: 'Bills', cents: 500, percent: 8 },
  ]);
});

test('totalsByCategory: ignores income', () => {
  const entries = [
    makeEntry({ type: 'income', category: 'Other', amountCents: 9000 }),
    makeEntry({ type: 'expense', category: 'Other', amountCents: 400 }),
  ];
  assert.deepStrictEqual(logic.totalsByCategory(entries), [
    { category: 'Other', cents: 400, percent: 100 },
  ]);
});

test('totalsByCategory: ties keep the button order', () => {
  const entries = [
    makeEntry({ category: 'Other', amountCents: 700 }),
    makeEntry({ category: 'School', amountCents: 700 }),
    makeEntry({ category: 'Food', amountCents: 700 }),
  ];
  assert.deepStrictEqual(logic.totalsByCategory(entries).map((row) => row.category),
    ['Food', 'School', 'Other']);
});

test('totalsByCategory: empty list gives empty result', () => {
  assert.deepStrictEqual(logic.totalsByCategory([]), []);
  assert.deepStrictEqual(logic.totalsByCategory([makeEntry({ type: 'income', category: 'Job' })]), []);
});

// ---------- Category chart ----------

test('every expense category has a colour', () => {
  for (const category of logic.EXPENSE_CATEGORIES) {
    assert.ok(/^#[0-9a-f]{6}$/.test(logic.CATEGORY_COLORS[category]), category + ' needs a colour');
  }
});

test('chartSlices: labels, cents and colours line up with the rows', () => {
  const rows = logic.totalsByCategory([
    makeEntry({ category: 'Food', amountCents: 1000 }),
    makeEntry({ category: 'Fun', amountCents: 3000 }),
  ]);
  assert.deepStrictEqual(logic.chartSlices(rows), {
    labels: ['Fun', 'Food'],
    cents: [3000, 1000],
    colors: [logic.CATEGORY_COLORS.Fun, logic.CATEGORY_COLORS.Food],
  });
});

test('chartSlices: no spending gives empty lists, unknown category gets a colour', () => {
  assert.deepStrictEqual(logic.chartSlices([]), { labels: [], cents: [], colors: [] });
  const slices = logic.chartSlices([{ category: 'Pizza', cents: 100, percent: 100 }]);
  assert.strictEqual(typeof slices.colors[0], 'string');
});

// ---------- Chart data ----------

test('donutArcs: slices add up to the full circle, in order', () => {
  const arcs = logic.donutArcs([
    { category: 'Food', cents: 300, percent: 75 },
    { category: 'Fun', cents: 100, percent: 25 },
  ]);
  assert.strictEqual(arcs.length, 2);
  assert.strictEqual(arcs[0].start, 0);
  assert.strictEqual(arcs[0].end, 0.75);
  assert.strictEqual(arcs[1].start, 0.75);
  assert.strictEqual(arcs[1].end, 1);
  assert.strictEqual(arcs[0].color, logic.CATEGORY_COLORS.Food);
  assert.deepStrictEqual(logic.donutArcs([]), []);
});

test('monthlyTrend: six months, oldest first, crossing a new year', () => {
  const entries = [
    makeEntry({ date: '2026-01-10', amountCents: 500 }),
    makeEntry({ date: '2025-12-31', amountCents: 200 }),
    makeEntry({ date: '2026-01-02', amountCents: 1000, type: 'income', category: 'Job' }),
  ];
  const months = logic.monthlyTrend(entries, '2026-01', 6);
  assert.strictEqual(months.length, 6);
  assert.strictEqual(months[0].key, '2025-08');
  assert.strictEqual(months[5].label, 'Jan');
  assert.strictEqual(months[5].outCents, 500);
  assert.strictEqual(months[5].inCents, 1000);
  assert.strictEqual(months[4].outCents, 200);
  assert.strictEqual(months[0].outCents, 0);
});

test('dailySpending: one number per day, expenses only', () => {
  const entries = [
    makeEntry({ date: '2026-02-01', amountCents: 300 }),
    makeEntry({ date: '2026-02-01', amountCents: 200 }),
    makeEntry({ date: '2026-02-28', amountCents: 100 }),
    makeEntry({ date: '2026-02-10', amountCents: 999, type: 'income', category: 'Job' }),
  ];
  const days = logic.dailySpending(entries, '2026-02');
  assert.strictEqual(days.length, 28);
  assert.strictEqual(days[0], 500);
  assert.strictEqual(days[27], 100);
  assert.strictEqual(days[9], 0);
});

test('runningTotal: adds up day by day', () => {
  assert.deepStrictEqual(logic.runningTotal([5, 0, 10]), [5, 5, 15]);
  assert.deepStrictEqual(logic.runningTotal([]), []);
});

test('heatLevel: 0 for nothing, at least 1 for any spending, 4 for the biggest day', () => {
  assert.strictEqual(logic.heatLevel(0, 1000), 0);
  assert.strictEqual(logic.heatLevel(1, 1000), 1);
  assert.strictEqual(logic.heatLevel(1000, 1000), 4);
  assert.strictEqual(logic.heatLevel(500, 1000), 2);
  assert.strictEqual(logic.heatLevel(50, 0), 0);
});

test('chartDescription: a sentence for screen readers', () => {
  const rows = [
    { category: 'Fun', cents: 3000, percent: 75 },
    { category: 'Food', cents: 1000, percent: 25 },
  ];
  assert.strictEqual(logic.chartDescription(rows),
    'Spending by category: Fun $30.00 (75%), Food $10.00 (25%).');
  assert.strictEqual(logic.chartDescription([]), 'Nothing spent yet.');
});

// ---------- Month switcher and comparison ----------

test('shiftMonth moves across year boundaries', () => {
  assert.strictEqual(logic.shiftMonth('2026-11', -1), '2026-10');
  assert.strictEqual(logic.shiftMonth('2026-01', -1), '2025-12');
  assert.strictEqual(logic.shiftMonth('2026-12', 1), '2027-01');
  assert.strictEqual(logic.shiftMonth('2026-11', -13), '2025-10');
  assert.strictEqual(logic.shiftMonth('2026-11', 0), '2026-11');
});

test('monthRange: oldest entry month to newest, always including this month', () => {
  assert.deepStrictEqual(logic.monthRange([], '2026-11'), { first: '2026-11', last: '2026-11' });
  const entries = [
    makeEntry({ date: '2026-09-14' }),
    makeEntry({ date: '2025-12-31' }),
    makeEntry({ date: '2026-11-02' }),
  ];
  assert.deepStrictEqual(logic.monthRange(entries, '2026-11'), { first: '2025-12', last: '2026-11' });
  // An entry dated in the future (typed by hand) must stay reachable.
  const future = [makeEntry({ date: '2027-02-01' })];
  assert.deepStrictEqual(logic.monthRange(future, '2026-11'), { first: '2026-11', last: '2027-02' });
});

test('clampMonth keeps the month inside the range', () => {
  const range = { first: '2026-03', last: '2026-11' };
  assert.strictEqual(logic.clampMonth('2026-02', range), '2026-03');
  assert.strictEqual(logic.clampMonth('2026-12', range), '2026-11');
  assert.strictEqual(logic.clampMonth('2026-07', range), '2026-07');
});

test('previousMonthName: "last month" now, a month name when looking back', () => {
  assert.strictEqual(logic.previousMonthName('2026-11', '2026-11'), 'last month');
  assert.strictEqual(logic.previousMonthName('2026-10', '2026-11'), 'in September');
  assert.strictEqual(logic.previousMonthName('2026-01', '2026-11'), 'in December');
});

test('formatCentsShort drops ".00" only for whole dollars', () => {
  assert.strictEqual(logic.formatCentsShort(4000), '$40');
  assert.strictEqual(logic.formatCentsShort(1250), '$12.50');
  assert.strictEqual(logic.formatCentsShort(5), '$0.05');
  assert.strictEqual(logic.formatCentsShort(123400), '$1,234');
});

test('compareCategories: both months side by side, expenses only', () => {
  const thisMonth = [
    makeEntry({ category: 'Food', amountCents: 6000 }),
    makeEntry({ category: 'Fun', amountCents: 1250 }),
    makeEntry({ type: 'income', category: 'Job', amountCents: 50000 }),
  ];
  const lastMonth = [
    makeEntry({ category: 'Food', amountCents: 10000, date: '2026-10-03' }),
    makeEntry({ category: 'Bills', amountCents: 3000, date: '2026-10-20' }),
    makeEntry({ category: 'Fun', amountCents: 1250, date: '2026-10-21' }),
  ];
  assert.deepStrictEqual(logic.compareCategories(thisMonth, lastMonth), [
    { category: 'Food', cents: 6000, previousCents: 10000, diffCents: -4000 },
    { category: 'Fun', cents: 1250, previousCents: 1250, diffCents: 0 },
    { category: 'Bills', cents: 0, previousCents: 3000, diffCents: -3000 },
  ]);
});

test('compareCategories: new category this month, and empty months', () => {
  const thisMonth = [makeEntry({ category: 'School', amountCents: 2500 })];
  assert.deepStrictEqual(logic.compareCategories(thisMonth, []), [
    { category: 'School', cents: 2500, previousCents: 0, diffCents: 2500 },
  ]);
  assert.deepStrictEqual(logic.compareCategories([], []), []);
});

test('comparisonText: calm sentences', () => {
  assert.strictEqual(logic.comparisonText(-4000, 'last month'), '$40 less than last month');
  assert.strictEqual(logic.comparisonText(1250, 'in September'), '$12.50 more than in September');
  assert.strictEqual(logic.comparisonText(0, 'last month'), 'the same as last month');
});

// ---------- Hours of work ----------

test('isValidHourlyWage: whole cents per hour, above zero, up to $1,000', () => {
  assert.strictEqual(logic.isValidHourlyWage(1575), true); // $15.75/h
  assert.strictEqual(logic.isValidHourlyWage(100000), true);
  for (const bad of [0, -1500, 15.75, 100001, null, undefined, '1575', NaN]) {
    assert.strictEqual(logic.isValidHourlyWage(bad), false, 'should reject ' + bad);
  }
});

test('workTimeText: hours with one decimal', () => {
  assert.strictEqual(logic.workTimeText(3000, 2000), '1.5 h'); // $30 at $20/h
  assert.strictEqual(logic.workTimeText(4000, 2000), '2 h'); // no ".0"
  assert.strictEqual(logic.workTimeText(2000, 2000), '1 h');
  assert.strictEqual(logic.workTimeText(10000, 1575), '6.3 h'); // 6.349... rounds to 6.3
  assert.strictEqual(logic.workTimeText(2500000, 2000), '1,250 h');
});

test('workTimeText: small amounts in minutes', () => {
  assert.strictEqual(logic.workTimeText(400, 1600), '15 min'); // $4 at $16/h
  assert.strictEqual(logic.workTimeText(1990, 2000), '1 h'); // 59.7 min rounds to 60
  assert.strictEqual(logic.workTimeText(25, 2000), '1 min'); // 0.75 min rounds to 1
  assert.strictEqual(logic.workTimeText(5, 2000), 'under 1 min');
});

test('workTimeText: no wage set gives empty text', () => {
  assert.strictEqual(logic.workTimeText(1000, null), '');
  assert.strictEqual(logic.workTimeText(1000, 0), '');
});

// ---------- Export and import ----------

// A backup file's text, the way "Export backup" writes it.
function backupText(entries, extra) {
  return JSON.stringify({ ...logic.buildBackup(entries, 1575, '2026-11-05T12:00:00.000Z'), ...extra });
}

test('buildBackup: app name, version, wage and entries', () => {
  const entries = [makeEntry({})];
  assert.deepStrictEqual(logic.buildBackup(entries, 1575, '2026-11-05T12:00:00.000Z'), {
    app: 'pocket-budget',
    version: 2, // version 2 added goals
    exportedAt: '2026-11-05T12:00:00.000Z',
    hourlyWageCents: 1575,
    entries,
    goals: [],
    budgets: {},
    settings: { budgetStyle: 'simple', rollover: false }, // the defaults
    bills: [],
  });
  assert.strictEqual(logic.buildBackup([], null, 'x').hourlyWageCents, null);
  assert.strictEqual(logic.backupFileName('2026-11-05'), 'pocket-budget-backup-2026-11-05.json');
});

test('export then import gives back exactly the same entries and wage', () => {
  const entries = [
    makeEntry({ amountCents: 1999, note: 'Lunch', date: '2026-10-31' }),
    makeEntry({ type: 'income', category: 'Job', amountCents: 50000 }),
  ];
  const result = logic.parseBackup(backupText(entries));
  assert.strictEqual(result.ok, true);
  assert.deepStrictEqual(result.entries, entries);
  assert.strictEqual(result.skippedCount, 0);
  assert.strictEqual(result.hourlyWageCents, 1575);
});

test('parseBackup: refuses broken or foreign files with a calm message', () => {
  const notOurs = ['', 'hello', '{"app": "pocket-bu', 'null', '42', '"text"', '[]',
    '[{"id":"a"}]', '{"entries": []}', '{"app": "other-app", "version": 1, "entries": []}'];
  for (const text of notOurs) {
    const result = logic.parseBackup(text);
    assert.strictEqual(result.ok, false, 'should refuse ' + text);
    assert.ok(/Nothing was changed/.test(result.message));
  }
  assert.strictEqual(logic.parseBackup(undefined).ok, false);
});

test('parseBackup: wrong version or missing entries list', () => {
  const newer = logic.parseBackup(backupText([], { version: 3 }));
  assert.strictEqual(newer.ok, false);
  assert.ok(/newer version/.test(newer.message));
  assert.strictEqual(logic.parseBackup(backupText([], { version: '1' })).ok, false);
  assert.strictEqual(logic.parseBackup(backupText([], { entries: 'lots' })).ok, false);
});

test('parseBackup: keeps good entries, skips bad ones and counts them', () => {
  const good = makeEntry({});
  const result = logic.parseBackup(backupText([
    good,
    makeEntry({ amountCents: 12.5 }), // cents must be whole
    makeEntry({ amountCents: '1250' }), // text, not a number
    makeEntry({ amountCents: 0 }),
    makeEntry({ amountCents: 100000001 }), // over $1,000,000
    makeEntry({ date: '2026-02-30' }), // not a real day
    makeEntry({ category: 'Pizza' }), // unknown category
    makeEntry({ type: 'income', category: 'Food' }), // Food isn't an income category
    makeEntry({ id: 'x'.repeat(65) }),
    { ...good }, // same id twice: keep the first
    'not an entry',
    null,
  ]));
  assert.strictEqual(result.ok, true);
  assert.deepStrictEqual(result.entries, [good]);
  assert.strictEqual(result.skippedCount, 11);
});

test('cleanImportedEntry: drops unknown fields and trims long notes', () => {
  const raw = { ...makeEntry({ note: '  ' + 'a'.repeat(100) }), script: '<b>extra</b>', isAdmin: true };
  const clean = logic.cleanImportedEntry(raw);
  assert.deepStrictEqual(Object.keys(clean).sort(),
    ['amountCents', 'category', 'createdAt', 'date', 'id', 'note', 'type']);
  assert.strictEqual(clean.note.length, 80);
});

test('parseBackup: a bad wage is ignored, not an error', () => {
  const result = logic.parseBackup(backupText([], { hourlyWageCents: 15.75 }));
  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.hourlyWageCents, null);
});

test('isRealDate', () => {
  assert.strictEqual(logic.isRealDate('2028-02-29'), true); // leap year
  assert.strictEqual(logic.isRealDate('2026-02-29'), false);
  assert.strictEqual(logic.isRealDate('2026-13-01'), false);
  assert.strictEqual(logic.isRealDate('2026-1-5'), false);
  assert.strictEqual(logic.isRealDate(20261105), false);
});

test('mergeEntries: adds new ones, keeps the ones already here, never deletes', () => {
  const here = makeEntry({ amountCents: 100 });
  const onlyHere = makeEntry({});
  const fromFileSameId = { ...here, amountCents: 999 };
  const fromFileNew = makeEntry({});
  const result = logic.mergeEntries([here, onlyHere], [fromFileSameId, fromFileNew]);
  assert.deepStrictEqual(result.entries, [here, onlyHere, fromFileNew]);
  assert.strictEqual(result.addedCount, 1);
  assert.strictEqual(result.alreadyHereCount, 1);
  // Loading the same file a second time adds nothing.
  const again = logic.mergeEntries(result.entries, [fromFileSameId, fromFileNew]);
  assert.strictEqual(again.addedCount, 0);
  assert.strictEqual(again.entries.length, 3);
});

test('importSummary: friendly sentences with singular and plural', () => {
  assert.strictEqual(logic.importSummary(12, 0, 0, false), 'Added 12 entries from the backup.');
  assert.strictEqual(logic.importSummary(1, 1, 1, true),
    'Added 1 entry from the backup. 1 was already here. 1 entry didn\'t look right and was left out. Your hourly wage was restored too.');
  assert.strictEqual(logic.importSummary(0, 3, 2, false),
    'No new entries to add. 3 were already here. 2 entries didn\'t look right and were left out.');
});

// ---------- Savings goals ----------

// Builds a goal for tests, with sensible defaults we can override.
function makeGoal(overrides) {
  const goal = {
    id: 'g' + nextId,
    name: 'New bike',
    targetCents: 30000,
    targetDate: null,
    deposits: [],
    createdAt: nextId,
    picture: null,
    ...overrides,
  };
  nextId += 1;
  return goal;
}

test('formatLongDate shows the year', () => {
  assert.strictEqual(logic.formatLongDate('2027-03-31'), 'Mar 31, 2027');
  assert.strictEqual(logic.formatLongDate('2026-11-05'), 'Nov 5, 2026');
});

test('goalSavedCents adds up the deposits exactly', () => {
  assert.strictEqual(logic.goalSavedCents(makeGoal({})), 0);
  const goal = makeGoal({ deposits: [{ amountCents: 10, date: '2026-11-01' }, { amountCents: 20, date: '2026-11-02' }] });
  assert.strictEqual(logic.goalSavedCents(goal), 30); // not 30.000000000000004
});

test('goalPercent: rounded down, capped at 100', () => {
  assert.strictEqual(logic.goalPercent(0, 30000), 0);
  assert.strictEqual(logic.goalPercent(15000, 30000), 50);
  assert.strictEqual(logic.goalPercent(29999, 30000), 99); // not 100 until it's really reached
  assert.strictEqual(logic.goalPercent(1, 30000), 0);
  assert.strictEqual(logic.goalPercent(30000, 30000), 100);
  assert.strictEqual(logic.goalPercent(45000, 30000), 100); // more than the target
});

test('validateGoalInput: a good goal, with or without a date', () => {
  assert.deepStrictEqual(logic.validateGoalInput('  New bike ', '299,99', '', '2026-11-05'),
    { ok: true, fields: { name: 'New bike', targetCents: 29999, targetDate: null } });
  assert.deepStrictEqual(logic.validateGoalInput('Trip', '500', '2026-11-05', '2026-11-05').fields.targetDate, '2026-11-05');
  assert.strictEqual(logic.validateGoalInput('x'.repeat(60), '5', '', '2026-11-05').fields.name.length, 40);
});

test('validateGoalInput: calm messages for missing name, bad amount, past or fake date', () => {
  const today = '2026-11-05';
  for (const [name, amount, date] of [['', '300', ''], ['   ', '300', ''], ['Bike', '', ''], ['Bike', 'abc', ''],
    ['Bike', '0', ''], ['Bike', '300', '2026-11-04'], ['Bike', '300', '2026-02-30']]) {
    const result = logic.validateGoalInput(name, amount, date, today);
    assert.strictEqual(result.ok, false, 'should refuse ' + [name, amount, date].join('|'));
    assert.ok(result.message.length > 0);
  }
});

test('addDeposit and deleteGoal return new lists and change only one goal', () => {
  const bike = makeGoal({});
  const trip = makeGoal({ name: 'Trip' });
  const goals = [bike, trip];
  const after = logic.addDeposit(goals, bike.id, 2500, '2026-11-05');
  assert.deepStrictEqual(after[0].deposits, [{ amountCents: 2500, date: '2026-11-05' }]);
  assert.strictEqual(after[1], trip); // untouched
  assert.deepStrictEqual(bike.deposits, []); // the original wasn't changed
  assert.deepStrictEqual(logic.deleteGoal(after, bike.id).map((g) => g.name), ['Trip']);
});

test('cleanGoal: keeps good goals, refuses broken ones, drops extra fields', () => {
  const good = makeGoal({ targetDate: '2027-03-31', deposits: [{ amountCents: 500, date: '2026-11-05', extra: 1 }] });
  assert.deepStrictEqual(logic.cleanGoal({ ...good, isAdmin: true }),
    { ...good, deposits: [{ amountCents: 500, date: '2026-11-05' }] });
  const broken = [
    null, 'goal', makeGoal({ id: '' }), makeGoal({ name: '  ' }), makeGoal({ targetCents: 12.5 }),
    makeGoal({ targetCents: 0 }), makeGoal({ targetDate: '2026-02-30' }), makeGoal({ targetDate: undefined }),
    makeGoal({ deposits: 'lots' }), makeGoal({ deposits: [{ amountCents: -5, date: '2026-11-05' }] }),
    makeGoal({ deposits: [{ amountCents: 5, date: 'soon' }] }),
  ];
  for (const raw of broken) assert.strictEqual(logic.cleanGoal(raw), null, 'should refuse ' + JSON.stringify(raw));
});

test('goal pictures: guessed from the name, kept when picked, unknown ones dropped', () => {
  assert.strictEqual(logic.guessGoalPicture('Trip to Japan'), 'trip');
  assert.strictEqual(logic.guessGoalPicture('Nouvel ordi'), 'laptop');
  assert.strictEqual(logic.guessGoalPicture('Vélo de route'), 'bike'); // the accent doesn't matter
  assert.strictEqual(logic.guessGoalPicture('Scarface poster'), 'jar'); // "car" inside a word doesn't count
  assert.strictEqual(logic.goalPictureFor(makeGoal({ name: 'PS5', picture: 'gift' })), 'gift');
  assert.strictEqual(logic.goalPictureFor(makeGoal({ name: 'PS5' })), 'game');
  assert.strictEqual(logic.cleanGoal(makeGoal({ picture: 'rocket' })).picture, null);
  assert.strictEqual(logic.cleanGoal(makeGoal({ picture: 'car' })).picture, 'car');
});

test('goal pictures: names every object has (constructor, toString) are not pictures', () => {
  // A backup file could hold picture: "constructor". That is not one of our drawings.
  assert.strictEqual(logic.cleanGoal(makeGoal({ picture: 'constructor' })).picture, null);
  assert.strictEqual(logic.cleanGoal(makeGoal({ picture: '__proto__' })).picture, null);
  assert.strictEqual(logic.goalPictureFor(makeGoal({ name: 'PS5', picture: 'toString' })), 'game');
});

test('goalFillHeight: never looks full before the goal is reached', () => {
  assert.ok(logic.goalFillHeight(98) < 24, '98% should not look full');
  assert.ok(logic.goalFillHeight(99) < 24, '99% should not look full');
  assert.strictEqual(logic.goalFillHeight(97), 23);
});

test('goalFillHeight: empty at 0, a sliver for a first deposit, full at 100', () => {
  assert.strictEqual(logic.goalFillHeight(0), 0);
  assert.strictEqual(logic.goalFillHeight(1), 2);
  assert.strictEqual(logic.goalFillHeight(50), 12);
  assert.strictEqual(logic.goalFillHeight(100), 24);
});

test('backup: goals go out and come back the same', () => {
  const goals = [makeGoal({ deposits: [{ amountCents: 1234, date: '2026-11-05' }] }), makeGoal({ targetDate: '2027-01-31' })];
  const text = JSON.stringify(logic.buildBackup([], null, 'x', { goals }));
  const result = logic.parseBackup(text);
  assert.strictEqual(result.ok, true);
  assert.deepStrictEqual(result.goals, goals);
  assert.strictEqual(result.skippedGoalCount, 0);
});

test('backup: an old version 1 file (no goals) still imports', () => {
  const entry = makeEntry({});
  const oldFile = JSON.stringify({ app: 'pocket-budget', version: 1, exportedAt: 'x', hourlyWageCents: 1575, entries: [entry] });
  const result = logic.parseBackup(oldFile);
  assert.strictEqual(result.ok, true);
  assert.deepStrictEqual(result.entries, [entry]);
  assert.deepStrictEqual(result.goals, []);
  assert.strictEqual(result.hourlyWageCents, 1575);
});

test('backup: bad or repeated goals are left out and counted', () => {
  const good = makeGoal({});
  const result = logic.parseBackup(backupText([], { goals: [good, { ...good }, makeGoal({ targetCents: -1 }), 'x'] }));
  assert.deepStrictEqual(result.goals, [good]);
  assert.strictEqual(result.skippedGoalCount, 3);
  // "goals" that isn't a list is treated as no goals, not as a broken file.
  assert.deepStrictEqual(logic.parseBackup(backupText([], { goals: 'lots' })).goals, []);
});

test('mergeById: goals are added, never replaced', () => {
  const here = makeGoal({ name: 'Mine' });
  const fromFile = makeGoal({ name: 'From file' });
  const result = logic.mergeById([here], [{ ...here, name: 'Changed' }, fromFile]);
  assert.deepStrictEqual(result.items.map((g) => g.name), ['Mine', 'From file']);
  assert.strictEqual(result.addedCount, 1);
});

test('importSummary mentions goals', () => {
  assert.strictEqual(logic.importSummary(0, 0, 0, false, { goalsAdded: 2, goalsSkipped: 1 }),
    'No new entries to add. Added 2 goals. 1 goal didn\'t look right and was left out.');
});

// ---------- Monthly budget per category ----------

test('cleanBudgets: only real expense categories with whole cents', () => {
  assert.deepStrictEqual(logic.cleanBudgets({ Food: 20000, Fun: 5000 }), { Food: 20000, Fun: 5000 });
  assert.deepStrictEqual(logic.cleanBudgets({ Food: 12.5, Fun: 0, Bills: -100, School: '5000', Pizza: 100, Job: 100 }), {});
  assert.deepStrictEqual(logic.cleanBudgets({ Food: 100000001 }), {}); // over $1,000,000
  for (const raw of [null, undefined, 'x', [20000], 42]) assert.deepStrictEqual(logic.cleanBudgets(raw), {});
});

test('setBudget: sets, changes and removes, without changing the original', () => {
  const start = { Food: 20000 };
  const changed = logic.setBudget(start, 'Fun', 5000);
  assert.deepStrictEqual(changed, { Food: 20000, Fun: 5000 });
  assert.deepStrictEqual(logic.setBudget(changed, 'Food', 25000), { Food: 25000, Fun: 5000 });
  assert.deepStrictEqual(logic.setBudget(changed, 'Food', null), { Fun: 5000 });
  assert.deepStrictEqual(start, { Food: 20000 });
});

test('budgetRows: spent, left and percent, in button order, expenses only', () => {
  const entries = [
    makeEntry({ category: 'Fun', amountCents: 1250 }),
    makeEntry({ category: 'Food', amountCents: 5000 }),
    makeEntry({ category: 'Food', amountCents: 2500 }),
    makeEntry({ type: 'income', category: 'Job', amountCents: 99999 }),
    makeEntry({ category: 'Transport', amountCents: 900 }), // no budget: not shown
  ];
  assert.deepStrictEqual(logic.budgetRows(entries, { Fun: 5000, Food: 20000 }), [
    { category: 'Food', limitCents: 20000, spentCents: 7500, leftCents: 12500, percent: 37, isOver: false, rolledOverCents: 0 },
    { category: 'Fun', limitCents: 5000, spentCents: 1250, leftCents: 3750, percent: 25, isOver: false, rolledOverCents: 0 },
  ]);
});

test('budgetRows: no budgets set gives no rows', () => {
  assert.deepStrictEqual(logic.budgetRows([makeEntry({})], {}), []);
  assert.deepStrictEqual(logic.budgetRows([], {}), []);
});

test('budgetRows: going over keeps the bar at 100 and left goes below zero', () => {
  const [row] = logic.budgetRows([makeEntry({ category: 'Fun', amountCents: 6200 })], { Fun: 5000 });
  assert.strictEqual(row.percent, 100);
  assert.strictEqual(row.leftCents, -1200);
  assert.strictEqual(row.isOver, true);
  const [exact] = logic.budgetRows([makeEntry({ category: 'Fun', amountCents: 5000 })], { Fun: 5000 });
  assert.strictEqual(exact.isOver, false);
  assert.strictEqual(exact.leftCents, 0);
});

test('budgetStatusText: calm sentences, no alarm words', () => {
  const row = (spentCents, limitCents) => ({ spentCents, limitCents, leftCents: limitCents - spentCents });
  assert.strictEqual(logic.budgetStatusText(row(0, 20000)), '$200 to use');
  assert.strictEqual(logic.budgetStatusText(row(7550, 20000)), '$124.50 left');
  assert.strictEqual(logic.budgetStatusText(row(20000, 20000)), 'All $200 used');
  const over = logic.budgetStatusText(row(21200, 20000));
  assert.strictEqual(over, '$12 past the plan');
  assert.ok(!/over budget|warning|too much|-\$/i.test(over));
});

test('backup: budgets go out and come back; old files have none', () => {
  const text = JSON.stringify(logic.buildBackup([], null, 'x', { budgets: { Food: 20000 } }));
  assert.deepStrictEqual(logic.parseBackup(text).budgets, { Food: 20000 });
  const oldFile = JSON.stringify({ app: 'pocket-budget', version: 1, exportedAt: 'x', entries: [] });
  assert.deepStrictEqual(logic.parseBackup(oldFile).budgets, {});
  assert.deepStrictEqual(logic.parseBackup(backupText([], { budgets: { Food: 'lots', Fun: 500 } })).budgets, { Fun: 500 });
});

test('mergeBudgets: what is here wins, missing categories are filled in', () => {
  const result = logic.mergeBudgets({ Food: 20000 }, { Food: 99999, Fun: 5000 });
  assert.deepStrictEqual(result.budgets, { Food: 20000, Fun: 5000 });
  assert.strictEqual(result.restoredCount, 1);
  assert.strictEqual(logic.importSummary(0, 0, 0, false, { budgetsRestored: 2 }), 'No new entries to add. Restored 2 budgets.');
});

// ---------- Safe to spend ----------

test('daysInMonth: 28, 29, 30 and 31', () => {
  assert.strictEqual(logic.daysInMonth('2026-02'), 28);
  assert.strictEqual(logic.daysInMonth('2028-02'), 29); // leap year
  assert.strictEqual(logic.daysInMonth('2026-11'), 30);
  assert.strictEqual(logic.daysInMonth('2026-12'), 31);
});

test('daysLeftInMonth counts today, and is 1 on the last day', () => {
  assert.strictEqual(logic.daysLeftInMonth('2026-11-01'), 30);
  assert.strictEqual(logic.daysLeftInMonth('2026-11-05'), 26);
  assert.strictEqual(logic.daysLeftInMonth('2026-11-30'), 1);
  assert.strictEqual(logic.daysLeftInMonth('2028-02-29'), 1);
  assert.strictEqual(logic.daysLeftInMonth('2026-12-31'), 1);
});

test('monthsBetween crosses years', () => {
  assert.strictEqual(logic.monthsBetween('2026-11', '2026-11'), 0);
  assert.strictEqual(logic.monthsBetween('2026-11', '2027-03'), 4);
  assert.strictEqual(logic.monthsBetween('2026-11', '2027-11'), 12);
});

test('goalMonthlyPlanCents: missing amount shared over the months left, rounded up', () => {
  // $300 by March 2027, seen in November 2026: Nov, Dec, Jan, Feb, Mar = 5 months.
  assert.strictEqual(logic.goalMonthlyPlanCents(makeGoal({ targetDate: '2027-03-31' }), '2026-11'), 6000);
  // $100 over 3 months = $33.333...: rounded UP to $33.34 so the plan reaches the target.
  assert.strictEqual(logic.goalMonthlyPlanCents(makeGoal({ targetCents: 10000, targetDate: '2027-01-15' }), '2026-11'), 3334);
  // Target month is this month: everything missing is planned now.
  assert.strictEqual(logic.goalMonthlyPlanCents(makeGoal({ targetDate: '2026-11-30' }), '2026-11'), 30000);
});

test('goalMonthlyPlanCents: uses what was saved BEFORE this month, so adding money now does not move the plan', () => {
  const goal = makeGoal({
    targetDate: '2027-03-31',
    deposits: [{ amountCents: 5000, date: '2026-10-10' }, { amountCents: 2000, date: '2026-11-03' }],
  });
  assert.strictEqual(logic.goalMonthlyPlanCents(goal, '2026-11'), 5000); // (30000 - 5000) / 5
  assert.strictEqual(logic.goalAddedInMonth(goal, '2026-11'), 2000);
  assert.strictEqual(logic.goalAddedInMonth(goal, '2026-10'), 5000);
});

test('goalMonthlyPlanCents: 0 with no date, a past date, or when reached', () => {
  assert.strictEqual(logic.goalMonthlyPlanCents(makeGoal({}), '2026-11'), 0);
  assert.strictEqual(logic.goalMonthlyPlanCents(makeGoal({ targetDate: '2026-10-31' }), '2026-11'), 0);
  const reached = makeGoal({ targetDate: '2027-03-31', deposits: [{ amountCents: 30000, date: '2026-10-01' }] });
  assert.strictEqual(logic.goalMonthlyPlanCents(reached, '2026-11'), 0);
});

test('goalStatus: reached, not started, no date, date passed', () => {
  const reached = makeGoal({ targetDate: '2027-03-31', deposits: [{ amountCents: 30000, date: '2026-10-01' }] });
  assert.strictEqual(logic.goalStatus(reached, '2026-11', '2026-01'), 'reached');
  // Nothing saved yet: "not started", even with a date or a past date.
  assert.strictEqual(logic.goalStatus(makeGoal({ targetDate: '2027-03-31' }), '2026-11', '2026-01'), 'empty');
  assert.strictEqual(logic.goalStatus(makeGoal({ targetDate: '2026-10-31' }), '2026-11', '2026-01'), 'empty');
  // No date: no plan, so always on track once started.
  const noDate = makeGoal({ deposits: [{ amountCents: 100, date: '2026-01-05' }] });
  assert.strictEqual(logic.goalStatus(noDate, '2026-11', '2026-01'), 'on-track');
  // The date passed before the target was reached: catching up.
  const passed = makeGoal({ targetDate: '2026-10-31', deposits: [{ amountCents: 100, date: '2026-09-05' }] });
  assert.strictEqual(logic.goalStatus(passed, '2026-11', '2026-01'), 'behind');
});

test('goalStatus: judges LAST month, or this month once its share is in', () => {
  // $300 by March 2027. In October the plan was $50 a month (Oct..Mar = 6 months: 30000 / 6 = 5000).
  const met = makeGoal({ targetDate: '2027-03-31', deposits: [{ amountCents: 5000, date: '2026-10-10' }] });
  assert.strictEqual(logic.goalStatus(met, '2026-11', '2026-01'), 'on-track');
  const short = makeGoal({ targetDate: '2027-03-31', deposits: [{ amountCents: 1000, date: '2026-10-10' }] });
  assert.strictEqual(logic.goalStatus(short, '2026-11', '2026-01'), 'behind');
  // Short last month, but this month's share ((30000-1000)/5 = 5800) is already added: on track again.
  const caughtUp = makeGoal({ targetDate: '2027-03-31', deposits: [{ amountCents: 1000, date: '2026-10-10' }, { amountCents: 5800, date: '2026-11-02' }] });
  assert.strictEqual(logic.goalStatus(caughtUp, '2026-11', '2026-01'), 'on-track');
  // Made last month: too new to judge, so never "behind" yet.
  assert.strictEqual(logic.goalStatus(short, '2026-11', '2026-10'), 'on-track');
});

test('goalStatus: ahead of the first pace, a month off is still on track', () => {
  // Made in January: $300 by March 2027 started at 30000 / 15 months = $20 a month.
  // $250 saved in September, nothing in October or November: only $50 left over
  // 5 months ($10 a month), below the first pace, so it's on track, not "Catching up".
  const ahead = makeGoal({ targetDate: '2027-03-31', deposits: [{ amountCents: 25000, date: '2026-09-15' }] });
  assert.strictEqual(logic.goalStatus(ahead, '2026-11', '2026-01'), 'on-track');
});

test('GOAL_STATUS_WORDS has a calm word for every state', () => {
  for (const state of ['on-track', 'behind', 'reached', 'empty']) {
    assert.strictEqual(typeof logic.GOAL_STATUS_WORDS[state], 'string');
  }
});

test('goalsSetAsideCents: the plan or what was added, whichever is bigger', () => {
  const planned = makeGoal({ targetDate: '2027-03-31' }); // plan 6000
  const partly = { ...planned, id: 'p2', deposits: [{ amountCents: 2000, date: '2026-11-02' }] }; // plan 6000, added 2000
  const extra = { ...planned, id: 'p3', deposits: [{ amountCents: 8000, date: '2026-11-02' }] }; // plan 6000, added 8000
  const noDate = makeGoal({ deposits: [{ amountCents: 1500, date: '2026-11-02' }] }); // plan 0, added 1500
  assert.strictEqual(logic.goalsSetAsideCents([planned], '2026-11'), 6000);
  assert.strictEqual(logic.goalsSetAsideCents([partly], '2026-11'), 6000);
  assert.strictEqual(logic.goalsSetAsideCents([extra], '2026-11'), 8000);
  assert.strictEqual(logic.goalsSetAsideCents([noDate], '2026-11'), 1500);
  assert.strictEqual(logic.goalsSetAsideCents([], '2026-11'), 0);
});

test('billsStillToPayCents: unspent part of the Bills budget, never below 0', () => {
  const bills = [makeEntry({ category: 'Bills', amountCents: 3000 }), makeEntry({ category: 'Food', amountCents: 9999 })];
  assert.strictEqual(logic.billsStillToPayCents(bills, { Bills: 8000 }), 5000);
  assert.strictEqual(logic.billsStillToPayCents(bills, { Bills: 2000 }), 0); // already paid more
  assert.strictEqual(logic.billsStillToPayCents(bills, {}), 0); // no Bills budget set
  assert.strictEqual(logic.billsStillToPayCents([], { Bills: 8000 }), 8000);
});

const pay = (cents) => makeEntry({ type: 'income', category: 'Job', amountCents: cents });

test('safeToSpend: left minus goals and bills, divided by the days left', () => {
  const entries = [pay(60000), makeEntry({ category: 'Food', amountCents: 10000 }), makeEntry({ category: 'Bills', amountCents: 3000 })];
  const goals = [makeGoal({ targetDate: '2027-03-31' })]; // 6000 this month
  const safe = logic.safeToSpend(entries, goals, { Bills: 8000 }, '2026-11-05');
  assert.deepStrictEqual(safe, {
    inCents: 60000,
    leftCents: 47000,
    goalsCents: 6000,
    billsCents: 5000,
    availableCents: 36000,
    daysLeft: 26,
    perDayCents: 1384, // 36000 / 26 = 1384.6..., rounded DOWN
  });
});

test('safeToSpend: no budgets and no goals is just left / days', () => {
  const safe = logic.safeToSpend([pay(10000)], [], {}, '2026-11-28'); // 3 days left
  assert.strictEqual(safe.availableCents, 10000);
  assert.strictEqual(safe.perDayCents, 3333); // $33.33, never $33.34
});

test('safeToSpend: on the last day of the month, everything left is for today', () => {
  const safe = logic.safeToSpend([pay(4567)], [], {}, '2026-11-30');
  assert.strictEqual(safe.daysLeft, 1);
  assert.strictEqual(safe.perDayCents, 4567);
  assert.strictEqual(logic.safeToSpendDetail(safe), '$45.67 for today');
});

test('safeToSpend: never negative per day', () => {
  // More out than in.
  const minus = logic.safeToSpend([pay(1000), makeEntry({ amountCents: 5000 })], [], {}, '2026-11-05');
  assert.strictEqual(minus.availableCents, -4000);
  assert.strictEqual(minus.perDayCents, 0);
  // Left is positive but goals take it all.
  const planned = logic.safeToSpend([pay(5000)], [makeGoal({ targetDate: '2026-11-30' })], {}, '2026-11-05');
  assert.strictEqual(planned.perDayCents, 0);
  // Less than 1 cent a day rounds down to 0.
  assert.strictEqual(logic.safeToSpend([pay(25)], [], {}, '2026-11-05').perDayCents, 0);
});

test('safeToSpendDetail: calm sentences, never a minus sign', () => {
  const entries = [pay(60000), makeEntry({ category: 'Bills', amountCents: 3000 })];
  const safe = logic.safeToSpend(entries, [makeGoal({ targetDate: '2027-03-31' })], { Bills: 8000 }, '2026-11-05');
  assert.strictEqual(logic.safeToSpendDetail(safe),
    '$460.00 for 26 days · after $60 goals, $50 bills');
  assert.strictEqual(logic.safeToSpendDetail(logic.safeToSpend([pay(5000)], [], {}, '2026-11-05')),
    '$50.00 for 26 days');
  const noIncome = logic.safeToSpendDetail(logic.safeToSpend([makeEntry({})], [], {}, '2026-11-05'));
  assert.ok(/Add money in/.test(noIncome));
  const allPlanned = logic.safeToSpendDetail(logic.safeToSpend([pay(5000)], [makeGoal({ targetDate: '2026-11-30' })], {}, '2026-11-05'));
  assert.ok(/set aside/.test(allPlanned));
  const below = logic.safeToSpendDetail(logic.safeToSpend([pay(1000), makeEntry({ amountCents: 5000 })], [], {}, '2026-11-05'));
  for (const text of [noIncome, allPlanned, below]) assert.ok(!/-\$|warning|over/i.test(text), text);
});

test('goalPlanText: plan this month, past date, or nothing', () => {
  const goal = makeGoal({ targetDate: '2027-03-31', deposits: [{ amountCents: 2000, date: '2026-11-03' }] });
  assert.strictEqual(logic.goalPlanText(goal, '2026-11'), '$60.00 this month ($20.00 added)');
  assert.strictEqual(logic.goalPlanText(makeGoal({ targetDate: '2027-03-31' }), '2026-11'), '$60.00 this month');
  assert.ok(/No rush/.test(logic.goalPlanText(makeGoal({ targetDate: '2026-10-01' }), '2026-11')));
  assert.strictEqual(logic.goalPlanText(makeGoal({}), '2026-11'), '');
});

// ---------- Budget styles ----------

test('every expense category is either a need or a want, never both', () => {
  for (const category of logic.EXPENSE_CATEGORIES) {
    const inNeeds = logic.NEEDS_CATEGORIES.includes(category);
    const inWants = logic.WANTS_CATEGORIES.includes(category);
    assert.ok(inNeeds !== inWants, category);
  }
});

test('splitTargets: 50/30/20 that always adds up to the exact money in', () => {
  assert.deepStrictEqual(logic.splitTargets(100000), { needsCents: 50000, wantsCents: 30000, savingsCents: 20000 });
  // $10.01 doesn't split evenly: needs 500.5 -> 500, wants 300.3 -> 300, savings gets the rest (201).
  assert.deepStrictEqual(logic.splitTargets(1001), { needsCents: 500, wantsCents: 300, savingsCents: 201 });
  assert.deepStrictEqual(logic.splitTargets(0), { needsCents: 0, wantsCents: 0, savingsCents: 0 });
  for (const cents of [1, 7, 99, 12345, 99999999]) {
    const t = logic.splitTargets(cents);
    assert.strictEqual(t.needsCents + t.wantsCents + t.savingsCents, cents);
  }
});

test('fiftyThirtyTwenty: needs, wants and goal savings against the guide', () => {
  const entries = [
    pay(100000),
    makeEntry({ category: 'Food', amountCents: 20000 }),
    makeEntry({ category: 'Bills', amountCents: 15000 }),
    makeEntry({ category: 'Fun', amountCents: 40000 }), // above the $300 guide
    makeEntry({ category: 'Other', amountCents: 1000 }),
    makeEntry({ category: 'Food', amountCents: 5000, date: '2026-10-10' }), // another month: not passed in
  ];
  const monthEntries = logic.entriesInMonth(entries, '2026-11');
  const goals = [makeGoal({ deposits: [{ amountCents: 7500, date: '2026-11-02' }, { amountCents: 9999, date: '2026-10-02' }] })];
  const split = logic.fiftyThirtyTwenty(monthEntries, goals, '2026-11');
  assert.strictEqual(split.inCents, 100000);
  assert.deepStrictEqual(split.rows, [
    { group: 'Needs', guidePercent: 50, targetCents: 50000, actualCents: 35000, percent: 70 },
    { group: 'Wants', guidePercent: 30, targetCents: 30000, actualCents: 41000, percent: 100 },
    { group: 'Savings', guidePercent: 20, targetCents: 20000, actualCents: 7500, percent: 37 },
  ]);
});

test('fiftyThirtyTwenty: no money in gives zero guides and empty bars', () => {
  const split = logic.fiftyThirtyTwenty([makeEntry({ category: 'Fun', amountCents: 500 })], [], '2026-11');
  assert.strictEqual(split.inCents, 0);
  assert.deepStrictEqual(split.rows.map((r) => [r.targetCents, r.percent]), [[0, 0], [0, 0], [0, 0]]);
});

test('splitRowText: plain facts, and saving more is good news', () => {
  const row = (group, actualCents, targetCents) => ({ group, actualCents, targetCents });
  assert.strictEqual(logic.splitRowText(row('Needs', 35000, 50000)), '$350 of $500');
  assert.strictEqual(logic.splitRowText(row('Wants', 41000, 30000)), '$410 of $300');
  assert.strictEqual(logic.splitRowText(row('Savings', 25000, 20000)), '$250 of $200, nice!');
});

test('cleanSettings: unknown or missing values fall back to the defaults', () => {
  assert.deepStrictEqual(logic.cleanSettings({ budgetStyle: '503020' }), { budgetStyle: '503020', rollover: false });
  for (const raw of [undefined, null, 'x', [], {}, { budgetStyle: 'fancy' }, { budgetStyle: 503020 }]) {
    assert.deepStrictEqual(logic.cleanSettings(raw), logic.DEFAULT_SETTINGS);
  }
  assert.deepStrictEqual(Object.keys(logic.cleanSettings({ budgetStyle: 'simple', admin: true })), Object.keys(logic.DEFAULT_SETTINGS));
});

test('backup: settings go out and come back; a file without settings gives null', () => {
  const text = JSON.stringify(logic.buildBackup([], null, 'x', { settings: { budgetStyle: '503020' } }));
  assert.deepStrictEqual(logic.parseBackup(text).settings, { budgetStyle: '503020', rollover: false });
  const oldFile = JSON.stringify({ app: 'pocket-budget', version: 1, exportedAt: 'x', entries: [] });
  assert.strictEqual(logic.parseBackup(oldFile).settings, null);
});

test('mergeSettings: the file is used only if the settings here were never changed', () => {
  const defaults = logic.cleanSettings({});
  const picked = { budgetStyle: '503020', rollover: false };
  assert.deepStrictEqual(logic.mergeSettings(defaults, picked), { settings: picked, restored: true });
  assert.deepStrictEqual(logic.mergeSettings(picked, defaults), { settings: picked, restored: false });
  assert.deepStrictEqual(logic.mergeSettings(defaults, null), { settings: defaults, restored: false });
  assert.deepStrictEqual(logic.mergeSettings(defaults, defaults).restored, false); // nothing really changed
  assert.ok(/settings were restored/.test(logic.importSummary(0, 0, 0, false, { settingsRestored: true })));
});

// ---------- Rollover ----------

test('cleanSettings: rollover is off unless it is really true', () => {
  assert.strictEqual(logic.cleanSettings({}).rollover, false);
  assert.strictEqual(logic.cleanSettings({ rollover: true }).rollover, true);
  for (const value of ['true', 1, 'yes', null]) assert.strictEqual(logic.cleanSettings({ rollover: value }).rollover, false);
  // An older backup (style only, no rollover) still gives full settings.
  assert.deepStrictEqual(logic.cleanSettings({ budgetStyle: '503020' }), { budgetStyle: '503020', rollover: false });
});

const october = (category, amountCents) => makeEntry({ category, amountCents, date: '2026-10-15' });

test('effectiveLimits: off means the plain budgets', () => {
  const result = logic.effectiveLimits({ Fun: 5000 }, [october('Fun', 3000)], false);
  assert.deepStrictEqual(result, { limits: { Fun: 5000 }, rolledOver: {} });
});

test('effectiveLimits: unspent part of last month is added', () => {
  const previous = [october('Fun', 3000), october('Food', 20000), makeEntry({ type: 'income', category: 'Job', amountCents: 9999, date: '2026-10-01' })];
  const result = logic.effectiveLimits({ Fun: 5000, Food: 20000, School: 4000 }, previous, true);
  assert.deepStrictEqual(result.limits, { Fun: 7000, Food: 20000, School: 8000 }); // School: nothing spent, all $40 rolls over
  assert.deepStrictEqual(result.rolledOver, { Fun: 2000, School: 4000 }); // Food was fully used
});

test('effectiveLimits: spending more last month never makes this month smaller', () => {
  const result = logic.effectiveLimits({ Fun: 5000 }, [october('Fun', 8000)], true);
  assert.deepStrictEqual(result, { limits: { Fun: 5000 }, rolledOver: {} });
});

test('effectiveLimits: nothing rolls over from a month with no entries, or with no budgets', () => {
  assert.deepStrictEqual(logic.effectiveLimits({ Fun: 5000 }, [], true), { limits: { Fun: 5000 }, rolledOver: {} });
  assert.deepStrictEqual(logic.effectiveLimits({}, [october('Fun', 100)], true), { limits: {}, rolledOver: {} });
});

test('effectiveLimits: does not change the saved budgets object', () => {
  const budgets = { Fun: 5000 };
  logic.effectiveLimits(budgets, [october('Fun', 1000)], true);
  assert.deepStrictEqual(budgets, { Fun: 5000 });
});

test('budgetRows + rollover: the row uses the bigger limit and remembers what rolled over', () => {
  const { limits, rolledOver } = logic.effectiveLimits({ Fun: 5000 }, [october('Fun', 3000)], true);
  const [row] = logic.budgetRows([makeEntry({ category: 'Fun', amountCents: 6000 })], limits, rolledOver);
  assert.deepStrictEqual(row, {
    category: 'Fun', limitCents: 7000, spentCents: 6000, leftCents: 1000, percent: 85, isOver: false, rolledOverCents: 2000,
  });
  // Without rollover the same spending would be over the plan.
  assert.strictEqual(logic.budgetRows([makeEntry({ category: 'Fun', amountCents: 6000 })], { Fun: 5000 })[0].isOver, true);
});

test('rolloverText names last month, or is empty', () => {
  assert.strictEqual(logic.rolloverText(2000, '2026-10'), 'Includes $20 not spent in October');
  assert.strictEqual(logic.rolloverText(1250, '2025-12'), 'Includes $12.50 not spent in December');
  assert.strictEqual(logic.rolloverText(0, '2026-10'), '');
});

test('backup: the rollover setting goes out and comes back', () => {
  const text = JSON.stringify(logic.buildBackup([], null, 'x', { settings: { budgetStyle: 'simple', rollover: true } }));
  assert.deepStrictEqual(logic.parseBackup(text).settings, { budgetStyle: 'simple', rollover: true });
  assert.strictEqual(logic.mergeSettings(logic.cleanSettings({}), { budgetStyle: 'simple', rollover: true }).restored, true);
});

// ---------- Practice investing ----------

const buy = (symbol, shares, priceCents) => ({ id: 't' + symbol + shares + priceCents, side: 'buy', symbol, shares, priceCents, at: '2026-12-04T10:00:00.000Z' });
const sell = (symbol, shares, priceCents) => ({ ...buy(symbol, shares, priceCents), id: 's' + symbol + shares, side: 'sell' });

test('cleanTicker uppercases and refuses odd text', () => {
  assert.strictEqual(logic.cleanTicker(' spy '), 'SPY');
  assert.strictEqual(logic.cleanTicker('brk.b'), 'BRK.B');
  assert.strictEqual(logic.cleanTicker(''), null);
  assert.strictEqual(logic.cleanTicker('1ABC'), null);
  assert.strictEqual(logic.cleanTicker('SPY&token=x'), null, 'no sneaking extra parts into the web address');
  assert.strictEqual(logic.cleanTicker('ABCDEFGHIJK'), null);
});

test('cleanApiKey accepts a key shape and nothing else', () => {
  assert.strictEqual(logic.cleanApiKey('  abc123def456ghi789 '), 'abc123def456ghi789');
  assert.strictEqual(logic.cleanApiKey('my key is abc'), null);
  assert.strictEqual(logic.cleanApiKey('short'), null);
  assert.strictEqual(logic.cleanApiKey(null), null);
});

test('quoteFromFinnhub reads the price in cents and refuses unknown tickers', () => {
  assert.deepStrictEqual(logic.quoteFromFinnhub({ c: 512.345, dp: 0.4123, pc: 510 }, 'SPY', 1000),
    { symbol: 'SPY', priceCents: 51235, changePercent: 0.41, at: 1000, sample: false });
  assert.strictEqual(logic.quoteFromFinnhub({ c: 0, d: null, dp: null, pc: 0, t: 0 }, 'ZZZZ', 1000), null);
  assert.strictEqual(logic.quoteFromFinnhub(null, 'SPY', 1000), null);
});

test('sample quotes are labelled and only exist for the sample list', () => {
  assert.strictEqual(logic.sampleQuote('SPY', 5).sample, true);
  assert.strictEqual(logic.sampleQuote('TSLA', 5), null);
});

test('a saved price is reused for 5 minutes', () => {
  const quote = { symbol: 'SPY', priceCents: 50000, at: 0, sample: false };
  assert.strictEqual(logic.isFreshQuote(quote, 4 * 60 * 1000), true);
  assert.strictEqual(logic.isFreshQuote(quote, 5 * 60 * 1000), false);
  assert.strictEqual(logic.isFreshQuote(null, 0), false);
});

test('parseShares only takes whole numbers from 1', () => {
  assert.strictEqual(logic.parseShares('3'), 3);
  assert.strictEqual(logic.parseShares('0'), null);
  assert.strictEqual(logic.parseShares('1.5'), null);
  assert.strictEqual(logic.parseShares('-2'), null);
  assert.strictEqual(logic.parseShares('abc'), null);
});

test('buying spends cash, selling brings it back', () => {
  let wallet = logic.newPortfolio();
  assert.strictEqual(wallet.cashCents, 100000);
  wallet = logic.applyTrade(wallet, buy('SPY', 1, 50000));
  assert.strictEqual(wallet.cashCents, 50000);
  wallet = logic.applyTrade(wallet, sell('SPY', 1, 52000));
  assert.strictEqual(wallet.cashCents, 102000);
  assert.deepStrictEqual(logic.holdingsFrom(wallet.trades), []);
});

test('tradeProblem stops buying too much and selling what you don\'t own', () => {
  const wallet = logic.applyTrade(logic.newPortfolio(), buy('AAPL', 2, 20000));
  assert.strictEqual(logic.tradeProblem(wallet, 'buy', 'SPY', 1, 50000), '');
  assert.match(logic.tradeProblem(wallet, 'buy', 'SPY', 2, 50000), /You can buy up to 1 share\./);
  assert.match(logic.tradeProblem(wallet, 'sell', 'SPY', 1, 50000), /don't own any SPY/);
  assert.match(logic.tradeProblem(wallet, 'sell', 'AAPL', 3, 20000), /only own 2 shares/);
  assert.strictEqual(logic.tradeProblem(wallet, 'sell', 'AAPL', 2, 20000), '');
  assert.match(logic.tradeProblem(wallet, 'buy', 'SPY', null, 50000), /whole number/);
});

test('average cost: selling half keeps the same price per share', () => {
  const trades = [buy('VTI', 2, 20000), buy('VTI', 2, 30000), sell('VTI', 2, 40000)];
  const [holding] = logic.holdingsFrom(trades);
  assert.deepStrictEqual(holding, { symbol: 'VTI', shares: 2, costCents: 50000 });
  const row = logic.holdingRow(holding, { symbol: 'VTI', priceCents: 30000, at: 0, sample: false });
  assert.strictEqual(row.avgCostCents, 25000);
  assert.strictEqual(row.valueCents, 60000);
  assert.strictEqual(row.gainCents, 10000);
  assert.strictEqual(row.gainPercent, 20);
});

test('portfolioTotals counts unpriced holdings at cost and says so', () => {
  const wallet = logic.applyTrade(logic.applyTrade(logic.newPortfolio(), buy('SPY', 1, 50000)), buy('AAPL', 1, 20000));
  const totals = logic.portfolioTotals(wallet, { SPY: { symbol: 'SPY', priceCents: 55000, at: 0, sample: false } });
  assert.strictEqual(totals.cashCents, 30000);
  assert.strictEqual(totals.investedCents, 55000 + 20000);
  assert.strictEqual(totals.totalCents, 105000);
  assert.strictEqual(totals.sinceStartCents, 5000);
  assert.strictEqual(totals.missingPrices, true);
});

test('cleanPortfolio rebuilds cash from the trades, so a hand-edited number can\'t make money', () => {
  const saved = { cashCents: 99999999, startCents: 100000, trades: [buy('SPY', 1, 50000), buy('SPY', 5, 50000), { nonsense: true }] };
  const wallet = logic.cleanPortfolio(saved);
  assert.strictEqual(wallet.cashCents, 50000, 'the 5-share buy was never affordable, and the broken trade is dropped');
  assert.strictEqual(wallet.trades.length, 1);
  assert.deepStrictEqual(logic.cleanPortfolio(null), logic.newPortfolio());
});

test('gainText and changeText read naturally', () => {
  assert.strictEqual(logic.gainText(1250, 2.5), '+$12.50 (+2.5%)');
  assert.strictEqual(logic.gainText(-300, -1), '-$3.00 (-1%)');
  assert.strictEqual(logic.gainText(null, null), 'no price yet');
  assert.strictEqual(logic.changeText(0.41), '+0.41% today');
  assert.strictEqual(logic.changeText(null), '');
});

test('the Finnhub key never ends up in a backup', () => {
  const backup = logic.buildBackup([], null, '2026-12-04T00:00:00.000Z', { goals: [], budgets: {}, settings: {}, finnhubKey: 'secretkey1234567' });
  assert.ok(!JSON.stringify(backup).includes('secretkey1234567'));
});

test('each lesson card is 80 words or fewer, and there are 6', () => {
  const html = require('fs').readFileSync(__dirname + '/index.html', 'utf8');
  const lessons = [...html.matchAll(/<details class="lesson">[\s\S]*?<p>([\s\S]*?)<\/p>/g)].map((m) => m[1]);
  assert.strictEqual(lessons.length, 6);
  lessons.forEach((text) => {
    const words = text.trim().split(/\s+/).length;
    assert.ok(words <= 80, words + ' words: "' + text.slice(0, 40) + '..."');
  });
});

test('projectGrowth compounds once a year', () => {
  assert.strictEqual(logic.projectGrowth(10000, 6, 1), 10600);
  assert.strictEqual(logic.projectGrowth(10000, 6, 5), 13382);
  assert.strictEqual(logic.projectGrowth(10000, 6, 20), 32071);
  assert.strictEqual(logic.projectGrowth(10000, 0, 20), 10000);
  const rows = logic.projectionRows(10000);
  assert.deepStrictEqual(rows.map((r) => r.years), [1, 5, 10, 20]);
  assert.strictEqual(rows[0].values.length, 2);
});

test('monthlyGrowth at 0% is just the plain sum', () => {
  assert.strictEqual(logic.monthlyGrowth(10000, 0, 1), 120000);
  assert.strictEqual(logic.monthlyGrowth(2550, 0, 5), 153000);
});

test('monthlyGrowth: $100 a month at 12% a year for 1 year is $1,264.65', () => {
  // By hand: monthly rate i = 1.12^(1/12) - 1 = 0.0094888
  // FV = 100 x ((1 + i)^12 - 1) / i = 100 x 0.12 / 0.0094888 = 1264.65
  assert.strictEqual(logic.monthlyGrowth(10000, 12, 1), 126465);
});

test('monthlyGrowth rounds to whole cents only at the end', () => {
  // 1 cent a month at 6%: 12.03... cents, rounded once to 12.
  assert.strictEqual(logic.monthlyGrowth(1, 6, 1), 12);
  assert.ok(Number.isInteger(logic.monthlyGrowth(333, 3, 1)));
  assert.strictEqual(logic.monthlyGrowth(333, 3, 1), 4051);
});

test('monthlyGrowth and leftoverRows give 0 or nothing for bad input', () => {
  assert.strictEqual(logic.monthlyGrowth(-500, 6, 1), 0);
  assert.strictEqual(logic.monthlyGrowth(NaN, 6, 1), 0);
  assert.strictEqual(logic.monthlyGrowth(10000, NaN, 1), 0);
  assert.strictEqual(logic.monthlyGrowth(10000, 6, -1), 0);
  assert.deepStrictEqual(logic.leftoverRows(0), []);
  assert.deepStrictEqual(logic.leftoverRows(-2500), []);
  assert.deepStrictEqual(logic.leftoverRows(NaN), []);
});

test('leftoverRows shows the plain total next to the two example rates', () => {
  const rows = logic.leftoverRows(25000);
  assert.deepStrictEqual(rows.map((r) => r.years), [1, 5, 10, 20]);
  assert.strictEqual(rows[0].putInCents, 300000);
  assert.strictEqual(rows[3].putInCents, 6000000);
  assert.deepStrictEqual(rows[0].values, [logic.monthlyGrowth(25000, 3, 1), logic.monthlyGrowth(25000, 6, 1)]);
  assert.ok(rows[3].values[1] > rows[3].values[0] && rows[3].values[0] > rows[3].putInCents);
});

test('money from a goal counts as money put in, not as a gain', () => {
  let wallet = logic.addPracticeMoney(logic.newPortfolio(), { id: 'd1', cents: 50000, label: 'Bike', at: '2026-12-04' });
  assert.strictEqual(wallet.cashCents, 150000);
  assert.strictEqual(logic.portfolioTotals(wallet, {}).sinceStartCents, 0);
  wallet = logic.applyTrade(wallet, buy('SPY', 3, 50000));
  assert.strictEqual(wallet.deposits.length, 1, 'trades keep the deposits');
  const reloaded = logic.cleanPortfolio(JSON.parse(JSON.stringify(wallet)));
  assert.strictEqual(reloaded.cashCents, 0, 'the 3 shares are only affordable because of the deposit');
  assert.strictEqual(reloaded.trades.length, 1);
});

test('cleanPortfolio ignores a hand-edited startCents and broken deposits', () => {
  const wallet = logic.cleanPortfolio({ startCents: 99999999, trades: [], deposits: [{ id: 'x', cents: -5, label: 'bad', at: 'now' }] });
  assert.strictEqual(wallet.cashCents, 100000);
  assert.strictEqual(wallet.startCents, 100000);
});

// prices.js with a fake fetch (no internet needed). These are async, so
// they run at the very end, before the summary.
const { makePriceSource, newestQuote } = require('./prices.js');
global.quoteFromFinnhub = logic.quoteFromFinnhub; // prices.js uses it like in the browser
function fakeResponse(status, body) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}
const priceTests = [
  ['getQuote asks Finnhub with the ticker and key, safely encoded', async () => {
    const calls = [];
    const source = makePriceSource(async (url) => { calls.push(url); return fakeResponse(200, { c: 100.5, dp: 1 }); }, () => 7);
    const result = await source.getQuote('BRK.B', 'abc123def456');
    assert.strictEqual(calls[0], 'https://finnhub.io/api/v1/quote?symbol=BRK.B&token=abc123def456');
    assert.strictEqual(result.quote.priceCents, 10050);
  }],
  ['getQuote explains a bad key, the limit, an unknown ticker and no internet', async () => {
    const answer = (status, body) => makePriceSource(async () => fakeResponse(status, body)).getQuote('SPY', 'k');
    assert.match((await answer(401, {})).message, /didn't accept that key/);
    assert.match((await answer(429, {})).message, /free limit/);
    assert.match((await answer(200, { c: 0 })).message, /No price found for SPY/);
    const offline = await makePriceSource(async () => { throw new TypeError('Failed to fetch'); }).getQuote('SPY', 'k');
    assert.strictEqual(offline.offline, true);
  }],
];

// ---------- Fair vs last month ----------
test('entriesUpToDay keeps day 1 to N, and a whole shorter month', () => {
  const nov = [
    makeEntry({ date: '2026-11-01' }), makeEntry({ date: '2026-11-04' }),
    makeEntry({ date: '2026-11-05' }), makeEntry({ date: '2026-11-30' }),
  ];
  assert.deepStrictEqual(logic.entriesUpToDay(nov, 4).map((e) => e.date), ['2026-11-01', '2026-11-04']);
  const feb = [makeEntry({ date: '2027-02-28' })];
  assert.strictEqual(logic.entriesUpToDay(feb, 31).length, 1); // Mar 31: all of February counts
});

test('fairCompareTitle', () => {
  assert.strictEqual(logic.fairCompareTitle('November', 4), 'vs November 1–4');
  assert.strictEqual(logic.fairCompareTitle('November', 1), 'vs November 1');
  assert.strictEqual(logic.fairCompareTitle('in September', null), 'vs September');
});

// ---------- Bills and subscriptions ----------
function makeBill(overrides) {
  return { id: 'b1', name: 'Phone', amountCents: 3500, period: 'month', firstDue: '2026-12-15', createdAt: 1, ...overrides };
}

const rentBill = makeBill({ id: 'r', name: 'Rent', amountCents: 60000, firstDue: '2026-10-28' });
const billsDue = (bills, entries, today = '2026-12-10') => logic.billsDueThisMonthCents(bills, entries, today);

test('billsDueThisMonthCents: this month\'s bills, also after their date', () => {
  assert.strictEqual(billsDue([rentBill, makeBill()], []), 63500); // Phone is due on the 15th
  assert.strictEqual(billsDue([rentBill], [], '2026-12-28'), 60000);
  assert.strictEqual(billsDue([rentBill], [], '2026-12-29'), 60000); // not logged yet: no jump the day after
  assert.strictEqual(billsDue([makeBill({ firstDue: '2027-01-02' })], []), 0);
  assert.strictEqual(billsDue([makeBill({ period: 'year', firstDue: '2026-03-01' })], []), 0);
});

test('billsDueThisMonthCents: a payment with the name takes off what was paid', () => {
  assert.strictEqual(billsDue([rentBill], [makeEntry({ amountCents: 60000, note: 'December rent' })]), 0);
  assert.strictEqual(billsDue([rentBill], [makeEntry({ amountCents: 62000, note: 'Rent' })]), 0); // never below 0
  const half = makeEntry({ amountCents: 30000, note: 'Rent' });
  assert.strictEqual(billsDue([rentBill], [half]), 30000);
  assert.strictEqual(billsDue([rentBill], [half, half]), 0);
  // Same word, other thing: only $12 is taken off, not the whole rent.
  assert.strictEqual(billsDue([rentBill], [makeEntry({ category: 'Fun', amountCents: 1200, note: 'Rent a bike' })]), 58800);
});

test('billsDueThisMonthCents: without the name, category Bills and the exact amount', () => {
  const paid = (fields) => makeEntry({ category: 'Bills', amountCents: 60000, note: '', ...fields });
  assert.strictEqual(billsDue([rentBill], [paid()]), 0);
  assert.strictEqual(billsDue([rentBill], [paid({ note: 'LOYER DEC' })]), 0); // the bank's own words
  assert.strictEqual(billsDue([rentBill], [paid({ amountCents: 59900 })]), 60000);
  assert.strictEqual(billsDue([rentBill], [paid({ category: 'Fun' })]), 60000);
});

test('billsDueThisMonthCents: a small named expense or a later bill does not confuse the match', () => {
  // "Rent a bike" takes $12 off the rent, then the real rent still clears it.
  const bike = makeEntry({ amountCents: 1200, note: 'Rent a bike' });
  const rent = makeEntry({ category: 'Bills', amountCents: 60000, note: '' });
  assert.strictEqual(billsDue([rentBill], [bike, rent]), 0);
  // Paying a bill due in January leaves this month's bill of the same amount alone.
  const phone = makeBill({ id: 'p', name: 'Phone', amountCents: 3500 });
  const insurance = makeBill({ id: 'i', name: 'Phone insurance', amountCents: 3500, period: 'year', firstDue: '2027-01-10' });
  const early = makeEntry({ category: 'Bills', amountCents: 3500, note: 'Phone insurance' });
  assert.strictEqual(billsDue([phone, insurance], [early]), 3500);
  // Same name twice: the payment goes to the one due this month.
  const monthly = makeBill({ id: 'm', name: 'Phone insurance', amountCents: 3500 });
  assert.strictEqual(billsDue([insurance, monthly], [early]), 0);
});

test('billsDueThisMonthCents: one payment never pays two bills', () => {
  const netflix = makeBill({ id: 'n', name: 'Netflix', amountCents: 1500 });
  const spotify = makeBill({ id: 's', name: 'Spotify', amountCents: 1500 });
  const pay15 = (note) => makeEntry({ category: 'Bills', amountCents: 1500, note });
  assert.strictEqual(billsDue([netflix, spotify], [pay15('')]), 1500);
  assert.strictEqual(billsDue([netflix, spotify], [pay15(''), pay15('')]), 0);
  assert.strictEqual(billsDue([netflix, spotify], [pay15(''), pay15('Netflix')]), 0);
  // "Phone insurance" also contains "Phone": it goes to the longer name.
  const insurance = makeBill({ id: 'i', name: 'Phone insurance', amountCents: 1000 });
  assert.strictEqual(billsDue([makeBill(), insurance], [makeEntry({ amountCents: 1000, note: 'phone insurance' })]), 3500);
});

test('safeToSpend: rent paid with no note is subtracted once', () => {
  const entries = [makeEntry({ type: 'income', category: 'Job', amountCents: 200000 }), makeEntry({ category: 'Bills', amountCents: 60000, note: '' })];
  assert.strictEqual(logic.safeToSpend(entries, [], { Bills: 60000 }, '2026-12-10', [rentBill]).availableCents, 140000);
});

test('safeToSpend: the Bills list and the Bills budget are not added together', () => {
  const income = [makeEntry({ type: 'income', category: 'Job', amountCents: 110000, date: '2026-12-01' })];
  const rent = [makeBill({ name: 'Rent', amountCents: 60000, firstDue: '2026-12-28' })];
  const safe = (limits, bills) => logic.safeToSpend(income, [], limits, '2026-12-21', bills);
  assert.strictEqual(safe({}, rent).billsCents, 60000);
  assert.strictEqual(safe({}, rent).perDayCents, 4545); // $500 over 11 days
  assert.strictEqual(safe({ Bills: 60000 }, rent).billsCents, 60000); // the same rent, once
  assert.strictEqual(safe({ Bills: 80000 }, rent).billsCents, 80000);
  assert.strictEqual(safe({}, []).billsCents, 0);
});

test('addMonths keeps the day, or the last day of a shorter month', () => {
  assert.strictEqual(logic.addMonths('2027-01-31', 1), '2027-02-28');
  assert.strictEqual(logic.addMonths('2027-01-31', 2), '2027-03-31');
  assert.strictEqual(logic.addMonths('2026-12-15', 1), '2027-01-15');
  assert.strictEqual(logic.addMonths('2028-02-29', 12), '2029-02-28');
});

test('nextDueDate: today or later, counted from the first date', () => {
  const bill = makeBill({ firstDue: '2026-10-31' });
  assert.strictEqual(logic.nextDueDate(bill, '2026-10-31'), '2026-10-31');
  assert.strictEqual(logic.nextDueDate(bill, '2026-11-01'), '2026-11-30');
  assert.strictEqual(logic.nextDueDate(bill, '2026-12-01'), '2026-12-31'); // back to the 31st
  assert.strictEqual(logic.nextDueDate(makeBill({ period: 'year', firstDue: '2026-03-01' }), '2026-12-10'), '2027-03-01');
});

test('upcomingBills sorts soonest first; dueText and the yearly total', () => {
  const rows = logic.upcomingBills([
    makeBill({ id: 'a', name: 'Spotify', amountCents: 1199, firstDue: '2026-12-20' }),
    makeBill({ id: 'b', name: 'Phone', firstDue: '2026-12-11' }),
  ], '2026-12-10');
  assert.deepStrictEqual(rows.map((r) => [r.bill.name, r.daysAway]), [['Phone', 1], ['Spotify', 10]]);
  assert.strictEqual(logic.dueText('2026-12-11', 1), 'Tomorrow');
  assert.strictEqual(logic.dueText('2026-12-13', 3), 'In 3 days');
  assert.strictEqual(logic.billsTotalText([makeBill({ amountCents: 2600 })]), 'About $312 a year, or $26 a month.');
  assert.strictEqual(logic.billsTotalText([]), '');
});

test('validateBillInput and cleanBills', () => {
  assert.strictEqual(logic.validateBillInput('', '5', 'month', '2026-12-15').ok, false);
  assert.strictEqual(logic.validateBillInput('Gym', 'abc', 'month', '2026-12-15').ok, false);
  assert.strictEqual(logic.validateBillInput('Gym', '5', 'week', '2026-12-15').ok, false);
  assert.strictEqual(logic.validateBillInput('Gym', '5', 'month', '2026-02-30').ok, false);
  assert.deepStrictEqual(logic.validateBillInput(' Gym ', '25', 'month', '2026-12-15').fields,
    { name: 'Gym', amountCents: 2500, period: 'month', firstDue: '2026-12-15' });
  const result = logic.cleanBills([makeBill(), makeBill(), makeBill({ id: 'x', amountCents: -1 }), 'junk']);
  assert.strictEqual(result.bills.length, 1);
  assert.strictEqual(result.skipped, 3);
});

test('bills go into the backup and come back out', () => {
  const backup = logic.buildBackup([], null, '2026-12-10T00:00:00.000Z', { bills: [makeBill()] });
  const parsed = logic.parseBackup(JSON.stringify(backup));
  assert.deepStrictEqual(parsed.bills, [makeBill()]);
  const old = logic.parseBackup(JSON.stringify({ ...backup, bills: undefined }));
  assert.deepStrictEqual(old.bills, []);
});

// ---------- Calm month recap ----------
test('showRecap: first week only, last month had entries, not closed', () => {
  const some = [makeEntry({ date: '2026-11-05' })];
  assert.strictEqual(logic.showRecap('2026-12-03', some, null), true);
  assert.strictEqual(logic.showRecap('2026-12-08', some, null), false);
  assert.strictEqual(logic.showRecap('2026-12-03', [], null), false);
  assert.strictEqual(logic.showRecap('2026-12-03', some, '2026-11'), false);
  assert.strictEqual(logic.showRecap('2027-01-02', some, '2026-11'), true); // January recaps December
});

test('monthRecap: where it went, and only true good things', () => {
  const nov = [
    makeEntry({ type: 'income', category: 'Job', amountCents: 50000, date: '2026-11-01' }),
    makeEntry({ category: 'Food', amountCents: 12000, date: '2026-11-03' }),
    makeEntry({ category: 'Fun', amountCents: 9000, date: '2026-11-09' }),
  ];
  const oct = [makeEntry({ category: 'Food', amountCents: 30000, date: '2026-10-03' })];
  const goals = [{ id: 'g', name: 'Bike', targetCents: 30000, targetDate: null, createdAt: 1,
    deposits: [{ amountCents: 2500, date: '2026-11-20' }, { amountCents: 1000, date: '2026-10-02' }] }];
  const recap = logic.monthRecap(nov, oct, goals, { Food: 15000, Fun: 5000 }, '2026-11');
  assert.deepStrictEqual(recap.topCategory, { category: 'Food', cents: 12000 });
  assert.deepStrictEqual(recap.wins, [
    'You kept $290 of what came in.',
    'You spent $90 less than the month before.',
    'You stayed within 1 of 2 budgets.',
    'You put $25 toward your goals.',
  ]);
});

test('monthRecap: a hard month still gets one kind, true sentence', () => {
  const recap = logic.monthRecap([makeEntry({ amountCents: 5000, date: '2026-11-02' })], [], [], {}, '2026-11');
  assert.deepStrictEqual(recap.wins, ['You logged 1 entry. Keeping track is the hard part.']);
});

// ---------- Bank CSV import ----------
test('parseCsv: quotes, ; separator, CRLF and empty lines', () => {
  assert.deepStrictEqual(logic.parseCsv('a,b\r\n"x, y","say ""hi"""\n\n'), [['a', 'b'], ['x, y', 'say "hi"']]);
  assert.deepStrictEqual(logic.parseCsv('Date;Montant\n2026-12-01;-12,50'), [['Date', 'Montant'], ['2026-12-01', '-12,50']]);
});

test('parseBankAmount: signs, parentheses, French and English formats', () => {
  assert.strictEqual(logic.parseBankAmount('-12.50'), -1250);
  assert.strictEqual(logic.parseBankAmount('(12.50)'), -1250);
  assert.strictEqual(logic.parseBankAmount('1 234,56 $'), 123456);
  assert.strictEqual(logic.parseBankAmount('1,234.56'), 123456);
  assert.strictEqual(logic.parseBankAmount('12.5'), 1250);
  assert.strictEqual(logic.parseBankAmount('12.50-'), -1250);
  assert.strictEqual(logic.parseBankAmount(''), null);
  assert.strictEqual(logic.parseBankAmount('abc'), null);
});

test('parseBankDate and guessDateOrder', () => {
  assert.strictEqual(logic.parseBankDate('2026-12-01', 'ymd'), '2026-12-01');
  assert.strictEqual(logic.parseBankDate('01/12/2026', 'dmy'), '2026-12-01');
  assert.strictEqual(logic.parseBankDate('12/01/26', 'mdy'), '2026-12-01');
  assert.strictEqual(logic.parseBankDate('31/02/2026', 'dmy'), null);
  assert.strictEqual(logic.guessDateOrder(['2026/12/01']), 'ymd');
  assert.strictEqual(logic.guessDateOrder(['03/12/2026', '25/11/2026']), 'dmy');
  assert.strictEqual(logic.guessDateOrder(['11/25/2026']), 'mdy');
});

test('guessBankColumns: French header with two amount columns, and no header', () => {
  const rows = logic.parseCsv('Date;Description;Retrait;Dépôt\n2026-12-01;IGA;45,10;\n2026-12-02;Paie;;600,00');
  assert.deepStrictEqual(logic.guessBankColumns(rows), { hasHeader: true, date: 0, amount: 2, moneyIn: 3, description: 1 });
  const bare = logic.parseCsv('12/01/2026,-4.25,TIM HORTONS #123');
  assert.deepStrictEqual(logic.guessBankColumns(bare), { hasHeader: false, date: 0, amount: 1, moneyIn: -1, description: 2 });
});

test('guessBankColumns: "Transaction Date" is the date, not the description', () => {
  const english = logic.parseCsv('Transaction Date,Description,Amount\n2026-12-01,IGA,-45.10');
  assert.strictEqual(logic.guessBankColumns(english).description, 1);
  const french = logic.parseCsv('Date de transaction;Description;Montant\n01/12/2026;IGA;-45,10');
  assert.strictEqual(logic.guessBankColumns(french).description, 1);
  // A "Transaction Type" column holds DEBIT/CREDIT: the real description wins.
  const typed = logic.parseCsv('Date,Transaction Type,Description,Amount\n2026-12-01,DEBIT,IGA,-45.10');
  assert.strictEqual(logic.guessBankColumns(typed).description, 2);
});

test('guessBankColumns: without a header, an amount must show its cents', () => {
  // Made-up line: account number, date, line number, description, amount.
  const rows = logic.parseCsv('0123456,2026/12/01,00001,IGA,"1,045.10"');
  assert.strictEqual(logic.guessBankColumns(rows).amount, 4); // not the account number
  assert.strictEqual(logic.guessBankColumns(logic.parseCsv('2026-12-01;IGA;-45,10 $')).amount, 2);
  assert.strictEqual(logic.guessBankColumns(logic.parseCsv('2026-12-01,IGA,(45.10)')).amount, 2);
  // The first line can be whole dollars: one line with cents is enough.
  const mixed = logic.parseCsv('2026-12-01,GAS,-20\n2026-12-02,IGA,-45.10\n2026-12-03,PAY,600.00');
  assert.strictEqual(logic.guessBankColumns(mixed).amount, 2);
  // No cents anywhere: no guess, you pick the column.
  assert.strictEqual(logic.guessBankColumns(logic.parseCsv('2026-12-01,IGA,0123456')).amount, -1);
});

test('decodeBankText: UTF-8, or the older Windows-1252 when it is not valid UTF-8', () => {
  const text = 'Date;Libellé;Dépôt';
  assert.strictEqual(logic.decodeBankText(new TextEncoder().encode(text)), text);
  // latin1 writes é and ô as the same single bytes as Windows-1252.
  assert.strictEqual(logic.decodeBankText(Buffer.from(text, 'latin1')), text);
  // A UTF-8 file cut in the middle of its last letter (é is 2 bytes): the rest stays right.
  const cut = new TextEncoder().encode(text + ';é').slice(0, -1);
  assert.strictEqual(logic.decodeBankText(cut), text + ';\uFFFD');
});

test('lookAlikeCount: same day and amount with another note, each entry used once', () => {
  const typed = makeEntry({ type: 'expense', amountCents: 325, date: '2026-12-01', note: 'coffee' });
  const line = { type: 'expense', amountCents: 325, date: '2026-12-01', note: 'TIM HORTONS #123' };
  assert.strictEqual(logic.lookAlikeCount([typed], [line]), 1);
  assert.strictEqual(logic.lookAlikeCount([typed], [line, line]), 1); // one coffee typed, so one look-alike
  assert.strictEqual(logic.lookAlikeCount([typed], [{ ...line, date: '2026-12-02' }]), 0);
  assert.strictEqual(logic.lookAlikeCount([typed], [{ ...line, type: 'income' }]), 0);
  // Already imported (same note): that's "already here", not a look-alike.
  assert.strictEqual(logic.lookAlikeCount([{ ...typed, note: line.note }], [line]), 0);
});

test('bankRowsToItems: one signed column, or two columns', () => {
  const two = logic.parseCsv('Date;Description;Retrait;Dépôt\n2026-12-01;IGA;45,10;\n2026-12-02;Paie;;600,00\nbad;x;;');
  const result = logic.bankRowsToItems(two, { hasHeader: true, date: 0, amount: 2, moneyIn: 3, description: 1, dateOrder: 'ymd', outIsNegative: true });
  assert.deepStrictEqual(result.items, [
    { type: 'expense', amountCents: 4510, date: '2026-12-01', note: 'IGA' },
    { type: 'income', amountCents: 60000, date: '2026-12-02', note: 'Paie' },
  ]);
  assert.strictEqual(result.skipped, 1);
  const one = logic.parseCsv('12/01/2026,4.25,Coffee');
  const flipped = logic.bankRowsToItems(one, { hasHeader: false, date: 0, amount: 1, moneyIn: -1, description: 2, dateOrder: 'mdy', outIsNegative: false });
  assert.deepStrictEqual(flipped.items, [{ type: 'expense', amountCents: 425, date: '2026-12-01', note: 'Coffee' }]);
});

test('onlyNewItems: same file twice adds nothing; two real coffees both count once', () => {
  const coffee = { type: 'expense', amountCents: 300, date: '2026-12-01', note: 'Coffee' };
  const first = logic.onlyNewItems([], [coffee, coffee]);
  assert.strictEqual(first.fresh.length, 2);
  const existing = [makeEntry({ ...coffee }), makeEntry({ ...coffee })];
  const again = logic.onlyNewItems(existing, [coffee, coffee, { ...coffee, amountCents: 350 }]);
  assert.deepStrictEqual([again.fresh.length, again.alreadyHere], [1, 2]);
});

// ---------- Quick add from recent ----------
test('recentExpenses: newest first, no repeats, expenses only, max 4', () => {
  const list = [
    makeEntry({ note: 'Coffee', amountCents: 325, category: 'Food', date: '2026-12-09' }),
    makeEntry({ note: 'coffee ', amountCents: 325, category: 'Food', date: '2026-12-08' }),
    makeEntry({ note: 'Bus', amountCents: 375, category: 'Transport', date: '2026-12-10' }),
    makeEntry({ type: 'income', note: 'Pay', category: 'Job', amountCents: 50000, date: '2026-12-10' }),
    makeEntry({ note: '', amountCents: 1000, category: 'Fun', date: '2026-12-01' }),
    makeEntry({ note: 'A', amountCents: 100, category: 'Other', date: '2026-11-30' }),
    makeEntry({ note: 'B', amountCents: 100, category: 'Other', date: '2026-11-29' }),
  ];
  const recents = logic.recentExpenses(list);
  assert.deepStrictEqual(recents.map(logic.recentLabel), ['Bus $3.75', 'Coffee $3.25', 'Fun $10', 'A $1']);
});

// ---------- First steps ----------

test('first steps tick themselves from what is saved', () => {
  const done = (counts) => logic.firstSteps(counts).filter((step) => step.done).map((step) => step.id);
  assert.deepStrictEqual(done({ entryCount: 0, budgetCount: 0, goalCount: 0 }), []);
  assert.deepStrictEqual(done({ entryCount: 4, budgetCount: 0, goalCount: 1 }), ['entry', 'goal']);
  assert.deepStrictEqual(done({ entryCount: 1, budgetCount: 2, goalCount: 1 }), ['entry', 'budget', 'goal']);
});

test('the first steps card shows until all done or hidden', () => {
  const fresh = logic.firstSteps({ entryCount: 0, budgetCount: 0, goalCount: 0 });
  const finished = logic.firstSteps({ entryCount: 1, budgetCount: 1, goalCount: 1 });
  assert.strictEqual(logic.showFirstSteps(fresh, false), true);
  assert.strictEqual(logic.showFirstSteps(fresh, true), false);
  assert.strictEqual(logic.showFirstSteps(finished, false), false);
});

// ---------- Punch card ----------

let punchId = 0;
function spend(date, cents, category = 'Food') {
  punchId += 1;
  return { id: 'p' + punchId, type: 'expense', amountCents: cents, category, note: '', date, createdAt: punchId };
}
const punched = (card) => card.filter((p) => p.done).map((p) => p.id);

test('punch card: nothing punched with no data', () => {
  const card = logic.punchCard({ entries: [], goals: [], budgets: {}, todayIsoDate: '2026-12-11' });
  assert.strictEqual(card.length, 8);
  assert.deepStrictEqual(punched(card), []);
});

test('longestEntryStreak counts days in a row, across a month end', () => {
  const entries = ['2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-01', '2026-12-05'].map((d) => spend(d, 100));
  assert.strictEqual(logic.longestEntryStreak(entries), 4);
  assert.strictEqual(logic.longestEntryStreak([]), 0);
});

test('punch card: under budget and spent less only count finished months', () => {
  const entries = [
    spend('2026-10-05', 30000), // October: $300 of food
    spend('2026-11-05', 15000), // November: $150, under the $200 limit and less than October
    spend('2026-12-02', 1000),  // December is still going: doesn't count
  ];
  const card = logic.punchCard({ entries, goals: [], budgets: { Food: 20000 }, todayIsoDate: '2026-12-11' });
  assert.deepStrictEqual(punched(card), ['first-entry', 'under-budget', 'less']);
});

test('punch card: a month over its limit is not under budget', () => {
  const entries = [spend('2026-11-05', 25000)];
  const card = logic.punchCard({ entries, goals: [], budgets: { Food: 20000 }, todayIsoDate: '2026-12-11' });
  assert.ok(!punched(card).includes('under-budget'));
});

test('punch card: goals, a reached goal and three months of saving', () => {
  const goal = { id: 'g1', name: 'Bike', targetCents: 30000, targetDate: null, createdAt: 1, deposits: [
    { amountCents: 10000, date: '2026-09-01' }, { amountCents: 10000, date: '2026-10-01' }, { amountCents: 10000, date: '2026-11-01' },
  ] };
  const card = logic.punchCard({ entries: [], goals: [goal], budgets: {}, todayIsoDate: '2026-12-11' });
  assert.deepStrictEqual(punched(card), ['goal', 'goal-reached', 'saver']);
});

test('newPunches lists only punches earned since last time', () => {
  const card = [{ id: 'a', done: true }, { id: 'b', done: true }, { id: 'c', done: false }];
  assert.deepStrictEqual(logic.newPunches(card, ['a']), ['b']);
  assert.deepStrictEqual(logic.newPunches(card, ['a', 'b']), []);
});

// ---------- Summary ----------


test('paymentMatchesBill: whole words, any case, no accents', () => {
  assert.strictEqual(logic.paymentMatchesBill('SPOTIFY P2B3 Stockholm', 'Spotify'), true);
  assert.strictEqual(logic.paymentMatchesBill('Vidéotron internet', 'videotron'), true);
  assert.strictEqual(logic.paymentMatchesBill('Headphones', 'Phone'), false);
  assert.strictEqual(logic.paymentMatchesBill('Disney+ monthly', 'Disney+'), true);
  assert.strictEqual(logic.paymentMatchesBill('anything', '!!!'), false);
});

test('priceIncreases: flags a newer, higher payment and the cost per year', () => {
  const bill = { id: 'b1', name: 'Spotify', amountCents: 1099, period: 'month', firstDue: '2026-01-02', createdAt: 1 };
  const entries = [
    { id: 'e1', type: 'expense', amountCents: 1099, note: 'Spotify', date: '2026-11-02', createdAt: 1 },
    { id: 'e2', type: 'expense', amountCents: 1299, note: 'SPOTIFY AB', date: '2026-12-02', createdAt: 2 },
  ];
  const found = logic.priceIncreases([bill], entries, '2026-12-11', []);
  assert.strictEqual(found.length, 1);
  assert.strictEqual(found[0].entry.id, 'e2');
  assert.strictEqual(found[0].newCents, 1299);
  assert.strictEqual(found[0].yearlyExtraCents, 2400);
});

test('priceIncreases: quiet when the price is the same, dismissed, old or far too big', () => {
  const bill = { id: 'b1', name: 'Phone', amountCents: 3500, period: 'month', firstDue: '2026-01-15', createdAt: 1 };
  const pay = (id, amountCents, date) => ({ id, type: 'expense', amountCents, note: 'Phone', date, createdAt: 1 });
  assert.deepStrictEqual(logic.priceIncreases([bill], [pay('a', 3500, '2026-12-01')], '2026-12-11', []), []);
  assert.deepStrictEqual(logic.priceIncreases([bill], [pay('a', 4000, '2026-12-01')], '2026-12-11', ['a']), []);
  assert.deepStrictEqual(logic.priceIncreases([bill], [pay('a', 4000, '2026-08-01')], '2026-12-11', []), []);
  assert.deepStrictEqual(logic.priceIncreases([bill], [pay('a', 90000, '2026-12-01')], '2026-12-11', []), []);
  // Only the LATEST payment counts: a high one followed by a normal one is fine.
  assert.deepStrictEqual(logic.priceIncreases([bill], [pay('a', 4000, '2026-11-01'), pay('b', 3500, '2026-12-01')], '2026-12-11', []), []);
});

test('priceIncreases: a "Phone insurance" payment is not a "Phone" price change', () => {
  const bill = (id, name, amountCents) => ({ id, name, amountCents, period: 'month', firstDue: '2027-01-05', createdAt: 1 });
  const phone = bill('b1', 'Phone', 3500);
  const insurance = bill('b2', 'Phone insurance', 5000);
  const pay = (amountCents) => [{ id: 'e1', type: 'expense', amountCents, note: 'Phone insurance', date: '2027-01-02', createdAt: 1 }];
  assert.deepStrictEqual(logic.priceIncreases([phone, insurance], pay(5000), '2027-01-02', []), []);
  // An unrelated bill whose name is also in the note doesn't hide a real increase.
  const fido = bill('b3', 'Fido', 3500);
  const bills = [fido, bill('b4', 'Internet', 6000)];
  const both = [{ ...pay(4000)[0], note: 'Fido internet' }];
  assert.deepStrictEqual(logic.priceIncreases(bills, both, '2027-01-02', []).map((f) => f.bill.id), ['b3']);
  // The insurance itself going up is still noticed, and only for the insurance.
  const found = logic.priceIncreases([phone, insurance], pay(5500), '2027-01-02', []);
  assert.deepStrictEqual(found.map((f) => f.bill.id), ['b2']);
});

test('importSummary: bills left out of a backup are mentioned', () => {
  const back = logic.parseBackup(JSON.stringify({ app: 'pocket-budget', version: 2, entries: [], bills: [{ id: 'x', name: 'Rent', amountCents: -5 }] }));
  assert.strictEqual(back.skippedBillCount, 1);
  assert.strictEqual(logic.importSummary(0, 0, 0, false, { billsSkipped: back.skippedBillCount }),
    'No new entries to add. 1 bill didn\'t look right and was left out.');
});

test('undoDeposit: takes back only the newest matching deposit', () => {
  const d = (amountCents, date) => ({ amountCents, date });
  const goals = [
    { id: 'g1', deposits: [d(2000, '2027-01-02'), d(500, '2027-01-02'), d(2000, '2027-01-02'), d(700, '2027-01-02')] },
    { id: 'g2', deposits: [d(2000, '2027-01-02')] },
  ];
  const after = logic.undoDeposit(goals, 'g1', 2000, '2027-01-02');
  assert.deepStrictEqual(after[0].deposits.map((x) => x.amountCents), [2000, 500, 700]);
  assert.strictEqual(after[1], goals[1]); // the other goal isn't touched
  assert.strictEqual(goals[0].deposits.length, 4); // nor the original list
  // Nothing matches (another tab already undid it): nothing changes.
  assert.deepStrictEqual(logic.undoDeposit(goals, 'g1', 999, '2027-01-02'), goals);
});

test('categoryTrend: six months per category, average of finished months you used the app', () => {
  const e = (category, amountCents, date, type = 'expense') => ({ id: date + category, type, amountCents, category, note: '', date, createdAt: 1 });
  const entries = [
    e('Fun', 1000, '2026-11-03'),
    e('Food', 10000, '2026-11-10'), e('Food', 20000, '2026-12-10'), e('Food', 500, '2027-01-02'),
    e('Other', 99900, '2026-12-01', 'income'), // income called "Other" isn't spending
  ];
  const rows = logic.categoryTrend(entries, '2027-01', '2027-01');
  assert.deepStrictEqual(rows.map((r) => r.category), ['Food', 'Fun']);
  assert.deepStrictEqual(rows[0].months.map((m) => m.cents), [0, 0, 0, 10000, 20000, 500]);
  assert.deepStrictEqual(rows[0].months.map((m) => m.finished), [true, true, true, true, true, false]);
  // (100 + 200) / 2: not January (not over), not August to October (before the first entry).
  assert.strictEqual(rows[0].averageCents, 15000);
  assert.strictEqual(rows[1].averageCents, 500); // $10 in November, $0 in December
  // First month of use: bars, but no "usual month" yet.
  assert.strictEqual(logic.categoryTrend([e('Food', 500, '2027-01-02')], '2027-01', '2027-01')[0].averageCents, null);
  assert.deepStrictEqual(logic.categoryTrend([], '2027-01', '2027-01'), []);
});

// ---------- Four testers (Jan 2) ----------

test('isSensibleDate: refuses a 2-digit or 5-digit year', () => {
  assert.strictEqual(logic.isSensibleDate('2027-01-02'), true);
  for (const bad of ['0027-01-02', '20277-01-01', '2027-02-30', '']) assert.strictEqual(logic.isSensibleDate(bad), false, bad);
});

test('priceIncreases: quiet about a payment older than the bill, or a twin bill\'s price', () => {
  const bill = (id, name, amountCents, createdAt) => ({ id, name, amountCents, period: 'month', firstDue: '2027-01-05', createdAt });
  const pay = (note, amountCents, createdAt) => [{ id: 'e1', type: 'expense', amountCents, note, date: '2027-01-02', createdAt }];
  // Paid $45, then removed the bill and added it again at $35: a cheaper plan.
  assert.deepStrictEqual(logic.priceIncreases([bill('b', 'Phone', 3500, 20)], pay('Phone', 4500, 10), '2027-01-03', []), []);
  // Two "Phone" bills, $35 and $45: a $45 payment is the second one.
  assert.deepStrictEqual(logic.priceIncreases([bill('b', 'Phone', 3500, 1), bill('c', 'Phone', 4500, 1)], pay('Phone', 4500, 10), '2027-01-03', []), []);
  // Waving off one bill's slip leaves the other bill's.
  const two = [bill('f', 'Fido', 4000, 1), bill('i', 'Internet', 5000, 1)];
  const entries = pay('Fido internet', 5500, 10);
  assert.deepStrictEqual(logic.priceIncreases(two, entries, '2027-01-03', [logic.dismissKey(two[0], entries[0])]).map((f) => f.bill.id), ['i']);
});

test('a goal date that passed earlier this month sets nothing aside', () => {
  const goal = { id: 'g', name: 'Gift', targetCents: 20000, targetDate: '2027-01-10', deposits: [], createdAt: 1 };
  const income = [{ id: 'a', type: 'income', amountCents: 50000, category: 'Job', note: '', date: '2027-01-02', createdAt: 1 }];
  assert.strictEqual(logic.safeToSpend(income, [goal], {}, '2027-01-10').goalsCents, 20000); // still today
  assert.strictEqual(logic.safeToSpend(income, [goal], {}, '2027-01-20').goalsCents, 0);
  assert.strictEqual(logic.goalPlanText(goal, '2027-01', '2027-01-20'), 'Date passed. No rush.');
  const started = { ...goal, deposits: [{ amountCents: 500, date: '2027-01-02' }] };
  assert.strictEqual(logic.goalStatus(started, '2027-01', '2027-01', '2027-01-20'), 'behind');
});

test('bank files: sentences above the table and dates like 20261215 (BMO)', () => {
  const text = 'Following data is valid as of 20261231 (Year/Month/Day)\n\n' +
    'First Bank Card,Transaction Type,Date Posted, Transaction Amount,Description\n' +
    "'500766',DEBIT,20261215,-12.5,TIM HORTONS\n'500766',CREDIT,20261216,500.0,PAY\n";
  const rows = logic.skipBankIntro(logic.parseCsv(text));
  const guess = logic.guessBankColumns(rows);
  const { items, skipped } = logic.bankRowsToItems(rows, { ...guess, dateOrder: 'ymd', outIsNegative: true });
  assert.strictEqual(skipped, 0);
  assert.deepStrictEqual(items.map((i) => [i.type, i.amountCents, i.date, i.note]),
    [['expense', 1250, '2026-12-15', 'TIM HORTONS'], ['income', 50000, '2026-12-16', 'PAY']]);
  assert.strictEqual(logic.parseBankDate('20261315', 'ymd'), null); // no month 13
  // A normal file keeps every row.
  const plain = logic.parseCsv('Date,Description,Amount\n2026-12-01,IGA,-45.10');
  assert.strictEqual(logic.skipBankIntro(plain), plain);
});

test('bank files: odd lines do not change the guesses', () => {
  // A "Total for period" line at the end is not a date.
  assert.strictEqual(logic.guessDateOrder(['2026-12-01', '2026-12-02', 'Total for period']), 'ymd');
  // A store called 1642 on the first line.
  assert.strictEqual(logic.guessBankColumns(logic.parseCsv('2026-12-01,1642,-4.50\n2026-12-02,IGA,-5.00')).description, 1);
  // TD with a closing line that moves no money, and a short last line.
  const td = logic.parseCsv('12/15/2026,TIM,4.50,,995.50\n12/16/2026,PAY,,500.00,1495.50\n12/31/2026,CLOSING BALANCE,,,1495.50\nTotal');
  assert.deepStrictEqual(logic.guessBankColumns(td), { hasHeader: false, date: 0, amount: 2, moneyIn: 3, description: 1 });
  // A sentence full of commas above a French table.
  const french = logic.parseCsv('Compte chèques, EOP, folio 123, Montréal\nDate;Description;Montant\n2026-12-01;IGA;-45,10\n2026-12-02;Bus;-3,75');
  assert.deepStrictEqual(logic.skipBankIntro(french)[1], ['2026-12-01', 'IGA', '-45,10']);
});

test('priceIncreases: twin bills, a real rise before the other twin is paid', () => {
  const bill = (id, amountCents) => ({ id, name: 'Phone', amountCents, period: 'month', firstDue: '2027-01-05', createdAt: 1 });
  const pay = (id, amountCents, date) => ({ id, type: 'expense', amountCents, note: 'Phone', date, createdAt: 5 });
  const found = logic.priceIncreases([bill('a', 3500), bill('b', 4500)], [pay('1', 3800, '2027-01-02'), pay('2', 4500, '2027-01-05')], '2027-01-06', []);
  assert.deepStrictEqual(found.map((f) => [f.bill.id, f.newCents]), [['a', 3800]]);
});

test('bank files: an inch mark is text, not an opening quote', () => {
  const rows = logic.parseCsv('2026-12-01,PIZZA 12" EXTRA,-20.00\n2026-12-02,"Bus, 24",-3.75\n2026-12-03,IGA,-45.10');
  assert.deepStrictEqual(rows.map((r) => r[1]), ['PIZZA 12" EXTRA', 'Bus, 24', 'IGA']);
});

test('bank files: no names, and separate out and in columns (TD, CIBC)', () => {
  const rows = logic.parseCsv('12/15/2026,TIM HORTONS,4.50,,995.50\n12/16/2026,PAY,,500.00,1495.50\n12/17/2026,IGA,45.10,,1450.40');
  const guess = logic.guessBankColumns(rows);
  assert.deepStrictEqual(guess, { hasHeader: false, date: 0, amount: 2, moneyIn: 3, description: 1 });
  const { items } = logic.bankRowsToItems(rows, { ...guess, dateOrder: 'mdy', outIsNegative: true });
  assert.deepStrictEqual(items.map((i) => i.type), ['expense', 'income', 'expense']);
});

test('bank files: Tangerine\'s Name column is the note, and lines past the limit are counted', () => {
  const guess = logic.guessBankColumns([['Date', 'Transaction', 'Name', 'Memo', 'Amount']]);
  assert.strictEqual(guess.description, 2);
  const rows = Array.from({ length: 5003 }, () => ['2026-12-01', 'x', '-1.00']);
  const result = logic.bankRowsToItems(rows, { hasHeader: false, date: 0, amount: 2, moneyIn: -1, description: 1, dateOrder: 'ymd', outIsNegative: true });
  assert.deepStrictEqual([result.items.length, result.tooMany], [5000, 3]);
});

test('billWithAmount keeps the id and due dates', () => {
  const bill = { id: 'b1', name: 'Gym', amountCents: 2000, period: 'month', firstDue: '2026-01-31', createdAt: 5 };
  assert.deepStrictEqual(logic.billWithAmount(bill, 2500), { ...bill, amountCents: 2500 });
  assert.strictEqual(bill.amountCents, 2000);
});

// ---------- Bug hunt (Dec 2026) ----------

test('parseCsv: a French file with every cell in quotes still splits on ;', () => {
  // The commas inside the quotes are text (and decimal commas), not separators.
  const rows = logic.parseCsv('"05/12/2026";"Café, croissant, jus";"-12,50"\n"06/12/2026";"Bus";"-3,25"');
  assert.deepStrictEqual(rows, [['05/12/2026', 'Café, croissant, jus', '-12,50'], ['06/12/2026', 'Bus', '-3,25']]);
});

test('parseCsv: as many ; as , on the first line means ; (French decimal commas)', () => {
  const rows = logic.parseCsv('05/12/2026;Achat, Tim;-3,25\n06/12/2026;Bus;-3,25');
  assert.deepStrictEqual(rows[0], ['05/12/2026', 'Achat, Tim', '-3,25']);
  // A plain English file is still read with commas.
  assert.deepStrictEqual(logic.parseCsv('2026-12-01,IGA,-45.10'), [['2026-12-01', 'IGA', '-45.10']]);
});

test('parseBankDate: a date with a time after it (2026-12-05T14:32:00) keeps the date', () => {
  assert.strictEqual(logic.parseBankDate('2026-12-05T14:32:00', 'ymd'), '2026-12-05');
  assert.strictEqual(logic.parseBankDate('2026-12-05 14:32', 'ymd'), '2026-12-05');
  assert.strictEqual(logic.parseBankDate('2026-12-05T14:32:00.000Z', 'ymd'), '2026-12-05');
});

test('fairCompareTitle never names a day the other month does not have', () => {
  // March 30 is compared with ALL of February (28 days), so the title says 1–28.
  assert.strictEqual(logic.fairCompareTitle('February', 30, 28), 'vs February 1–28');
  assert.strictEqual(logic.fairCompareTitle('February', 29, 29), 'vs February 1–29');
  assert.strictEqual(logic.fairCompareTitle('November', 31, 30), 'vs November 1–30');
  assert.strictEqual(logic.fairCompareTitle('November', 4, 30), 'vs November 1–4');
});

test('parseBankAmount: thousands without decimals, French thousands with a dot, and junk', () => {
  assert.strictEqual(logic.parseBankAmount('1,234'), 123400);
  assert.strictEqual(logic.parseBankAmount('1.234,56'), 123456);
  assert.strictEqual(logic.parseBankAmount('$-12.50'), -1250);
  assert.strictEqual(logic.parseBankAmount('CAD 12,50'), 1250);
  assert.strictEqual(logic.parseBankAmount(','), null);
  assert.strictEqual(logic.parseBankAmount('-'), null);
  assert.strictEqual(logic.parseBankAmount(null), null);
});

test('parseBankDate: Feb 29 only in a leap year, and text dates are refused', () => {
  assert.strictEqual(logic.parseBankDate('29/02/2028', 'dmy'), '2028-02-29');
  assert.strictEqual(logic.parseBankDate('29/02/2027', 'dmy'), null);
  assert.strictEqual(logic.parseBankDate('Dec 5, 2026', 'mdy'), null);
  assert.strictEqual(logic.parseBankDate('', 'ymd'), null);
});

test('bankRowsToItems: a 0.00 line is skipped, not imported as $0', () => {
  const rows = logic.parseCsv('2026-12-01,Fee reversal,0.00\n2026-12-02,IGA,-4.10');
  const { items, skipped } = logic.bankRowsToItems(rows, { hasHeader: false, date: 0, amount: 2, moneyIn: -1, description: 1, dateOrder: 'ymd', outIsNegative: true });
  assert.strictEqual(skipped, 1);
  assert.deepStrictEqual(items, [{ type: 'expense', amountCents: 410, date: '2026-12-02', note: 'IGA' }]);
});

test('onlyNewItems: the same file twice adds nothing; case and spaces in notes do not matter', () => {
  const items = [
    { type: 'expense', amountCents: 300, date: '2026-12-01', note: 'TIM HORTONS' },
    { type: 'expense', amountCents: 300, date: '2026-12-01', note: 'TIM HORTONS' },
  ];
  const first = logic.onlyNewItems([], items);
  assert.strictEqual(first.fresh.length, 2); // two real coffees the same day both get in
  const saved = first.fresh.map((item, i) => ({ ...item, id: 'x' + i, category: 'Other', note: ' tim hortons ', createdAt: i }));
  const again = logic.onlyNewItems(saved, items);
  assert.deepStrictEqual(again, { fresh: [], alreadyHere: 2 });
});

test('nextDueDate: a yearly bill on Feb 29 comes back on Feb 28, then Feb 29 in leap years', () => {
  const bill = { id: 'b', name: 'Domain', amountCents: 1500, period: 'year', firstDue: '2028-02-29', createdAt: 1 };
  assert.strictEqual(logic.nextDueDate(bill, '2028-03-01'), '2029-02-28');
  assert.strictEqual(logic.nextDueDate(bill, '2031-03-01'), '2032-02-29');
  // A first date still in the future is the next due date.
  assert.strictEqual(logic.nextDueDate(bill, '2027-01-01'), '2028-02-29');
});

test('upcomingBills: days away stay whole across the November time change', () => {
  // Nov 1, 2026 is the DST change in Montreal: a day with 25 hours.
  const bill = { id: 'b', name: 'Phone', amountCents: 3500, period: 'month', firstDue: '2026-11-03', createdAt: 1 };
  assert.strictEqual(logic.upcomingBills([bill], '2026-10-31')[0].daysAway, 3);
});

test('holdingsFrom: selling part keeps the average cost, selling all clears it', () => {
  const t = (side, shares, priceCents) => ({ id: side + shares, side, symbol: 'SPY', shares, priceCents, at: 'x' });
  const partial = logic.holdingsFrom([t('buy', 3, 1000), t('buy', 1, 2000), t('sell', 2, 5000)]);
  // Paid $50 for 4 shares ($12.50 each); 2 sold, so 2 left that cost $25.
  assert.deepStrictEqual(partial, [{ symbol: 'SPY', shares: 2, costCents: 2500 }]);
  const all = logic.holdingsFrom([t('buy', 3, 1000), t('sell', 3, 900)]);
  assert.deepStrictEqual(all, []);
  // Buying again after selling everything starts fresh, at the new price.
  const again = logic.holdingsFrom([t('buy', 3, 1000), t('sell', 3, 900), t('buy', 1, 700)]);
  assert.deepStrictEqual(again, [{ symbol: 'SPY', shares: 1, costCents: 700 }]);
});

test('sharesOwned and holdingRow: gain, loss and percent', () => {
  let p = logic.newPortfolio();
  p = logic.applyTrade(p, { id: 't1', side: 'buy', symbol: 'VTI', shares: 2, priceCents: 25000, at: 'x' });
  assert.strictEqual(logic.sharesOwned(p, 'VTI'), 2);
  assert.strictEqual(logic.sharesOwned(p, 'SPY'), 0);
  const holding = logic.holdingsFrom(p.trades)[0];
  const down = logic.holdingRow(holding, { priceCents: 24000, sample: false });
  assert.strictEqual(down.gainCents, -2000);
  assert.strictEqual(down.gainPercent, -4);
  assert.strictEqual(logic.gainText(down.gainCents, down.gainPercent), '-$20.00 (-4%)');
  const flat = logic.holdingRow(holding, { priceCents: 25000, sample: true });
  assert.strictEqual(flat.gainCents, 0);
  assert.strictEqual(flat.sample, true);
});

test('cleanPortfolio: a sell of more shares than owned is dropped when loading', () => {
  const raw = {
    trades: [
      { id: 't1', side: 'buy', symbol: 'SPY', shares: 1, priceCents: 50000, at: 'x' },
      { id: 't2', side: 'sell', symbol: 'SPY', shares: 5, priceCents: 90000, at: 'x' },
    ],
  };
  const p = logic.cleanPortfolio(raw);
  assert.strictEqual(p.trades.length, 1);
  assert.strictEqual(p.cashCents, 50000);
});

test('quoteFromFinnhub: price in whole cents, unknown ticker is null', () => {
  assert.strictEqual(logic.quoteFromFinnhub({ c: 4.35, dp: 0 }, 'X', 1).priceCents, 435);
  assert.strictEqual(logic.quoteFromFinnhub({ c: 0, d: null, dp: null }, 'ZZZZQ', 1), null);
  assert.strictEqual(logic.quoteFromFinnhub(null, 'X', 1), null);
});

test('effectiveLimits + budgetRows across a year end (December rolls into January)', () => {
  const december = [makeEntry({ category: 'Fun', amountCents: 3000, date: '2026-12-10' })];
  const { limits, rolledOver } = logic.effectiveLimits({ Fun: 5000 }, december, true);
  assert.deepStrictEqual(limits, { Fun: 7000 });
  assert.strictEqual(logic.rolloverText(rolledOver.Fun, logic.shiftMonth('2027-01', -1)), 'Includes $20 not spent in December');
});

test('safeToSpend: on Feb 29 of a leap year, 1 day is left', () => {
  const safe = logic.safeToSpend([makeEntry({ type: 'income', category: 'Job', amountCents: 1000, date: '2028-02-01' })], [], {}, '2028-02-29');
  assert.strictEqual(safe.daysLeft, 1);
  assert.strictEqual(safe.perDayCents, 1000);
});

// ---------- Bug hunt 2: the screens ----------

// A request that never answers. Before the fix, getQuote waited forever and
// the Look up button stayed greyed out on "Looking up SPY..." until a reload.
// The test gives up after half a second, so a hang shows up as a failure.
function settlesWithin(promise, ms) {
  let timer;
  const tooLong = new Promise((resolve) => { timer = setTimeout(() => resolve('still waiting'), ms); });
  return Promise.race([promise, tooLong]).finally(() => clearTimeout(timer));
}
priceTests.push(
  ['getQuote gives up on a request that never answers', async () => {
    const neverAnswers = () => new Promise(() => {});
    const result = await settlesWithin(makePriceSource(neverAnswers, () => 7, 20).getQuote('SPY', 'k'), 500);
    assert.notStrictEqual(result, 'still waiting');
    assert.strictEqual(result.ok, false);
    assert.match(result.message, /taking too long/);
  }],
  ['getQuote gives up when the answer starts but its body never finishes', async () => {
    const slowBody = async () => ({ ok: true, status: 200, json: () => new Promise(() => {}) });
    const result = await settlesWithin(makePriceSource(slowBody, () => 7, 20).getQuote('SPY', 'k'), 500);
    assert.notStrictEqual(result, 'still waiting');
    assert.strictEqual(result.ok, false);
  }],
  ['getQuote still answers normally when Finnhub is quick (the timer does not get in the way)', async () => {
    const quick = async () => fakeResponse(200, { c: 12.34, dp: null });
    const result = await makePriceSource(quick, () => 7, 1000).getQuote('SPY', 'k');
    assert.strictEqual(result.ok, true);
    assert.strictEqual(result.quote.priceCents, 1234);
  }],
  ['getQuote says "had a problem" for a 500 and copes with a body that is not JSON', async () => {
    const badJson = async () => ({ ok: true, status: 200, json: async () => { throw new SyntaxError('Unexpected token <'); } });
    assert.match((await makePriceSource(badJson).getQuote('SPY', 'k')).message, /No price found/);
    const serverDown = async () => fakeResponse(500, {});
    assert.match((await makePriceSource(serverDown).getQuote('SPY', 'k')).message, /code 500/);
  }],
);

// storage.js with a pretend localStorage, so we can test the hard cases:
// broken saved text, storage that is full, and storage that is blocked
// (some private modes throw on every call). storage.js uses the logic.js
// functions as globals, like in the browser, so we hand them over first.
Object.assign(global, logic);
function fakeStorage(start) {
  const data = new Map(Object.entries(start || {}));
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => { data.set(key, String(value)); },
    removeItem: (key) => { data.delete(key); },
    data,
  };
}
const blockedStorage = {
  getItem() { throw new Error('SecurityError: blocked'); },
  setItem() { throw new Error('SecurityError: blocked'); },
  removeItem() { throw new Error('SecurityError: blocked'); },
};
const fullStorage = { ...fakeStorage(), setItem() { throw new Error('QuotaExceededError'); } };
const storage = require('./storage.js');
// storage.js prints a warning each time it gives up (handy in the browser's
// console). Here those warnings are expected, so we hush them for these tests.
const realWarn = console.warn;
console.warn = () => {};

test('storage: broken saved text loads as empty, never crashes', () => {
  global.localStorage = fakeStorage({
    'budget-app.v1.entries': '{not json',
    'budget-app.v1.goals': 'null',
    'budget-app.v1.budgets': '[1,2]',
    'budget-app.v1.settings': '"text"',
    'budget-app.v1.bills': '{"a":1}',
    'budget-app.v1.hourlyWageCents': '"15.75"',
    'budget-app.v1.priceCache': '"abc"',
    'budget-app.v1.practicePortfolio': '42',
    'budget-app.v1.price-dismissed': '{"x":1}',
    'budget-app.v1.punches-seen': '"first-entry"',
  });
  assert.deepStrictEqual(storage.loadEntries(), []);
  assert.deepStrictEqual(storage.loadGoals(), []);
  assert.deepStrictEqual(storage.loadBudgets(), {});
  assert.deepStrictEqual(storage.loadSettings(), logic.cleanSettings({}));
  assert.deepStrictEqual(storage.loadBills(), []);
  assert.strictEqual(storage.loadHourlyWageCents(), null);
  assert.deepStrictEqual(storage.loadQuotes(), {});
  assert.deepStrictEqual(storage.loadPortfolio(), logic.newPortfolio());
  assert.deepStrictEqual(storage.loadPriceDismissed(), []);
  assert.strictEqual(storage.loadPunchesSeen(), null);
});

test('storage: one broken entry is dropped, the good ones stay', () => {
  const good = makeEntry({});
  global.localStorage = fakeStorage({ 'budget-app.v1.entries': JSON.stringify([good, null, { id: 'x' }, 'text']) });
  assert.deepStrictEqual(storage.loadEntries(), [good]);
});

test('storage: blocked storage (private mode) loads defaults and every save says false', () => {
  global.localStorage = blockedStorage;
  assert.deepStrictEqual(storage.loadEntries(), []);
  assert.deepStrictEqual(storage.loadSettings(), logic.cleanSettings({}));
  assert.strictEqual(storage.loadFinnhubKey(), null);
  assert.strictEqual(storage.loadRecapClosed(), null);
  assert.strictEqual(storage.loadFirstStepsHidden(), false);
  assert.strictEqual(storage.saveEntries([]), false);
  assert.strictEqual(storage.saveGoals([]), false);
  assert.strictEqual(storage.saveHourlyWageCents(1500), false);
  assert.strictEqual(storage.savePortfolio(logic.newPortfolio()), false);
  // These only hide a card or a note: they must not throw either.
  storage.saveRecapClosed('2026-11');
  storage.saveFirstStepsHidden();
  storage.savePunchesSeen([]);
  storage.savePriceDismissed([]);
  storage.clearFinnhubKey();
});

test('storage: full storage refuses the save but keeps what was saved before', () => {
  const old = makeEntry({});
  global.localStorage = { ...fullStorage, getItem: () => JSON.stringify([old]) };
  assert.strictEqual(storage.saveEntries([old, makeEntry({})]), false);
  assert.deepStrictEqual(storage.loadEntries(), [old]);
});

test('storage: what is saved comes back the same', () => {
  global.localStorage = fakeStorage();
  const entry = makeEntry({ note: '<b>hi</b>' });
  assert.strictEqual(storage.saveEntries([entry]), true);
  assert.deepStrictEqual(storage.loadEntries(), [entry]);
  assert.strictEqual(storage.saveHourlyWageCents(1575), true);
  assert.strictEqual(storage.loadHourlyWageCents(), 1575);
  assert.strictEqual(storage.saveHourlyWageCents(null), true);
  assert.strictEqual(storage.loadHourlyWageCents(), null);
  storage.savePriceDismissed(Array.from({ length: 250 }, (_, i) => 'e' + i));
  assert.strictEqual(storage.loadPriceDismissed().length, 200); // only the newest 200 are kept
  assert.strictEqual(storage.loadPriceDismissed()[0], 'e50');
});

console.warn = realWarn;

test('bug hunt 3: a practice/price change in another tab does not redraw the main page', () => {
  assert.strictEqual(storage.isPracticeStorageKey('budget-app.v1.practicePortfolio'), true);
  assert.strictEqual(storage.isPracticeStorageKey('budget-app.v1.priceCache'), true);
  assert.strictEqual(storage.isPracticeStorageKey('budget-app.v1.finnhubKey'), true);
  assert.strictEqual(storage.isPracticeStorageKey('budget-app.v1.goals'), false);
  assert.strictEqual(storage.isPracticeStorageKey(null), false); // "everything cleared" still redraws
});

test('bug hunt 3: a redraw keeps half-typed "Add money" amounts, but not for a deleted goal', () => {
  const kept = logic.depositsToKeep({ g1: '12,5', g2: '', g3: '40' }, ['g1', 'g2']);
  assert.deepStrictEqual(kept, { g1: '12,5' }); // g2 was empty, g3's goal is gone
  assert.deepStrictEqual(logic.depositsToKeep({}, ['g1']), {});
});

test('isAppStorageKey: only this app\'s keys (or "everything cleared") mean "reload"', () => {
  assert.strictEqual(storage.isAppStorageKey('budget-app.v1.entries'), true);
  assert.strictEqual(storage.isAppStorageKey('budget-app.v1.practicePortfolio'), true);
  assert.strictEqual(storage.isAppStorageKey(null), true); // localStorage.clear() in another tab
  assert.strictEqual(storage.isAppStorageKey('threshold-plans-prototype'), false);
  assert.strictEqual(storage.isAppStorageKey(''), false);
});

test('newestQuote keeps the newer of the shown price and the saved one', () => {
  const old = { symbol: 'SPY', priceCents: 50000, at: 1000, sample: true, changePercent: null };
  const fresh = { symbol: 'SPY', priceCents: 51000, at: 2000, sample: false, changePercent: 1 };
  assert.strictEqual(newestQuote(old, { SPY: fresh }), fresh);
  assert.strictEqual(newestQuote(fresh, { SPY: old }), fresh); // an older saved one never replaces it
  assert.strictEqual(newestQuote(old, {}), old);
  assert.strictEqual(newestQuote(null, { SPY: fresh }), null); // nothing shown stays nothing
});

// ---------- Bug hunt 3: data and time ----------
// Export then import must give back exactly what you had; a page left open
// overnight must follow the calendar; a year of entries must still fit.

const CSV_MAPPING = { hasHeader: false, date: 0, description: 1, amount: 2, moneyIn: -1, outIsNegative: true, dateOrder: 'ymd' };

test('bug hunt 3: a long bank description is cut without a space or half an emoji at the end', () => {
  const rows = [
    ['2026-12-05', 'A'.repeat(79) + ' tail text', '-12.50'], // the cut lands just after a space
    ['2026-12-05', 'B'.repeat(79) + '\u{1F389} party', '-3.00'], // the cut lands inside an emoji
  ];
  const notes = logic.bankRowsToItems(rows, CSV_MAPPING).items.map((item) => item.note);
  assert.strictEqual(notes[0], 'A'.repeat(79));
  assert.strictEqual(notes[1], 'B'.repeat(79));
});

test('bug hunt 3: a bank-imported entry comes back from a backup exactly the same', () => {
  const rows = [['2026-12-05', 'A'.repeat(79) + ' tail text', '-12.50']];
  const entries = logic.bankRowsToItems(rows, CSV_MAPPING).items
    .map((item, i) => ({ id: 'bank' + i, ...item, category: 'Other', createdAt: 1000 + i }));
  const back = logic.parseBackup(JSON.stringify(logic.buildBackup(entries, null, 'x')));
  assert.deepStrictEqual(back.entries, entries);
});

test('bug hunt 3: a backup note longer than 80 is cut without half an emoji', () => {
  const entry = makeEntry({ note: 'C'.repeat(79) + '\u{1F389}' }); // 81 characters to JavaScript
  const back = logic.parseBackup(JSON.stringify(logic.buildBackup([entry], null, 'x')));
  assert.strictEqual(back.entries[0].note, 'C'.repeat(79));
});

test('bug hunt 3: export then import gives back every part unchanged', () => {
  const entries = [
    makeEntry({ note: 'Lunch', date: '2026-12-01' }),
    makeEntry({ type: 'income', category: 'Job', amountCents: 50000, note: '', date: '2026-12-02' }),
  ];
  const goals = [
    { id: 'g1', name: 'Bike', targetCents: 30000, targetDate: '2027-03-31', deposits: [{ amountCents: 2500, date: '2026-12-03' }], createdAt: 5, picture: 'jar' },
    { id: 'g2', name: 'Trip', targetCents: 90000, targetDate: null, deposits: [], createdAt: 6, picture: null },
  ];
  const bills = [{ id: 'b1', name: 'Phone', amountCents: 3500, period: 'month', firstDue: '2026-12-15', createdAt: 7 }];
  const budgets = { Food: 20000, Fun: 5000 };
  const settings = { budgetStyle: '503020', rollover: true };
  const file = JSON.stringify(logic.buildBackup(entries, 1575, '2026-12-19T10:00:00.000Z', { goals, budgets, settings, bills }));
  const back = logic.parseBackup(file);
  assert.deepStrictEqual(back.entries, entries);
  assert.deepStrictEqual(back.goals, goals);
  assert.deepStrictEqual(back.bills, bills);
  assert.deepStrictEqual(back.budgets, budgets);
  assert.deepStrictEqual(back.settings, settings);
  assert.strictEqual(back.hourlyWageCents, 1575);
  assert.strictEqual(back.skippedCount + back.skippedGoalCount + back.skippedBillCount, 0);
});

test('bug hunt 3: an old goal with no picture field still loads, as "guess from the name"', () => {
  const old = { id: 'g1', name: 'Bike', targetCents: 30000, targetDate: null, deposits: [], createdAt: 5 };
  assert.strictEqual(logic.cleanGoal(old).picture, null);
});

test('bug hunt 3: a page left open follows the calendar into a new month', () => {
  // You were on "this month" (November) when the page last drew, on Nov 30.
  assert.strictEqual(logic.followToday('2026-11', '2026-11-30', '2026-12-01'), '2026-12');
  // New Year: December follows into January of the next year.
  assert.strictEqual(logic.followToday('2026-12', '2026-12-31', '2027-01-01'), '2027-01');
  // Looking back at October on purpose: you stay on October.
  assert.strictEqual(logic.followToday('2026-10', '2026-11-30', '2026-12-01'), '2026-10');
  // Same month, next day: nothing moves.
  assert.strictEqual(logic.followToday('2026-12', '2026-12-18', '2026-12-19'), '2026-12');
});

test('bug hunt 3: a year of 5,000 entries fits in a backup and every month adds up', () => {
  const big = [];
  for (let i = 0; i < 5000; i += 1) {
    const day = logic.addDays('2026-01-01', Math.floor((i * 365) / 5000));
    big.push(makeEntry({ amountCents: 100 + (i % 900), note: 'Groceries at the market', date: day }));
  }
  const text = JSON.stringify(logic.buildBackup(big, null, 'x'));
  assert.ok(text.length < logic.MAX_BACKUP_BYTES / 4, 'a year is far under the backup limit: ' + text.length);
  const back = logic.parseBackup(text);
  assert.strictEqual(back.entries.length, 5000);
  // The twelve months together hold every cent, none counted twice.
  let sum = 0;
  for (let m = 1; m <= 12; m += 1) {
    sum += logic.monthTotals(logic.entriesInMonth(big, '2026-' + String(m).padStart(2, '0'))).outCents;
  }
  assert.strictEqual(sum, logic.monthTotals(big).outCents);
  // Newest first holds at this size too: every date is on or before the one above it.
  const sorted = logic.sortNewestFirst(big);
  for (let i = 1; i < sorted.length; i += 1) assert.ok(sorted[i - 1].date >= sorted[i].date);
});

test('bug hunt 3: the first visit (nothing saved) gives zeros, never NaN', () => {
  const safe = logic.safeToSpend([], [], {}, '2026-12-01');
  assert.strictEqual(safe.perDayCents, 0);
  const split = logic.fiftyThirtyTwenty([], [], '2026-12');
  assert.deepStrictEqual(split.rows.map((row) => row.percent), [0, 0, 0]);
  assert.ok(!JSON.stringify(logic.monthlyTrend([], '2026-12')).includes('null'));
  assert.strictEqual(logic.goalPercent(0, 30000), 0); // a goal's target is never 0 (cleanGoal refuses it)
});

// ---------- Bug hunt 4: fuzzing (Dec 2026) ----------
// "Fuzzing" = throwing thousands of random, broken or weird inputs at a
// function to see if it crashes. The random numbers come from a tiny "seeded"
// generator (mulberry32): the same seed always gives the same numbers, so a
// failure can be repeated exactly, and the test never passes by luck.
function mulberry32(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// Random text built from pieces that often break parsers: separators, quotes,
// signs, emoji halves, accents, right-to-left marks, null characters...
const FUZZ_PIECES = ['', '0', '1', '12', '2026', '-', '+', '.', ',', ';', '\t', '\n', '\r\n', '"', '(', ')', '$',
  ' ', '\u00a0', 'CAD', 'e', 'é', '\u0301', '\u202e', '\u0000', '\uD83D', '\uDE00', '😀', '/', 'T', '1e400', '٣'];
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

test('bug hunt 4: a goal name cut at 40 characters has no space or half an emoji at the end', () => {
  // The smallest input the fuzzer found: 39 letters, a space, one more letter.
  // slice(0, 40) kept the space, and the next import trimmed it away, so the
  // same goal read back as a different name each time.
  const goal = logic.cleanGoal({ id: 'g1', name: 'x'.repeat(39) + ' y', targetCents: 100, targetDate: null, deposits: [], createdAt: 1 });
  assert.strictEqual(goal.name, 'x'.repeat(39));
  assert.deepStrictEqual(logic.cleanGoal(goal), goal); // cleaning twice changes nothing
  const emoji = logic.cleanGoal({ id: 'g2', name: 'x'.repeat(39) + '😀', targetCents: 100, targetDate: null, deposits: [], createdAt: 1 });
  assert.strictEqual(emoji.name, 'x'.repeat(39)); // not 'x' * 39 + half an emoji
});

test('bug hunt 4: a bill name cut at 40 characters has no space or half an emoji at the end', () => {
  const bill = { id: 'b1', name: 'x'.repeat(39) + ' y', amountCents: 999, period: 'month', firstDue: '2026-12-05', createdAt: 1 };
  assert.strictEqual(logic.cleanBill(bill).name, 'x'.repeat(39));
  assert.strictEqual(logic.cleanBill({ ...bill, name: 'x'.repeat(39) + '😀' }).name, 'x'.repeat(39));
});

test('bug hunt 4: goals and bills come back from a backup exactly the same, even with long names', () => {
  const text = JSON.stringify({
    app: 'pocket-budget', version: 2, entries: [],
    goals: [{ id: 'g1', name: 'Trip '.repeat(10), targetCents: 100, targetDate: null, deposits: [], createdAt: 1 }],
    bills: [{ id: 'b1', name: 'Phone '.repeat(10), amountCents: 999, period: 'month', firstDue: '2026-12-05', createdAt: 1 }],
  });
  const first = logic.parseBackup(text);
  const again = logic.parseBackup(JSON.stringify(logic.buildBackup([], null, 'x', { goals: first.goals, bills: first.bills })));
  assert.deepStrictEqual(again.goals, first.goals);
  assert.deepStrictEqual(again.bills, first.bills);
});

test('bug hunt 4: parseCsv reads back what a spreadsheet would write, for random cells', () => {
  const random = mulberry32(42);
  for (let i = 0; i < 300; i += 1) {
    const separator = [',', ';', '\t'][i % 3];
    // Cells with the separator, quotes or spaces at the ends are put in quotes,
    // with " doubled, the way Excel and banks write them.
    const quote = (cell) => (/[",;\t]/.test(cell) || cell !== cell.trim() ? '"' + cell.replace(/"/g, '""') + '"' : cell);
    const rows = [0, 1, 2].map(() => [0, 1, 2].map(() => fuzzText(random, 6).replace(/[\r\n]/g, '').trim()));
    const text = rows.map((row) => row.map(quote).join(separator)).join('\r\n');
    const expected = rows.filter((row) => row.some((cell) => cell !== '')); // empty lines are dropped
    assert.deepStrictEqual(logic.parseCsv(text), expected, JSON.stringify(text));
  }
});

test('bug hunt 4 (fuzz): bank lines and backups never crash, and what comes out is valid', () => {
  const random = mulberry32(2026);
  for (let i = 0; i < 2000; i += 1) {
    const text = fuzzText(random, 12);
    const amount = logic.parseBankAmount(text);
    assert.ok(amount === null || (Number.isInteger(amount) && Math.abs(amount) <= 100000000), JSON.stringify(text));
    const date = logic.parseBankDate(text, ['ymd', 'dmy', 'mdy'][i % 3]);
    assert.ok(date === null || logic.isRealDate(date), JSON.stringify(text));
    const rows = logic.parseCsv(text);
    const mapping = logic.guessBankColumns(rows);
    const { items } = logic.bankRowsToItems(rows, { ...mapping, dateOrder: logic.guessDateOrder(rows.map((r) => r[mapping.date] || '')), outIsNegative: true });
    for (const item of items) {
      assert.ok(item.amountCents > 0 && logic.isRealDate(item.date) && item.note.length <= 80);
    }
    assert.strictEqual(typeof logic.parseBackup(text).ok, 'boolean');
  }
});

test('bug hunt 4: 10,000-character bank cells are read fast (no regex that gets stuck)', () => {
  // Some regexes take exponential time on inputs like "1,1,1,1,...x". 50 ms is
  // a generous limit: each of these takes about 1 ms.
  const inputs = ['1,'.repeat(5000) + 'x', '('.repeat(5000) + ')'.repeat(5000), '1.'.repeat(5000), '"'.repeat(10000), '1/'.repeat(5000)];
  for (const input of inputs) {
    const start = Date.now();
    logic.parseBankAmount(input);
    logic.parseBankDate(input, 'dmy');
    logic.parseCsv(input);
    logic.parseAmountToCents(input);
    assert.ok(Date.now() - start < 50, input.slice(0, 10) + ' took ' + (Date.now() - start) + ' ms');
  }
});

// ---------- Accessibility pass 2: keyboard and focus helpers ----------

test('neighbourAfterRemoval: next item, else the one before, else null', () => {
  assert.strictEqual(logic.neighbourAfterRemoval(['a', 'b', 'c'], 'a'), 'b');
  assert.strictEqual(logic.neighbourAfterRemoval(['a', 'b', 'c'], 'b'), 'c');
  assert.strictEqual(logic.neighbourAfterRemoval(['a', 'b', 'c'], 'c'), 'b');
  assert.strictEqual(logic.neighbourAfterRemoval(['a'], 'a'), null);
  assert.strictEqual(logic.neighbourAfterRemoval(['a', 'b'], 'zzz'), null);
  assert.strictEqual(logic.neighbourAfterRemoval([], 'a'), null);
});

test('freshMessage: the same sentence twice still changes the text, so it is read again', () => {
  assert.strictEqual(logic.freshMessage('', 'Saved $5.00.'), 'Saved $5.00.');
  assert.strictEqual(logic.freshMessage('Saved $5.00.', 'Saved $5.00.'), 'Saved $5.00.\u00a0');
  assert.strictEqual(logic.freshMessage('Saved $5.00.', 'Deleted.'), 'Deleted.');
  assert.strictEqual(logic.freshMessage('Saved.', ''), '');
});

test('tabIndexForKey: arrows wrap, Home and End jump, other keys do nothing', () => {
  assert.strictEqual(logic.tabIndexForKey(0, 2, 'ArrowRight'), 1);
  assert.strictEqual(logic.tabIndexForKey(1, 2, 'ArrowRight'), 0);
  assert.strictEqual(logic.tabIndexForKey(0, 2, 'ArrowLeft'), 1);
  assert.strictEqual(logic.tabIndexForKey(1, 3, 'Home'), 0);
  assert.strictEqual(logic.tabIndexForKey(0, 3, 'End'), 2);
  assert.strictEqual(logic.tabIndexForKey(0, 3, 'Enter'), null);
  assert.strictEqual(logic.tabIndexForKey(0, 0, 'ArrowRight'), null);
});

test('validators name the field to fix, so the page can focus it', () => {
  const today = '2026-11-05';
  assert.strictEqual(logic.validateGoalInput('', '300', '', today).field, 'name');
  assert.strictEqual(logic.validateGoalInput('Bike', 'abc', '', today).field, 'amount');
  assert.strictEqual(logic.validateGoalInput('Bike', '300', '2026-11-01', today).field, 'date');
  assert.strictEqual(logic.validateBillInput('', '5', 'month', '2026-12-15').field, 'name');
  assert.strictEqual(logic.validateBillInput('Gym', 'abc', 'month', '2026-12-15').field, 'amount');
  assert.strictEqual(logic.validateBillInput('Gym', '5', 'week', '2026-12-15').field, 'period');
  assert.strictEqual(logic.validateBillInput('Gym', '5', 'month', '2026-02-30').field, 'date');
});

(async () => {
  for (const [name, fn] of priceTests) {
    try {
      await fn();
      passed += 1;
    } catch (error) {
      failed += 1;
      console.log('FAIL: ' + name);
      console.log('   ' + error.message);
    }
  }
  if (failed > 0) {
    console.log('\n' + failed + ' test(s) failed, ' + passed + ' passed.');
    process.exitCode = 1; // tells GitHub Actions (and you) that something is wrong
  } else {
    console.log('All tests passed (' + passed + ' tests)');
  }
})();
