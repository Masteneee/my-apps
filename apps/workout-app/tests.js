// tests.js: checks the pure functions in logic.js. Run it with: node tests.js
// Node's built-in "assert" throws an error when something isn't what we expected.
const assert = require('assert');
const logic = require('./logic.js');
const { EXERCISES } = require('./data/exercises.js');
const { STARTER_SPLITS } = require('./data/splits.js');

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

// ---------- Phase 2 helpers ----------
// A finished workout for tests: sets is a list of [weightKg, reps, done].
function makeWorkout(id, date, exerciseId, sets, finishedAt) {
  return {
    id,
    routineId: 'r1',
    routineName: 'Push day',
    date,
    startedAt: date + 'T10:00:00.000Z',
    finishedAt: finishedAt || date + 'T11:00:00.000Z',
    exercises: [{
      exerciseId,
      name: exerciseId,
      restSec: 90,
      sets: sets.map(([weightKg, reps, done]) => ({ targetReps: 8, weightKg, reps, done })),
    }],
  };
}

// ---------- Units ----------
test('kg and lb convert both ways and round nicely', () => {
  assert.strictEqual(logic.formatWeight(60, 'kg'), '60 kg');
  assert.strictEqual(logic.formatWeight(60, 'lb'), '132.3 lb');
  assert.strictEqual(logic.unitToKg(135, 'lb'), 61.235);
  assert.strictEqual(logic.formatWeight(logic.unitToKg(135, 'lb'), 'lb'), '135 lb');
  assert.strictEqual(logic.formatWeight(0, 'kg'), 'Bodyweight');
});

test('parseWeight accepts commas, blanks (bodyweight) and refuses junk', () => {
  assert.strictEqual(logic.parseWeight('62,5'), 62.5);
  assert.strictEqual(logic.parseWeight(' 60 '), 60);
  assert.strictEqual(logic.parseWeight(''), 0);
  assert.strictEqual(logic.parseWeight('abc'), null);
  assert.strictEqual(logic.parseWeight('-5'), null);
  assert.strictEqual(logic.parseWeight('5000'), null);
});

test('formatSet shows weight × reps, or just reps for bodyweight', () => {
  assert.strictEqual(logic.formatSet({ weightKg: 60, reps: 8 }, 'kg'), '60 kg × 8');
  assert.strictEqual(logic.formatSet({ weightKg: 0, reps: 1 }, 'kg'), '1 rep');
});

// ---------- Dates ----------
test('friendlyDate says Today, Yesterday, or a short date', () => {
  assert.strictEqual(logic.friendlyDate('2026-12-01', '2026-12-01'), 'Today');
  assert.strictEqual(logic.friendlyDate('2026-11-30', '2026-12-01'), 'Yesterday');
  assert.strictEqual(logic.friendlyDate('2026-11-03', '2026-12-01'), 'Nov 3');
  assert.strictEqual(logic.friendlyDate('2025-12-31', '2026-01-01'), 'Yesterday');
  assert.strictEqual(logic.friendlyDate('2025-06-10', '2026-01-01'), 'Jun 10, 2025');
});

test('localDateString uses the local calendar date', () => {
  assert.strictEqual(logic.localDateString(new Date(2026, 0, 5, 23, 30)), '2026-01-05');
});

// ---------- 2.1 Start a workout ----------
test('startWorkout copies the routine with one empty set per planned set', () => {
  const workout = logic.startWorkout(sampleRoutine(), [], 'w1', '2026-12-01', 'now');
  assert.strictEqual(workout.routineName, 'Push day');
  assert.strictEqual(workout.exercises.length, 2);
  assert.deepStrictEqual(workout.exercises[0].sets[0], { targetReps: 8, weightKg: 0, reps: 8, done: false });
  assert.strictEqual(workout.exercises[1].sets.length, 2);
});

test('a workout needs at least one ticked set, and the summary adds up', () => {
  const empty = makeWorkout('w1', '2026-12-01', 'bench-press', [[60, 8, false]]);
  assert.strictEqual(logic.workoutProblem(empty), 'Tick at least one set before finishing.');
  const done = makeWorkout('w2', '2026-12-01', 'bench-press', [[60, 8, true], [60, 6, true], [60, 5, false]]);
  assert.strictEqual(logic.workoutProblem(done), '');
  assert.deepStrictEqual(logic.workoutSummary(done), { setsDone: 2, volumeKg: 840 });
});

