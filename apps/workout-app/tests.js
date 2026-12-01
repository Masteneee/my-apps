// tests.js: checks the pure functions in logic.js. Run it with: node tests.js
// Node's built-in "assert" throws an error when something isn't what we expected.
const assert = require('assert');
const logic = require('./logic.js');
const { EXERCISES } = require('./data/exercises.js');

let passed = 0;
let failed = 0;

// A tiny test runner: a name plus a function. If the function throws, the
// test failed. We keep going so we see every failure at once.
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

// A small routine for tests.
function sampleRoutine() {
  return {
    id: 'r1',
    name: 'Push day',
    createdAt: '2026-12-01T10:00:00.000Z',
    forkedFrom: null,
    exercises: [
      logic.makeRoutineExercise(EXERCISES.find((e) => e.id === 'bench-press'), 3, 8, 120),
      logic.makeRoutineExercise(EXERCISES.find((e) => e.id === 'lateral-raise'), 2, 12, 60),
    ],
  };
}

// ---------- 0.1 ----------
test('the app has a name', () => {
  assert.strictEqual(logic.appName(), 'Rep Book');
});

// ---------- 1.1 Exercise list ----------
test('exercise list has about 30 exercises with unique ids', () => {
  assert.ok(EXERCISES.length >= 28 && EXERCISES.length <= 35);
  const ids = new Set(EXERCISES.map((e) => e.id));
  assert.strictEqual(ids.size, EXERCISES.length);
});

test('search ignores case and accents', () => {
  const list = [{ id: 'a', name: 'Développé couché', muscle: 'Chest', equipment: 'Barbell' }];
  assert.strictEqual(logic.searchExercises(list, 'DEVELOPPE').length, 1);
});

test('search matches every word, in any order, also in muscle and equipment', () => {
  const names = logic.searchExercises(EXERCISES, 'row dumbbell').map((e) => e.id);
  assert.deepStrictEqual(names, ['db-row']);
});

test('empty search returns everything', () => {
  assert.strictEqual(logic.searchExercises(EXERCISES, '   ').length, EXERCISES.length);
});

// ---------- 1.2 Create a routine ----------
test('makeRoutineExercise builds one set object per set', () => {
  const ex = logic.makeRoutineExercise(EXERCISES[0], 3, 10, 90);
  assert.deepStrictEqual(ex.sets, [{ reps: 10 }, { reps: 10 }, { reps: 10 }]);
  assert.strictEqual(ex.restSec, 90);
});

test('withSetsAndReps returns a new exercise and leaves the old one alone', () => {
  const before = logic.makeRoutineExercise(EXERCISES[0], 3, 10, 90);
  const after = logic.withSetsAndReps(before, 5, 5);
  assert.strictEqual(after.sets.length, 5);
  assert.strictEqual(before.sets.length, 3);
});

test('parseWholeNumber accepts whole numbers in range only', () => {
  assert.strictEqual(logic.parseWholeNumber(' 08 ', 1, 10), 8);
  assert.strictEqual(logic.parseWholeNumber('8.5', 1, 10), null);
  assert.strictEqual(logic.parseWholeNumber('0', 1, 10), null);
  assert.strictEqual(logic.parseWholeNumber('abc', 1, 10), null);
});

test('routineProblem asks for a name, then for an exercise', () => {
  assert.strictEqual(logic.routineProblem({ name: ' ', exercises: [] }), 'Give the routine a name.');
  assert.strictEqual(logic.routineProblem({ name: 'Legs', exercises: [] }), 'Add at least one exercise.');
  assert.strictEqual(logic.routineProblem(sampleRoutine()), '');
});

test('isValidRoutine accepts a good routine and refuses junk', () => {
  assert.ok(logic.isValidRoutine(sampleRoutine()));
  assert.ok(!logic.isValidRoutine({ id: 'x', name: 'x', exercises: [{ name: 'a' }] }));
  assert.ok(!logic.isValidRoutine(null));
});

// ---------- 1.3 Edit, reorder, delete ----------
test('moveItem swaps with the neighbour and stops at the ends', () => {
  assert.deepStrictEqual(logic.moveItem(['a', 'b', 'c'], 1, -1), ['b', 'a', 'c']);
  assert.deepStrictEqual(logic.moveItem(['a', 'b', 'c'], 2, 1), ['a', 'b', 'c']);
  assert.deepStrictEqual(logic.moveItem(['a', 'b', 'c'], 0, -1), ['a', 'b', 'c']);
});

test('removeAt and upsertById return new lists', () => {
  const list = [{ id: 'a' }, { id: 'b' }];
  assert.deepStrictEqual(logic.removeAt(list, 0), [{ id: 'b' }]);
  assert.strictEqual(list.length, 2);
  assert.deepStrictEqual(logic.upsertById(list, { id: 'b', x: 1 }), [{ id: 'a' }, { id: 'b', x: 1 }]);
  assert.strictEqual(logic.upsertById(list, { id: 'c' }).length, 3);
});

// ---------- 1.4 Fork ----------
test('a fork gets a new id, a "(copy)" name and remembers the original', () => {
  const original = sampleRoutine();
  const copy = logic.forkRoutine(original, 'r2', '2026-12-02T00:00:00.000Z');
  assert.strictEqual(copy.id, 'r2');
  assert.strictEqual(copy.name, 'Push day (copy)');
  assert.deepStrictEqual(copy.forkedFrom, { id: 'r1', name: 'Push day' });
});

test('changing the original after forking does not change the copy', () => {
  const original = sampleRoutine();
  const copy = logic.forkRoutine(original, 'r2', '2026-12-02T00:00:00.000Z');
  original.name = 'Renamed';
  original.exercises[0].sets[0].reps = 99;
  original.exercises.push(original.exercises[1]);
  assert.strictEqual(copy.exercises.length, 2);
  assert.strictEqual(copy.exercises[0].sets[0].reps, 8);
  assert.strictEqual(copy.forkedFrom.name, 'Push day');
});

test('copy names stay under the length limit', () => {
  const long = 'x'.repeat(40);
  assert.ok(logic.copyName(long).length <= logic.LIMITS.nameLength);
});

test('routineSummary and formatSeconds read nicely', () => {
  assert.strictEqual(logic.routineSummary(sampleRoutine()), '2 exercises · 5 sets');
  assert.strictEqual(logic.formatSeconds(90), '1:30');
  assert.strictEqual(logic.formatSeconds(5), '0:05');
});

console.log(passed + ' passed, ' + failed + ' failed');
if (failed > 0) process.exit(1); // a non-zero exit code makes GitHub show a red X