test('isValidWorkout accepts a good workout and refuses junk', () => {
  assert.ok(logic.isValidWorkout(makeWorkout('w1', '2026-12-01', 'bench-press', [[60, 8, true]])));
  assert.ok(!logic.isValidWorkout({ id: 'w', routineName: 'x', date: 'yesterday', exercises: [] }));
});

// ---------- 2.2 Last time ----------
test('lastTimeFor finds the newest workout with a ticked set of that exercise', () => {
  const workouts = [
    makeWorkout('old', '2026-11-20', 'bench-press', [[55, 8, true]]),
    makeWorkout('new', '2026-11-27', 'bench-press', [[60, 8, true], [60, 7, true]]),
    makeWorkout('skipped', '2026-11-29', 'bench-press', [[65, 8, false]]),
    makeWorkout('other', '2026-11-30', 'deadlift', [[100, 5, true]]),
  ];
  const last = logic.lastTimeFor(workouts, 'bench-press');
  assert.strictEqual(last.date, '2026-11-27');
  assert.strictEqual(last.sets.length, 2);
  assert.strictEqual(logic.lastTimeFor(workouts, 'squat'), null);
});

test('two workouts on the same day: the later finish counts as last', () => {
  const workouts = [
    makeWorkout('pm', '2026-11-27', 'bench-press', [[62.5, 8, true]], '2026-11-27T20:00:00.000Z'),
    makeWorkout('am', '2026-11-27', 'bench-press', [[60, 8, true]], '2026-11-27T08:00:00.000Z'),
  ];
  assert.strictEqual(logic.lastTimeFor(workouts, 'bench-press').sets[0].weightKg, 62.5);
});

test('lastSetText reads well for first times and missing sets', () => {
  const last = { date: '2026-11-27', sets: [{ weightKg: 60, reps: 8 }] };
  assert.strictEqual(logic.lastSetText(null, 0, 'kg'), 'First time');
  assert.strictEqual(logic.lastSetText(last, 0, 'kg'), 'Last: 60 kg × 8');
  assert.strictEqual(logic.lastSetText(last, 1, 'kg'), 'Last: no set 2');
});

test('a new workout pre-fills last time\'s weights (extra sets reuse the last one)', () => {
  const routine = sampleRoutine();
  const past = [makeWorkout('w0', '2026-11-27', 'bench-press', [[60, 8, true], [62.5, 6, true]])];
  const workout = logic.startWorkout(routine, past, 'w1', '2026-12-01', 'now');
  assert.deepStrictEqual(workout.exercises[0].sets.map((s) => s.weightKg), [60, 62.5, 62.5]);
  assert.deepStrictEqual(workout.exercises[1].sets.map((s) => s.weightKg), [0, 0]);
});

// ---------- 2.3 Rest timer ----------
test('secondsLeft rounds up and never goes below zero', () => {
  assert.strictEqual(logic.secondsLeft(10000, 0), 10);
  assert.strictEqual(logic.secondsLeft(10000, 9001), 1);
  assert.strictEqual(logic.secondsLeft(10000, 12000), 0);
});

// ---------- 2.4 History and progress ----------
test('bestWeightHistory keeps the heaviest ticked set per day, oldest first', () => {
  const workouts = [
    makeWorkout('b', '2026-11-27', 'bench-press', [[60, 8, true], [70, 3, false]]),
    makeWorkout('a', '2026-11-20', 'bench-press', [[55, 8, true], [57.5, 5, true]]),
    makeWorkout('c', '2026-11-27', 'bench-press', [[62.5, 5, true]]),
    makeWorkout('d', '2026-11-29', 'bench-press', [[0, 10, true]]),
  ];
  assert.deepStrictEqual(logic.bestWeightHistory(workouts, 'bench-press'), [
    { date: '2026-11-20', weightKg: 57.5 },
    { date: '2026-11-27', weightKg: 62.5 },
  ]);
});

test('loggedExercises lists each exercise once, A to Z, only if a set was ticked', () => {
  const workouts = [
    makeWorkout('a', '2026-11-20', 'squat', [[80, 5, true]]),
    makeWorkout('b', '2026-11-21', 'bench-press', [[60, 5, true]]),
    makeWorkout('c', '2026-11-22', 'squat', [[85, 5, true]]),
    makeWorkout('d', '2026-11-23', 'curl', [[10, 5, false]]),
  ];
  assert.deepStrictEqual(logic.loggedExercises(workouts).map((e) => e.exerciseId), ['bench-press', 'squat']);
});

// ---------- 2.5 Export and import ----------
test('a backup survives the round trip', () => {
  const data = { routines: [sampleRoutine()], workouts: [makeWorkout('w1', '2026-12-01', 'bench-press', [[60, 8, true]])], settings: { unit: 'lb' } };
  const result = logic.readBackup(JSON.stringify(logic.makeBackup(data, 'now')));
  assert.ok(result.ok);
  assert.deepStrictEqual(result.routines, data.routines);
  assert.deepStrictEqual(result.workouts, data.workouts);
  assert.deepStrictEqual(result.settings, { unit: 'lb' });
  assert.strictEqual(result.skipped, 0);
});

test('readBackup refuses broken JSON, other apps and newer versions', () => {
  assert.ok(!logic.readBackup('{oops').ok);
  assert.ok(!logic.readBackup('{"app":"pocket-budget","version":1}').ok);
  assert.ok(!logic.readBackup('{"app":"rep-book","version":2}').ok);
  assert.ok(!logic.readBackup('null').ok);
});

test('readBackup leaves out broken items and counts them', () => {
  const text = JSON.stringify({ app: 'rep-book', version: 1, routines: [sampleRoutine(), { id: 5 }], workouts: ['x'] });
  const result = logic.readBackup(text);
  assert.strictEqual(result.routines.length, 1);
  assert.strictEqual(result.skipped, 2);
  assert.deepStrictEqual(result.settings, { unit: 'kg' });
});

test('mergeById adds only new ids, so importing twice changes nothing', () => {
  const here = [{ id: 'a', v: 'here' }];
  const first = logic.mergeById(here, [{ id: 'a', v: 'file' }, { id: 'b' }]);
  assert.deepStrictEqual(first.list, [{ id: 'a', v: 'here' }, { id: 'b' }]);
  assert.strictEqual(first.added, 1);
  assert.strictEqual(logic.mergeById(first.list, [{ id: 'a' }, { id: 'b' }]).added, 0);
});

// ---------- 3.1 Starter splits ----------
test('there are 4 starter splits, and every exercise in them exists', () => {
  assert.strictEqual(STARTER_SPLITS.length, 4);
  STARTER_SPLITS.forEach((split) => {
    split.days.forEach((day) => {
      day.exercises.forEach(([exerciseId]) => {
        assert.ok(EXERCISES.some((e) => e.id === exerciseId), split.name + ' uses unknown exercise ' + exerciseId);
      });
    });
  });
});

test('the home split needs no equipment', () => {
  const home = STARTER_SPLITS.find((s) => s.id === 'starter-home');
  home.days.forEach((day) => day.exercises.forEach(([exerciseId]) => {
    assert.strictEqual(EXERCISES.find((e) => e.id === exerciseId).equipment, 'Bodyweight', exerciseId);
  }));
});

test('copying a split makes one valid routine per day, forked from the split', () => {
  const split = STARTER_SPLITS[0];
  const routines = logic.copySplit(split, EXERCISES, ['a', 'b'], 'now');
  assert.strictEqual(routines.length, split.days.length);
  assert.deepStrictEqual(routines.map((r) => r.id), ['a', 'b']);
  assert.ok(routines.every(logic.isValidRoutine));
  assert.ok(routines.every((r) => logic.routineProblem(r) === ''));
  assert.strictEqual(routines[0].forkedFrom.id, split.id);
  assert.strictEqual(routines[0].exercises[0].sets.length, split.days[0].exercises[0][1]);
});

test('a copied split does not change when the split data changes', () => {
  const split = logic.deepCopy(STARTER_SPLITS[3]);
  const [routine] = logic.copySplit(split, EXERCISES, ['x'], 'now');
  split.days[0].exercises[0][2] = 99;
  assert.notStrictEqual(routine.exercises[0].sets[0].reps, 99);
});

// ---------- 3.2 Why this split ----------
test('each "why this split" card is 100 words or fewer', () => {
  STARTER_SPLITS.forEach((split) => {
    const c = split.card;
    const text = [split.daysPerWeek, split.sessionLength, c.who, c.week, c.progress].join(' ');
    assert.ok(logic.wordCount(text) <= 100, split.name + ' card has ' + logic.wordCount(text) + ' words');
  });
});

// ---------- 3.3 Progression hints ----------
// sets: [weightKg, reps, done]; makeWorkout uses targetReps 8.
test('hint after two sessions in a row with every target hit', () => {
  const workouts = [
    makeWorkout('a', '2026-11-24', 'bench-press', [[60, 8, true], [60, 8, true]]),
    makeWorkout('b', '2026-11-27', 'bench-press', [[60, 9, true], [60, 8, true]]),
  ];
  assert.deepStrictEqual(logic.progressionHint(workouts, 'bench-press', 'kg'), { kind: 'weight', fromKg: 60, toKg: 62.5 });
  assert.strictEqual(
    logic.progressionText(logic.progressionHint(workouts, 'bench-press', 'kg'), 'kg'),
    'You hit every rep at 60 kg two sessions in a row. If it felt good, you could try 62.5 kg today.'
  );
});

test('no hint after only one good session', () => {
  const workouts = [makeWorkout('a', '2026-11-27', 'bench-press', [[60, 8, true]])];
  assert.strictEqual(logic.progressionHint(workouts, 'bench-press', 'kg'), null);
  assert.strictEqual(logic.progressionText(null, 'kg'), '');
});

test('no hint if a rep was missed or a set was skipped in either session', () => {
  const missedRep = [
    makeWorkout('a', '2026-11-24', 'bench-press', [[60, 8, true], [60, 7, true]]),
    makeWorkout('b', '2026-11-27', 'bench-press', [[60, 8, true], [60, 8, true]]),
  ];
  assert.strictEqual(logic.progressionHint(missedRep, 'bench-press', 'kg'), null);
  const skippedSet = [
    makeWorkout('a', '2026-11-24', 'bench-press', [[60, 8, true], [60, 8, true]]),
    makeWorkout('b', '2026-11-27', 'bench-press', [[60, 8, true], [60, 8, false]]),
  ];
  assert.strictEqual(logic.progressionHint(skippedSet, 'bench-press', 'kg'), null);
});

test('only the last two sessions count (an old bad day does not block the hint)', () => {
  const workouts = [
    makeWorkout('old', '2026-11-20', 'bench-press', [[60, 5, true]]),
    makeWorkout('a', '2026-11-24', 'bench-press', [[60, 8, true]]),
    makeWorkout('b', '2026-11-27', 'bench-press', [[60, 8, true]]),
  ];
  assert.ok(logic.progressionHint(workouts, 'bench-press', 'kg'));
});

test('pound users get a 5 lb step, bodyweight users get a reps hint', () => {
  const lb = logic.unitToKg(135, 'lb');
  const weighted = [
    makeWorkout('a', '2026-11-24', 'bench-press', [[lb, 8, true]]),
    makeWorkout('b', '2026-11-27', 'bench-press', [[lb, 8, true]]),
  ];
  const hint = logic.progressionHint(weighted, 'bench-press', 'lb');
  assert.strictEqual(logic.formatWeight(hint.toKg, 'lb'), '140 lb');
  const bodyweight = [
    makeWorkout('a', '2026-11-24', 'push-up', [[0, 8, true]]),
    makeWorkout('b', '2026-11-27', 'push-up', [[0, 10, true]]),
  ];
  assert.deepStrictEqual(logic.progressionHint(bodyweight, 'push-up', 'kg'), { kind: 'reps' });
});

console.log(passed + ' passed, ' + failed + ' failed');
if (failed > 0) process.exit(1); // a non-zero exit code makes GitHub show a red X
