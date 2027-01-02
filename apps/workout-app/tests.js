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

// ---------- App name ----------
test('the app has a name', () => {
  assert.strictEqual(logic.appName(), 'Rep Book');
});

// ---------- Exercise list ----------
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

// ---------- Create a routine ----------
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

test('doubledExercise names the exercise that is there twice', () => {
  const list = [{ exerciseId: 'a', name: 'A' }, { exerciseId: 'b', name: 'B' }, { exerciseId: 'b', name: 'B' }];
  assert.strictEqual(logic.doubledExercise(list), 'B');
  assert.strictEqual(logic.doubledExercise(list.slice(0, 2)), '');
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

// ---------- Edit, reorder, delete ----------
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

// ---------- Fork ----------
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

// ---------- Workout helpers ----------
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

test('an exercise named "(seconds)" is shown in seconds, everywhere a set is written', () => {
  const plank = 'Plank (seconds)';
  assert.strictEqual(logic.isTimed(plank), true);
  assert.strictEqual(logic.isTimed('Bench press'), false);
  assert.strictEqual(logic.isTimed(undefined), false);
  // One set: bodyweight, then with a plate on your back.
  assert.strictEqual(logic.formatSet({ weightKg: 0, reps: 30 }, 'kg', plank), '30 s');
  assert.strictEqual(logic.formatSet({ weightKg: 10, reps: 30 }, 'kg', plank), '10 kg × 30 s');
  assert.strictEqual(logic.formatSet({ weightKg: 0, reps: 30 }, 'kg', 'Push-up'), '30 reps');
  // "Last time" next to a set.
  const last = { date: '2026-12-01', sets: [{ weightKg: 0, reps: 45 }] };
  assert.strictEqual(logic.lastSetText(last, 0, 'kg', plank), 'Last: 45 s');
  // A record line.
  const record = { name: plank, kind: 'strength', set: { weightKg: 10, reps: 40 }, previous: { weightKg: 10, reps: 30 } };
  assert.strictEqual(logic.recordText(record, 'kg'), 'Plank (seconds): 10 kg × 40 s, your strongest set yet (was 10 kg × 30 s)');
  // The share card.
  const sets = [{ weightKg: 0, reps: 30, done: true }, { weightKg: 0, reps: 40, done: true }];
  const workout = { routineName: 'Core', date: '2026-12-11', exercises: [{ exerciseId: 'plank', name: plank, sets }] };
  assert.strictEqual(logic.shareCardData(workout, [], 'kg').lines[0].best, '40 s  (2 sets)');
});

test('the hint for a "(seconds)" exercise talks about seconds, not reps', () => {
  const plank = 'Plank (seconds)';
  assert.strictEqual(logic.progressionText({ kind: 'reps' }, 'kg', plank),
    'You held every set for its full time two sessions in a row. If it felt easy, try a few more seconds per set.');
  assert.strictEqual(logic.progressionText({ kind: 'weight', fromKg: 10, toKg: 12.5 }, 'kg', plank),
    'You held every set for its full time at 10 kg two sessions in a row. If it felt good, you could try 12.5 kg today.');
  // Any other exercise keeps the old sentence.
  assert.strictEqual(logic.progressionText({ kind: 'reps' }, 'kg', 'Push-up'),
    'You hit every rep two sessions in a row. If it felt easy, try one or two more reps per set.');
});

test('"kg moved" leaves out held exercises: seconds are not reps', () => {
  const done = (weightKg, reps) => ({ weightKg, reps, done: true });
  const workout = { exercises: [
    { name: 'Bench press', sets: [done(60, 10)] },
    { name: 'Plank (seconds)', sets: [done(10, 30), done(10, 30)] },
  ] };
  // 3 sets ticked, but only the bench press moved weight: 60 × 10.
  assert.deepStrictEqual(logic.workoutSummary(workout), { setsDone: 3, volumeKg: 600 });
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

// ---------- Start a workout ----------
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

// ---------- Last time ----------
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

// ---------- Rest timer ----------
test('adjustRestEnd adds or removes seconds, never ending in the past', () => {
  assert.strictEqual(logic.adjustRestEnd(60000, 0, 15), 75000);   // +15 s
  assert.strictEqual(logic.adjustRestEnd(60000, 0, -15), 45000);  // -15 s
  // Only 10 s left: -15 s ends the rest now, not 5 s ago.
  assert.strictEqual(logic.adjustRestEnd(10000, 0, -15), 0);
  assert.strictEqual(logic.secondsLeft(logic.adjustRestEnd(10000, 0, -15), 0), 0);
});

test('setsDonePercent rounds down and handles an empty workout', () => {
  assert.strictEqual(logic.setsDonePercent(0, 12), 0);
  assert.strictEqual(logic.setsDonePercent(4, 12), 33);  // 33.3 -> 33
  assert.strictEqual(logic.setsDonePercent(11, 12), 91); // never says 100 too early
  assert.strictEqual(logic.setsDonePercent(12, 12), 100);
  assert.strictEqual(logic.setsDonePercent(0, 0), 0);
});

test('secondsLeft rounds up and never goes below zero', () => {
  assert.strictEqual(logic.secondsLeft(10000, 0), 10);
  assert.strictEqual(logic.secondsLeft(10000, 9001), 1);
  assert.strictEqual(logic.secondsLeft(10000, 12000), 0);
});

// ---------- History and progress ----------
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

// ---------- Export and import ----------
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

// ---------- Share a routine by link ----------
const BASE = 'https://example.com/workout-app/index.html';

// The part after "#routine=", as an object, so tests can look inside.
function linkContents(link) {
  const code = link.split('#routine=')[1];
  return JSON.parse(Buffer.from(code, 'base64url').toString('utf8'));
}

test('a routine link round-trips: same name, exercises, sets and reps', () => {
  const link = logic.routineToLink(sampleRoutine(), BASE + '#old-hash');
  assert.ok(link.startsWith(BASE + '#routine='));
  const result = logic.routineFromHash('#' + link.split('#')[1]);
  assert.strictEqual(result.routine.name, 'Push day');
  assert.deepStrictEqual(result.routine.exercises, sampleRoutine().exercises);
});

test('accents survive the link, and it only uses URL-safe characters', () => {
  const routine = { ...sampleRoutine(), name: 'Épaules et façade' };
  const link = logic.routineToLink(routine, BASE);
  assert.match(link.split('#routine=')[1], /^[A-Za-z0-9_-]+$/);
  assert.strictEqual(logic.routineFromHash('#' + link.split('#')[1]).routine.name, 'Épaules et façade');
});

test('no personal fields leak into the link', () => {
  const routine = { ...sampleRoutine(), forkedFrom: { id: 'secret-id', name: 'x' }, ownerEmail: 'me@example.com' };
  routine.exercises[0].sets[0].weightKg = 80; // a weight should never travel
  const inside = linkContents(logic.routineToLink(routine, BASE));
  assert.deepStrictEqual(Object.keys(inside), ['name', 'exercises']);
  assert.deepStrictEqual(inside.exercises[0].sets[0], { reps: 8 });
  const text = JSON.stringify(inside);
  ['r1', '2026-12-01', 'secret-id', 'me@example.com', 'weightKg'].forEach((word) => {
    assert.ok(!text.includes(word), word + ' leaked into the link');
  });
});

test('routineFromHash: no hash is a normal visit, junk and huge links are calm errors', () => {
  assert.strictEqual(logic.routineFromHash(''), null);
  assert.strictEqual(logic.routineFromHash('#log'), null);
  assert.ok(logic.routineFromHash('#routine=%%%not-base64').error);
  assert.ok(logic.routineFromHash('#routine=').error);
  assert.ok(logic.routineFromHash('#routine=' + logic.toBase64Url('{oops')).error);
  const huge = '#routine=' + 'A'.repeat(logic.LINK_MAX_LENGTH);
  assert.match(logic.routineFromHash(huge).error, /too long/);
});

test('a link that is valid JSON but not a routine shape is refused', () => {
  const tamper = (value) => logic.routineFromHash('#routine=' + logic.toBase64Url(JSON.stringify(value)));
  assert.ok(tamper(null).error);
  assert.ok(tamper({ name: 'No exercises', exercises: [] }).error);
  assert.ok(tamper({ name: 'Bad sets', exercises: [{ name: 'X', exerciseId: 'x', restSec: 60, sets: [{ reps: 'lots' }] }] }).error);
  assert.ok(tamper({ name: '', exercises: sampleRoutine().exercises }).error);
});

test('adding a shared routine gives a fresh id and a free name', () => {
  const shared = logic.routineFromHash('#' + logic.routineToLink(sampleRoutine(), BASE).split('#')[1]).routine;
  const mine = [sampleRoutine(), { ...sampleRoutine(), id: 'r2', name: 'Push day (2)' }];
  const added = logic.routineFromLink(shared, mine, 'r9', 'now');
  assert.strictEqual(added.id, 'r9');
  assert.strictEqual(added.name, 'Push day (3)');
  assert.ok(logic.isValidRoutine(added));
  assert.strictEqual(logic.freeName('Legs', mine), 'Legs');
});

// ---------- Starter splits ----------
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

// ---------- Why this split ----------
test('each "why this split" card is 100 words or fewer', () => {
  STARTER_SPLITS.forEach((split) => {
    const c = split.card;
    const text = [split.daysPerWeek, split.sessionLength, c.who, c.week, c.progress].join(' ');
    assert.ok(logic.wordCount(text) <= 100, split.name + ' card has ' + logic.wordCount(text) + ' words');
  });
});

// ---------- Progression hints ----------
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


// ---------- cloud.js ----------
// The cloud functions are "async" (they wait for the internet), so their
// tests are async too. They go in a list and run one after another at the end.
const cloud = require('./cloud.js');
const asyncTests = [];
function testAsync(name, fn) {
  asyncTests.push({ name, fn });
}

const GOOD_CONFIG = { url: 'https://abcdefgh.supabase.co', anonKey: 'anon-key-that-is-long-enough-123' };
const USER_ID = '11111111-2222-3333-4444-555555555555';

// A fake fetch: records every request and answers with whatever the test
// says. No internet needed.
function fakeFetch(answer) {
  const calls = [];
  const fn = async (url, options) => {
    calls.push({ url, options, body: options.body ? JSON.parse(options.body) : undefined });
    const reply = typeof answer === 'function' ? answer(url, options) : answer;
    if (reply === 'offline') throw new TypeError('Failed to fetch');
    return {
      ok: reply.status >= 200 && reply.status < 300,
      status: reply.status,
      text: async () => (reply.body === undefined ? '' : JSON.stringify(reply.body)),
    };
  };
  fn.calls = calls;
  return fn;
}

function authBody() {
  return { access_token: 'access-1', refresh_token: 'refresh-1', expires_in: 3600, user: { id: USER_ID, email: 'a@b.co' } };
}

test('isCloudConfig only accepts https supabase.co projects with a key', () => {
  assert.strictEqual(cloud.isCloudConfig(GOOD_CONFIG), true);
  assert.strictEqual(cloud.isCloudConfig({ url: '', anonKey: '' }), false);
  assert.strictEqual(cloud.isCloudConfig({ ...GOOD_CONFIG, url: 'http://abcdefgh.supabase.co' }), false);
  assert.strictEqual(cloud.isCloudConfig({ ...GOOD_CONFIG, url: 'https://evil.example.com' }), false);
  assert.strictEqual(cloud.isCloudConfig({ ...GOOD_CONFIG, url: 'https://abc.supabase.co.evil.com' }), false);
  assert.strictEqual(cloud.isCloudConfig(undefined), false);
});

test('credentialsProblem checks email and password before sending', () => {
  assert.strictEqual(cloud.credentialsProblem('a@b.co', 'longpassword', true), null);
  assert.match(cloud.credentialsProblem('not-an-email', 'x', false), /real email/);
  assert.match(cloud.credentialsProblem('a@b.co', 'short', true), /8 characters/);
  assert.strictEqual(cloud.credentialsProblem('a@b.co', 'short', false), null, 'old accounts may have 6-character passwords');
  assert.match(cloud.credentialsProblem('a@b.co', '', false), /Type your password/);
  assert.match(cloud.credentialsProblem('a@b.co', 'x'.repeat(73), false), /too long/);
});

test('friendlyCloudError never leaks the raw server message', () => {
  assert.strictEqual(cloud.friendlyCloudError(400, { error_code: 'invalid_credentials', msg: 'Invalid login credentials' }), 'Wrong email or password.');
  assert.strictEqual(cloud.friendlyCloudError(400, { error: 'invalid_grant' }), 'Wrong email or password.');
  assert.match(cloud.friendlyCloudError(429, null), /Too many tries/);
  assert.match(cloud.friendlyCloudError(422, { error_code: 'user_already_exists' }), /log in instead/);
  const unknown = cloud.friendlyCloudError(500, { msg: 'secret internal detail' });
  assert.ok(!unknown.includes('secret internal detail'));
});

test('sessionFromAuth keeps only what we need and computes when it runs out', () => {
  const session = cloud.sessionFromAuth(authBody(), 1000);
  assert.deepStrictEqual(session, {
    accessToken: 'access-1', refreshToken: 'refresh-1', expiresAt: 1000 + 3600 * 1000, user: { id: USER_ID, email: 'a@b.co' },
  });
  assert.strictEqual(cloud.isValidSession(session), true);
  assert.strictEqual(cloud.sessionFromAuth({ user: { id: USER_ID } }, 0), null);
  assert.strictEqual(cloud.isValidSession({ ...session, user: { id: 'not-a-uuid' } }), false);
  assert.strictEqual(cloud.isValidSession(null), false);
});

test('sessionNeedsRefresh is true in the last minute', () => {
  const session = { expiresAt: 100000 };
  assert.strictEqual(cloud.sessionNeedsRefresh(session, 0), false);
  assert.strictEqual(cloud.sessionNeedsRefresh(session, 100000 - 59000), true);
});

testAsync('signIn sends the right request and returns a session', async () => {
  const fetchFn = fakeFetch({ status: 200, body: authBody() });
  const result = await cloud.makeCloud(GOOD_CONFIG, fetchFn, () => 0).signIn(' a@b.co ', 'longpassword');
  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.session.user.id, USER_ID);
  const call = fetchFn.calls[0];
  assert.strictEqual(call.url, 'https://abcdefgh.supabase.co/auth/v1/token?grant_type=password');
  assert.strictEqual(call.options.method, 'POST');
  assert.strictEqual(call.options.headers.apikey, GOOD_CONFIG.anonKey);
  assert.deepStrictEqual(call.body, { email: 'a@b.co', password: 'longpassword' });
});

testAsync('signIn turns a wrong password into a calm message', async () => {
  const fetchFn = fakeFetch({ status: 400, body: { error_code: 'invalid_credentials' } });
  const result = await cloud.makeCloud(GOOD_CONFIG, fetchFn).signIn('a@b.co', 'nope');
  assert.deepStrictEqual(result, { ok: false, status: 400, message: 'Wrong email or password.' });
});

testAsync('no internet gives a message instead of a crash', async () => {
  const result = await cloud.makeCloud(GOOD_CONFIG, fakeFetch('offline')).signIn('a@b.co', 'x');
  assert.strictEqual(result.ok, false);
  assert.strictEqual(result.offline, true);
});

testAsync('signUp without a session means "check your email"', async () => {
  const fetchFn = fakeFetch({ status: 200, body: { id: USER_ID, email: 'a@b.co' } });
  const result = await cloud.makeCloud(GOOD_CONFIG, fetchFn).signUp('a@b.co', 'longpassword');
  assert.deepStrictEqual(result, { ok: true, session: null, needsConfirm: true });
  assert.ok(fetchFn.calls[0].url.endsWith('/auth/v1/signup'));
});

testAsync('refresh and signOut use the right tokens', async () => {
  const fetchFn = fakeFetch({ status: 200, body: authBody() });
  const api = cloud.makeCloud(GOOD_CONFIG, fetchFn);
  const refreshed = await api.refresh('refresh-0');
  assert.strictEqual(refreshed.ok, true);
  assert.deepStrictEqual(fetchFn.calls[0].body, { refresh_token: 'refresh-0' });
  await api.signOut('access-1');
  assert.strictEqual(fetchFn.calls[1].options.headers.Authorization, 'Bearer access-1');
});

testAsync('an empty config never sends anything', async () => {
  const fetchFn = fakeFetch({ status: 200, body: authBody() });
  const api = cloud.makeCloud({ url: '', anonKey: '' }, fetchFn);
  assert.strictEqual(api.ready, false);
  const result = await api.signIn('a@b.co', 'longpassword');
  assert.strictEqual(result.ok, false);
  assert.strictEqual(fetchFn.calls.length, 0);
});

// ---------- Sync ----------

test('isSyncableId accepts our ids and refuses odd ones', () => {
  assert.strictEqual(logic.isSyncableId('rmiq3k2abcde'), true);
  assert.strictEqual(logic.isSyncableId('a,b'), false, 'a comma would break the delete address');
  assert.strictEqual(logic.isSyncableId('x'.repeat(65)), false);
  assert.strictEqual(logic.isSyncableId(5), false);
});

test('diffById finds new, changed and deleted items', () => {
  const a = { id: 'a', name: 'A' };
  const b = { id: 'b', name: 'B' };
  const snapshot = logic.snapshotOf([a, b]);
  assert.deepStrictEqual(logic.diffById(snapshot, [a, b]), { upserts: [], deleteIds: [] });
  const changedB = { id: 'b', name: 'B2' };
  const c = { id: 'c', name: 'C' };
  assert.deepStrictEqual(logic.diffById(snapshot, [changedB, c]), { upserts: [changedB, c], deleteIds: ['a'] });
  assert.deepStrictEqual(logic.diffById({}, [{ id: 'bad id', name: 'x' }]), { upserts: [], deleteIds: [] });
});

test('itemsToUpload only offers what the account does not have', () => {
  const local = [{ id: 'a' }, { id: 'b' }, { id: 'odd id' }];
  assert.deepStrictEqual(logic.itemsToUpload(local, [{ id: 'a' }]), [{ id: 'b' }]);
});

// A pretend Supabase that keeps rows in memory and applies the same rule
// as our Row Level Security: a token only sees and changes its own rows.
function fakeSupabase() {
  const users = {
    'a@b.co': { id: USER_ID, password: 'longpassword' },
    'other@b.co': { id: '99999999-2222-3333-4444-555555555555', password: 'longpassword' },
  };
  const rows = { workout_routines: [], workout_logs: [] };
  const state = { offline: false, requests: [] };
  const reply = (status, body) => ({ ok: status < 300, status, text: async () => (body === undefined ? '' : JSON.stringify(body)) });
  async function fetchFn(url, options) {
    if (state.offline) throw new TypeError('Failed to fetch');
    const u = new URL(url);
    state.requests.push(options.method + ' ' + u.pathname);
    const body = options.body ? JSON.parse(options.body) : null;
    if (u.pathname === '/auth/v1/token') {
      const user = users[body.email];
      if (!user || user.password !== body.password) return reply(400, { error_code: 'invalid_credentials' });
      return reply(200, { access_token: 'tok-' + user.id, refresh_token: 'ref', expires_in: 3600, user: { id: user.id, email: body.email } });
    }
    if (u.pathname === '/auth/v1/logout') return reply(204);
    if (u.pathname === '/rest/v1/rpc/delete_my_account') {
      // Like the real function: deletes the caller's login, and the cascade
      // takes their rows with it. No valid token: refused.
      const token = options.headers.Authorization.slice('Bearer '.length);
      const email = Object.keys(users).find((key) => 'tok-' + users[key].id === token);
      if (!email) return reply(401, { code: 'PGRST301' });
      const id = users[email].id;
      delete users[email];
      Object.keys(rows).forEach((name) => { rows[name] = rows[name].filter((row) => row.user_id !== id); });
      return reply(204);
    }
    const table = u.pathname.replace('/rest/v1/', '');
    const token = options.headers.Authorization.slice('Bearer '.length);
    const me = token.startsWith('tok-') ? token.slice(4) : null;
    if (!rows[table] || !me) return reply(401, { code: 'PGRST301' });
    if (options.method === 'GET') {
      const mine = rows[table].filter((row) => row.user_id === me).sort((x, y) => (x.id < y.id ? -1 : 1));
      const offset = Number(u.searchParams.get('offset'));
      const limit = Number(u.searchParams.get('limit'));
      return reply(200, mine.slice(offset, offset + limit).map((row) => ({ id: row.id, data: row.data })));
    }
    if (options.method === 'POST') {
      if (body.some((row) => row.user_id !== me)) return reply(403, { code: '42501' }); // RLS "with check"
      body.forEach((row) => {
        rows[table] = rows[table].filter((old) => !(old.user_id === me && old.id === row.id)).concat([row]);
      });
      return reply(201);
    }
    if (options.method === 'DELETE') {
      const ids = decodeURIComponent(u.searchParams.get('id')).slice(4, -1).split(',');
      rows[table] = rows[table].filter((row) => !(row.user_id === me && ids.includes(row.id)));
      return reply(204);
    }
    return reply(405);
  }
  return { fetchFn, rows, state };
}

// Loads storage.js in its own little world (a "vm context") with a fake
// localStorage and the fake Supabase, like a fresh browser tab.
const vm = require('vm');
// Objects made inside a vm context have their own Array/Object types, so we
// copy them out through JSON before comparing.
const plain = (value) => JSON.parse(JSON.stringify(value));
const STORAGE_SOURCE = require('fs').readFileSync(__dirname + '/storage.js', 'utf8');
function fakeLocalStorage(initial) {
  const data = Object.assign({}, initial);
  return {
    data,
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => { data[key] = String(value); },
    removeItem: (key) => { delete data[key]; },
    // Object.keys(localStorage) in storage.js lists the saved keys:
    get keys() { return Object.keys(data); },
  };
}
function openTab(server, storage) {
  const context = vm.createContext({
    ...logic,
    ...cloud,
    CLOUD_CONFIG: GOOD_CONFIG,
    localStorage: storage,
    fetch: server.fetchFn,
    setTimeout: () => 0, // no background pushes in tests: we call pushChanges ourselves
    clearTimeout: () => {},
    console: { warn: () => {} },
    Object: { keys: (value) => (value === storage ? storage.keys : Object.keys(value)) },
  });
  vm.runInContext(STORAGE_SOURCE, context);
  return context;
}

testAsync('logged out, saving never touches the internet', async () => {
  const server = fakeSupabase();
  const tab = openTab(server, fakeLocalStorage());
  tab.saveRoutines([sampleRoutine()]);
  assert.strictEqual((await tab.pushChanges()).ok, true);
  assert.deepStrictEqual(server.state.requests, []);
  assert.strictEqual(tab.loadRoutines().length, 1);
});

testAsync('pull reads page by page past the 1000-row limit', async () => {
  const server = fakeSupabase();
  for (let i = 0; i < 1200; i += 1) {
    const id = 'w' + String(i).padStart(4, '0');
    server.rows.workout_logs.push({ user_id: USER_ID, id, data: makeWorkout(id, '2026-12-01', 'bench-press', [[60, 8, true]]) });
  }
  const tab = openTab(server, fakeLocalStorage());
  await tab.logIn('a@b.co', 'longpassword');
  await tab.pullFromCloud();
  assert.strictEqual(tab.loadWorkouts().length, 1200);
});

testAsync('logged in, changes go up once, edits and deletes follow', async () => {
  const server = fakeSupabase();
  const tab = openTab(server, fakeLocalStorage());
  await tab.logIn('a@b.co', 'longpassword');
  const routine = sampleRoutine();
  tab.saveRoutines([routine]);
  tab.saveWorkouts([makeWorkout('w1', '2026-12-01', 'bench-press', [[60, 8, true]])]);
  assert.strictEqual((await tab.pushChanges()).ok, true);
  assert.strictEqual(server.rows.workout_routines.length, 1);
  assert.strictEqual(server.rows.workout_routines[0].user_id, USER_ID);
  assert.strictEqual(server.rows.workout_logs.length, 1);

  const before = server.state.requests.length;
  await tab.pushChanges();
  assert.strictEqual(server.state.requests.length, before, 'nothing changed, so nothing is sent');

  tab.saveRoutines([{ ...routine, name: 'Push day 2' }]);
  await tab.pushChanges();
  assert.strictEqual(server.rows.workout_routines[0].data.name, 'Push day 2');

  tab.saveRoutines([]);
  await tab.pushChanges();
  assert.strictEqual(server.rows.workout_routines.length, 0);
});

testAsync('offline changes wait on the device and go up later', async () => {
  const server = fakeSupabase();
  const tab = openTab(server, fakeLocalStorage());
  await tab.logIn('a@b.co', 'longpassword');
  server.state.offline = true;
  tab.saveRoutines([sampleRoutine()]);
  assert.strictEqual((await tab.pushChanges()).ok, false);
  assert.strictEqual(tab.loadRoutines().length, 1, 'still on the device');
  server.state.offline = false;
  assert.strictEqual((await tab.pushChanges()).ok, true);
  assert.strictEqual(server.rows.workout_routines.length, 1);
});

testAsync('pull brings in another device, without losing a pending change', async () => {
  const server = fakeSupabase();
  const phone = openTab(server, fakeLocalStorage());
  const laptop = openTab(server, fakeLocalStorage());
  await phone.logIn('a@b.co', 'longpassword');
  await laptop.logIn('a@b.co', 'longpassword');
  phone.saveRoutines([sampleRoutine()]);
  await phone.pushChanges();
  laptop.saveRoutines([{ ...sampleRoutine(), id: 'r2', name: 'Pull day' }]); // not pushed yet
  assert.strictEqual((await laptop.pullFromCloud()).ok, true);
  const names = plain(laptop.loadRoutines().map((r) => r.name).sort());
  assert.deepStrictEqual(names, ['Pull day', 'Push day']);
  assert.strictEqual(server.rows.workout_routines.length, 2);
});

testAsync('pull skips rows that are not valid routines', async () => {
  const server = fakeSupabase();
  server.rows.workout_routines.push({ user_id: USER_ID, id: 'bad', data: { id: 'bad', name: 5 } });
  server.rows.workout_routines.push({ user_id: USER_ID, id: 'r1', data: sampleRoutine() });
  const tab = openTab(server, fakeLocalStorage());
  await tab.logIn('a@b.co', 'longpassword');
  await tab.pullFromCloud();
  assert.deepStrictEqual(plain(tab.loadRoutines().map((r) => r.id)), ['r1']);
});

testAsync('two accounts never see each other\'s rows', async () => {
  const server = fakeSupabase();
  const mine = openTab(server, fakeLocalStorage());
  await mine.logIn('a@b.co', 'longpassword');
  mine.saveRoutines([sampleRoutine()]);
  await mine.pushChanges();
  const theirs = openTab(server, fakeLocalStorage());
  await theirs.logIn('other@b.co', 'longpassword');
  await theirs.pullFromCloud();
  assert.deepStrictEqual(plain(theirs.loadRoutines()), []);
});

testAsync('upload offer: asked once, adds logged-out data without duplicates', async () => {
  const server = fakeSupabase();
  server.rows.workout_routines.push({ user_id: USER_ID, id: 'r1', data: sampleRoutine() });
  const storage = fakeLocalStorage();
  const tab = openTab(server, storage);
  tab.saveRoutines([sampleRoutine(), { ...sampleRoutine(), id: 'r9', name: 'Legs' }]); // logged out
  await tab.logIn('a@b.co', 'longpassword');
  await tab.pullFromCloud();
  const offer = tab.uploadOffer();
  assert.deepStrictEqual(plain(offer.routines.map((r) => r.id)), ['r9'], 'r1 is already in the account');
  assert.deepStrictEqual(plain(tab.answerUploadOffer(true)), { routines: 1, workouts: 0 });
  await tab.pushChanges();
  assert.strictEqual(server.rows.workout_routines.length, 2);
  assert.strictEqual(tab.uploadOffer(), null, 'only asked once');
});

testAsync('log out: tidies up when synced, refuses offline unless forced', async () => {
  const server = fakeSupabase();
  const storage = fakeLocalStorage();
  const tab = openTab(server, storage);
  await tab.logIn('a@b.co', 'longpassword');
  tab.saveRoutines([sampleRoutine()]);
  assert.strictEqual((await tab.logOut(false)).ok, true);
  assert.strictEqual(storage.keys.some((key) => key.includes(USER_ID + '.routines')), false, 'account copy removed');
  assert.strictEqual(tab.loadSession(), null);

  await tab.logIn('a@b.co', 'longpassword');
  tab.saveRoutines([{ ...sampleRoutine(), id: 'r5' }]);
  server.state.offline = true;
  assert.strictEqual((await tab.logOut(false)).ok, false, 'would lose r5');
  assert.notStrictEqual(tab.loadSession(), null);
  assert.strictEqual((await tab.logOut(true)).ok, true);
  assert.strictEqual(storage.keys.some((key) => key.includes(USER_ID + '.routines')), true, 'kept for next time');
});

testAsync('deleteAccount calls the database function with your own token', async () => {
  const fetchFn = fakeFetch({ status: 204 });
  const result = await cloud.makeCloud(GOOD_CONFIG, fetchFn).deleteAccount('access-1');
  assert.strictEqual(result.ok, true);
  assert.ok(fetchFn.calls[0].url.endsWith('/rest/v1/rpc/delete_my_account'));
  assert.strictEqual(fetchFn.calls[0].options.method, 'POST');
  assert.strictEqual(fetchFn.calls[0].options.headers.Authorization, 'Bearer access-1');
});

testAsync('delete account: removes it online and on this device, keeps logged-out data', async () => {
  const server = fakeSupabase();
  const storage = fakeLocalStorage();
  const tab = openTab(server, storage);
  tab.saveRoutines([{ ...sampleRoutine(), id: 'r8' }]); // logged out: this device's own data
  await tab.logIn('a@b.co', 'longpassword');
  tab.saveRoutines([sampleRoutine()]);
  await tab.pushChanges();
  assert.strictEqual(server.rows.workout_routines.length, 1);

  assert.strictEqual((await tab.deleteAccount()).ok, true);
  assert.strictEqual(server.rows.workout_routines.length, 0, 'gone online');
  assert.strictEqual(tab.loadSession(), null, 'logged out');
  assert.strictEqual(storage.keys.some((key) => key.includes(USER_ID)), false, 'nothing of the account left here');
  assert.deepStrictEqual(plain(tab.loadRoutines().map((r) => r.id)), ['r8'], 'logged-out data stays');
  assert.strictEqual((await tab.logIn('a@b.co', 'longpassword')).ok, false, 'the login is gone too');
});

testAsync('delete account offline: nothing is deleted and you stay logged in', async () => {
  const server = fakeSupabase();
  const storage = fakeLocalStorage();
  const tab = openTab(server, storage);
  await tab.logIn('a@b.co', 'longpassword');
  tab.saveRoutines([sampleRoutine()]);
  await tab.pushChanges();
  server.state.offline = true;
  assert.strictEqual((await tab.deleteAccount()).ok, false);
  assert.notStrictEqual(tab.loadSession(), null);
  assert.strictEqual(server.rows.workout_routines.length, 1);
});

test('first steps tick themselves from what you did', () => {
  const ids = (steps) => steps.filter((step) => step.done).map((step) => step.id);
  assert.deepStrictEqual(ids(logic.firstSteps({ routineCount: 0, workoutCount: 0 })), []);
  assert.deepStrictEqual(ids(logic.firstSteps({ routineCount: 1, workoutCount: 1 })), ['routine', 'log']);
  assert.deepStrictEqual(ids(logic.firstSteps({ routineCount: 2, workoutCount: 3 })), ['routine', 'log', 'three']);
});

test('the first steps card shows until done or hidden', () => {
  const fresh = logic.firstSteps({ routineCount: 0, workoutCount: 0 });
  const finished = logic.firstSteps({ routineCount: 1, workoutCount: 3 });
  assert.strictEqual(logic.showFirstSteps(fresh, false), true);
  assert.strictEqual(logic.showFirstSteps(fresh, true), false, 'Hide wins');
  assert.strictEqual(logic.showFirstSteps(finished, false), false, 'all done: goes away by itself');
});

testAsync('Hide on the first steps card is remembered', async () => {
  const storage = fakeLocalStorage();
  const tab = openTab(fakeSupabase(), storage);
  assert.strictEqual(tab.loadFirstStepsHidden(), false);
  tab.saveFirstStepsHidden();
  assert.strictEqual(openTab(fakeSupabase(), storage).loadFirstStepsHidden(), true, 'still hidden after a reload');
});

// ---------- Community ----------
const POST_ID = 'aaaaaaaa-1111-2222-3333-444444444444';
function samplePostRow(overrides) {
  return Object.assign({
    id: POST_ID,
    user_id: USER_ID,
    source_id: 'r1',
    title: 'Push day for beginners',
    description: 'Twice a week.',
    author_name: 'Mo',
    created_at: '2026-12-04T15:00:00+00:00',
    routine: logic.publicRoutine(sampleRoutine()),
  }, overrides);
}

test('publishProblem: title and nickname needed, limits, no email as the name', () => {
  const good = { title: 'Push', description: '', author: 'Mo' };
  assert.strictEqual(logic.publishProblem(good), '');
  assert.match(logic.publishProblem({ ...good, title: '   ' }), /title/);
  assert.match(logic.publishProblem({ ...good, title: 'x'.repeat(61) }), /60/);
  assert.match(logic.publishProblem({ ...good, description: 'x'.repeat(501) }), /500/);
  assert.match(logic.publishProblem({ ...good, author: '' }), /name/);
  assert.match(logic.publishProblem({ ...good, author: 'mo@mail.com' }), /nickname/);
});

test('publicRoutine shares only the plan (no ids, dates or private fork info)', () => {
  const routine = { ...sampleRoutine(), forkedFrom: { id: 'r0', name: 'My secret plan' } };
  const shared = logic.publicRoutine(routine);
  assert.deepStrictEqual(Object.keys(shared), ['name', 'exercises']);
  assert.deepStrictEqual(Object.keys(shared.exercises[0]), ['exerciseId', 'name', 'muscle', 'restSec', 'sets']);
  assert.strictEqual(JSON.stringify(shared).includes('secret'), false);
});

test('cleanPost keeps a good post and only the fields the page uses', () => {
  const post = logic.cleanPost({ ...samplePostRow(), extra: 'ignored' });
  assert.strictEqual(post.title, 'Push day for beginners');
  assert.strictEqual(post.author, 'Mo');
  assert.strictEqual(post.routine.exercises.length, 2);
  assert.strictEqual('extra' in post, false);
});

test('cleanPost drops posts that could break the page', () => {
  const bad = [
    null,
    samplePostRow({ id: 'not-a-uuid' }),
    samplePostRow({ title: '' }),
    samplePostRow({ title: 'x'.repeat(61) }),
    samplePostRow({ author_name: { toString: 'evil' } }),
    samplePostRow({ created_at: 'whenever' }),
    samplePostRow({ routine: { exercises: [] } }),
    samplePostRow({ routine: { exercises: 'lots' } }),
    samplePostRow({ routine: { exercises: [{ exerciseId: 'x', name: 'Squat', restSec: 60, sets: [{ reps: 1e9 }] }] } }),
    samplePostRow({ routine: { exercises: [{ exerciseId: 'x', name: 'Squat', restSec: -5, sets: [{ reps: 5 }] }] } }),
    samplePostRow({ routine: { exercises: Array(21).fill({ exerciseId: 'x', name: 'Squat', restSec: 60, sets: [{ reps: 5 }] }) } }),
  ];
  bad.forEach((row, i) => assert.strictEqual(logic.cleanPost(row), null, 'bad post #' + i + ' was kept'));
});

test('a title with HTML stays plain text data (the page shows it with textContent)', () => {
  const post = logic.cleanPost(samplePostRow({ title: '<img src=x onerror=alert(1)>' }));
  assert.strictEqual(post.title, '<img src=x onerror=alert(1)>');
});

test('routineFromPost makes a new routine of yours that remembers the post', () => {
  const post = logic.cleanPost(samplePostRow());
  const copy = logic.routineFromPost(post, 'r99', '2026-12-04T16:00:00.000Z');
  assert.strictEqual(copy.id, 'r99');
  assert.strictEqual(logic.isValidRoutine(copy), true);
  assert.deepStrictEqual(copy.forkedFrom, { id: POST_ID, name: 'Push day for beginners', community: true });
  copy.exercises[0].sets.push({ reps: 1 });
  assert.strictEqual(post.routine.exercises[0].sets.length, 3, 'the copy must not share arrays with the post');
});

test('myPostFor finds your post for a routine, not someone else\'s', () => {
  const posts = [logic.cleanPost(samplePostRow({ user_id: '99999999-2222-3333-4444-555555555555' })), logic.cleanPost(samplePostRow())];
  assert.strictEqual(logic.myPostFor(posts, USER_ID, 'r1'), posts[1]);
  assert.strictEqual(logic.myPostFor(posts, USER_ID, 'r2'), null);
});

testAsync('cloud: list, share (upsert on user + routine) and delete send the right requests', async () => {
  const fetchFn = fakeFetch({ status: 200, body: [samplePostRow()] });
  const api = cloud.makeCloud(GOOD_CONFIG, fetchFn);
  const listed = await api.listPosts('tok');
  assert.strictEqual(listed.rows.length, 1);
  assert.match(fetchFn.calls[0].url, /community_routines\?select=.*&order=.*&limit=50$/);
  await api.publishPost(USER_ID, { sourceId: 'r1', title: 'T', description: '', author: 'Mo', routine: { name: 'x', exercises: [] } }, 'tok');
  assert.match(fetchFn.calls[1].url, /on_conflict=user_id,source_id$/);
  assert.strictEqual(fetchFn.calls[1].options.headers.Prefer, 'resolution=merge-duplicates,return=minimal');
  assert.strictEqual(fetchFn.calls[1].body[0].author_name, 'Mo');
  await api.deletePost(POST_ID, 'tok');
  assert.match(fetchFn.calls[2].url, /community_routines\?id=eq\.aaaaaaaa-1111/);
  const refused = await api.deletePost('1,2) or (true', 'tok');
  assert.strictEqual(refused.ok, false);
  assert.strictEqual(fetchFn.calls.length, 3, 'an odd id never reaches the internet');
});

testAsync('cloud: the 50-post limit and bad shapes get calm messages', async () => {
  const api = cloud.makeCloud(GOOD_CONFIG, fakeFetch({ status: 400, body: { code: 'P0001', message: 'Too many shared routines for one account (limit 50)' } }));
  const result = await api.publishPost(USER_ID, { sourceId: 'r1', title: 'T', description: '', author: 'Mo', routine: {} }, 'tok');
  assert.match(result.message, /50 routines/);
  assert.match(cloud.friendlyCloudError(400, { code: '23514' }), /too long/);
});

function loggedInStorage() {
  const session = { accessToken: 'tok-' + USER_ID, refreshToken: 'ref', expiresAt: Date.now() + 3600 * 1000, user: { id: USER_ID, email: 'a@b.co' } };
  return fakeLocalStorage({ 'workout-app.v1.session': JSON.stringify(session) });
}

testAsync('storage: logged out, the community gives a message and sends nothing', async () => {
  const server = { fetchFn: fakeFetch({ status: 200, body: [] }) };
  const tab = openTab(server, fakeLocalStorage());
  const result = await tab.loadCommunity();
  assert.strictEqual(result.ok, false);
  assert.match(result.message, /Log in/);
  assert.strictEqual(server.fetchFn.calls.length, 0);
});

testAsync('storage: posts are cleaned, bad ones dropped, and you are known', async () => {
  const server = { fetchFn: fakeFetch({ status: 200, body: [samplePostRow(), samplePostRow({ id: 'bad' })] }) };
  const tab = openTab(server, loggedInStorage());
  const result = plain(await tab.loadCommunity());
  assert.strictEqual(result.posts.length, 1);
  assert.strictEqual(result.me, USER_ID);
});

testAsync('storage: sharing checks the form, sends only the plan, remembers the nickname', async () => {
  const server = { fetchFn: fakeFetch({ status: 201 }) };
  const storage = loggedInStorage();
  const tab = openTab(server, storage);
  const refused = await tab.shareRoutine(sampleRoutine(), { title: '', description: '', author: 'Mo' });
  assert.strictEqual(refused.ok, false);
  assert.strictEqual(server.fetchFn.calls.length, 0, 'a bad form never leaves the device');
  const routine = { ...sampleRoutine(), forkedFrom: { id: 'r0', name: 'Private' } };
  const shared = await tab.shareRoutine(routine, { title: ' Push day ', description: '', author: ' Mo ' });
  assert.strictEqual(shared.ok, true);
  const row = server.fetchFn.calls[0].body[0];
  assert.deepStrictEqual([row.user_id, row.source_id, row.title, row.author_name], [USER_ID, 'r1', 'Push day', 'Mo']);
  assert.strictEqual(JSON.stringify(row).includes('Private'), false);
  assert.strictEqual(tab.loadPublishName(), 'Mo');
});

// ---------- Upvotes ----------
test('cleanPost reads the vote total, and refuses odd ones as 0', () => {
  assert.strictEqual(logic.cleanPost(samplePostRow({ vote_count: 12 })).votes, 12);
  assert.strictEqual(logic.cleanPost(samplePostRow({ vote_count: -3 })).votes, 0);
  assert.strictEqual(logic.cleanPost(samplePostRow({ vote_count: '999' })).votes, 0);
  assert.strictEqual(logic.cleanPost(samplePostRow()).voted, false);
});

test('withVote adds or removes one, never below 0, and leaves the old post alone', () => {
  const post = logic.cleanPost(samplePostRow({ vote_count: 4 }));
  const up = logic.withVote(post, true);
  assert.deepStrictEqual([up.votes, up.voted], [5, true]);
  assert.deepStrictEqual([post.votes, post.voted], [4, false], 'the old post must stay as it was (to put it back)');
  assert.strictEqual(logic.withVote(up, true), up, 'voting twice changes nothing');
  assert.strictEqual(logic.withVote(up, false).votes, 4);
  assert.strictEqual(logic.withVote({ ...post, votes: 0, voted: true }, false).votes, 0);
});

testAsync('cloud: Top and New ask for different orders', async () => {
  const fetchFn = fakeFetch({ status: 200, body: [] });
  const api = cloud.makeCloud(GOOD_CONFIG, fetchFn);
  await api.listPosts('tok', 'top');
  await api.listPosts('tok', 'new');
  assert.match(fetchFn.calls[0].url, /order=vote_count\.desc,created_at\.desc/);
  assert.match(fetchFn.calls[1].url, /order=created_at\.desc&/);
  assert.match(fetchFn.calls[0].url, /vote_count/);
});

testAsync('cloud: vote sends only the post id, a double vote (409) is fine, unvote deletes', async () => {
  const fetchFn = fakeFetch((url, options) => (options.method === 'POST' ? { status: 409, body: { code: '23505' } } : { status: 204 }));
  const api = cloud.makeCloud(GOOD_CONFIG, fetchFn);
  assert.strictEqual((await api.vote(POST_ID, 'tok')).ok, true);
  assert.deepStrictEqual(fetchFn.calls[0].body, { post_id: POST_ID });
  assert.strictEqual((await api.unvote(POST_ID, 'tok')).ok, true);
  assert.match(fetchFn.calls[1].url, /community_votes\?post_id=eq\.aaaaaaaa-1111/);
  assert.strictEqual((await api.vote('x) or (1=1', 'tok')).ok, false);
  assert.strictEqual(fetchFn.calls.length, 2, 'an odd id never reaches the internet');
});

testAsync('storage: your upvotes are marked, and posts still show if that request fails', async () => {
  const other = 'bbbbbbbb-1111-2222-3333-444444444444';
  let votesFail = false;
  const server = {
    fetchFn: fakeFetch((url) => {
      if (url.includes('community_votes')) return votesFail ? 'offline' : { status: 200, body: [{ post_id: POST_ID }, { post_id: 'junk' }] };
      return { status: 200, body: [samplePostRow({ vote_count: 3 }), samplePostRow({ id: other })] };
    }),
  };
  const tab = openTab(server, loggedInStorage());
  const result = plain(await tab.loadCommunity('new'));
  assert.deepStrictEqual(result.posts.map((p) => [p.votes, p.voted]), [[3, true], [0, false]]);
  const urls = server.fetchFn.calls.map((call) => call.url);
  assert.ok(urls.some((url) => /community_routines\?.*order=created_at\.desc&/.test(url)));
  assert.ok(urls.some((url) => url.includes('post_id=in.(' + POST_ID + ',' + other + ')')));
  votesFail = true;
  const still = plain(await tab.loadCommunity('top'));
  assert.strictEqual(still.ok, true);
  assert.strictEqual(still.posts.every((p) => p.voted === false), true);
});

// ---------- Comments ----------
const COMMENT_ID = 'cccccccc-1111-2222-3333-444444444444';
function sampleCommentRow(overrides) {
  return Object.assign({ id: COMMENT_ID, post_id: POST_ID, user_id: USER_ID, author_name: 'Hana', body: 'Loved the rows.', created_at: '2026-12-04T16:00:00+00:00' }, overrides);
}

test('commentProblem: words and a nickname needed, 500 max, no email', () => {
  assert.strictEqual(logic.commentProblem({ body: 'Nice!', author: 'Mo' }), '');
  assert.match(logic.commentProblem({ body: '  ', author: 'Mo' }), /Write/);
  assert.match(logic.commentProblem({ body: 'x'.repeat(501), author: 'Mo' }), /500/);
  assert.match(logic.commentProblem({ body: 'Nice', author: '' }), /name/);
  assert.match(logic.commentProblem({ body: 'Nice', author: 'a@b.co' }), /nickname/);
});

test('cleanComment keeps good comments and drops odd ones', () => {
  assert.deepStrictEqual(logic.cleanComment(sampleCommentRow()), {
    id: COMMENT_ID, userId: USER_ID, postId: POST_ID, author: 'Hana', body: 'Loved the rows.', createdAt: '2026-12-04T16:00:00+00:00', hidden: false,
  });
  [null, sampleCommentRow({ id: 'x' }), sampleCommentRow({ body: '' }), sampleCommentRow({ body: 'x'.repeat(501) }),
    sampleCommentRow({ author_name: 42 }), sampleCommentRow({ created_at: 'soon' })]
    .forEach((row, i) => assert.strictEqual(logic.cleanComment(row), null, 'bad comment #' + i + ' was kept'));
});

test('cleanPost reads the comment count', () => {
  assert.strictEqual(logic.cleanPost(samplePostRow({ comment_count: 3 })).commentCount, 3);
  assert.strictEqual(logic.cleanPost(samplePostRow({ comment_count: null })).commentCount, 0);
});

testAsync('cloud: comments are listed oldest first, added with 3 fields only, deleted by id', async () => {
  const fetchFn = fakeFetch({ status: 200, body: [sampleCommentRow()] });
  const api = cloud.makeCloud(GOOD_CONFIG, fetchFn);
  assert.strictEqual((await api.listComments(POST_ID, 'tok')).rows.length, 1);
  assert.match(fetchFn.calls[0].url, /community_comments\?select=.*&post_id=eq\.aaaaaaaa-1111.*&order=created_at\.asc/);
  await api.addComment(POST_ID, 'Mo', 'Nice', 'tok');
  assert.deepStrictEqual(Object.keys(fetchFn.calls[1].body).sort(), ['author_name', 'body', 'post_id']);
  await api.deleteComment(COMMENT_ID, 'tok');
  assert.match(fetchFn.calls[2].url, /community_comments\?id=eq\.cccccccc-1111/);
  assert.strictEqual((await api.deleteComment('1 or 1=1', 'tok')).ok, false);
  assert.strictEqual((await api.listComments('*', 'tok')).ok, false);
  assert.strictEqual(fetchFn.calls.length, 3, 'odd ids never reach the internet');
  assert.match(cloud.friendlyCloudError(400, { message: 'Too many comments, slow down' }), /break/);
});

testAsync('storage: comments are cleaned, a bad form never leaves, the nickname is remembered', async () => {
  const server = { fetchFn: fakeFetch((url, options) => (options.method === 'GET'
    ? { status: 200, body: [sampleCommentRow(), sampleCommentRow({ id: 'bad' })] }
    : { status: 201 })) };
  const tab = openTab(server, loggedInStorage());
  assert.strictEqual(plain(await tab.loadComments(POST_ID)).comments.length, 1);
  const refused = await tab.postComment(POST_ID, { body: '', author: 'Mo' });
  assert.strictEqual(refused.ok, false);
  assert.strictEqual(server.fetchFn.calls.length, 1);
  assert.strictEqual((await tab.postComment(POST_ID, { body: ' Nice! ', author: ' Kim ' })).ok, true);
  assert.deepStrictEqual(server.fetchFn.calls[1].body, { post_id: POST_ID, author_name: 'Kim', body: 'Nice!' });
  assert.strictEqual(tab.loadPublishName(), 'Kim');
});

// ---------- Public forks ----------
const PARENT_ID = 'dddddddd-1111-2222-3333-444444444444';

test('cleanPost reads lineage, and ignores odd or self links', () => {
  const post = logic.cleanPost(samplePostRow({ forked_from: PARENT_ID, fork_count: 12 }));
  assert.deepStrictEqual([post.forkedFrom, post.forkCount, post.parent], [PARENT_ID, 12, null]);
  assert.strictEqual(logic.cleanPost(samplePostRow({ forked_from: 'nope' })).forkedFrom, null);
  assert.strictEqual(logic.cleanPost(samplePostRow({ forked_from: POST_ID })).forkedFrom, null);
  assert.strictEqual(logic.cleanPost(samplePostRow({ fork_count: -1 })).forkCount, 0);
});

test('lineageOf: only a "Save a copy" from the community counts', () => {
  const saved = logic.routineFromPost(logic.cleanPost(samplePostRow()), 'r5', '2026-12-04T16:00:00.000Z');
  assert.strictEqual(logic.lineageOf(saved), POST_ID);
  assert.strictEqual(logic.lineageOf(sampleRoutine()), null);
  assert.strictEqual(logic.lineageOf(logic.forkRoutine(sampleRoutine(), 'r6', '2026-12-04T16:00:00.000Z')), null);
  assert.strictEqual(logic.lineageOf({ forkedFrom: { id: 'x', community: true } }), null);
  assert.strictEqual(logic.forkCountText(1), '1 fork');
  assert.strictEqual(logic.forkCountText(12), '12 forks');
});

testAsync('cloud: forks of a post and one post use checked ids in the address', async () => {
  const fetchFn = fakeFetch({ status: 200, body: [] });
  const api = cloud.makeCloud(GOOD_CONFIG, fetchFn);
  await api.listPosts('tok', 'top', { forksOf: PARENT_ID });
  assert.match(fetchFn.calls[0].url, /&forked_from=eq\.dddddddd-1111-2222-3333-444444444444&/);
  await api.listPosts('tok', 'top', { id: PARENT_ID });
  assert.match(fetchFn.calls[1].url, /&id=eq\.dddddddd-1111/);
  assert.strictEqual((await api.listPosts('tok', 'top', { forksOf: 'x)' })).ok, false);
  assert.strictEqual(fetchFn.calls.length, 2);
  await api.publishPost(USER_ID, { sourceId: 'r1', title: 'T', description: '', author: 'Mo', routine: {}, forkedFrom: PARENT_ID }, 'tok');
  assert.strictEqual(fetchFn.calls[2].body[0].forked_from, PARENT_ID);
  await api.publishPost(USER_ID, { sourceId: 'r2', title: 'T', description: '', author: 'Mo', routine: {} }, 'tok');
  assert.strictEqual(fetchFn.calls[3].body[0].forked_from, null);
});

testAsync('storage: "forked from" gets the original\'s title, even when it is not on screen', async () => {
  const server = { fetchFn: fakeFetch((url) => {
    if (url.includes('community_votes')) return { status: 200, body: [] };
    if (url.includes('select=id,title&')) return { status: 200, body: [{ id: PARENT_ID, title: 'The original' }] };
    return { status: 200, body: [samplePostRow({ forked_from: PARENT_ID })] };
  }) };
  const tab = openTab(server, loggedInStorage());
  const result = plain(await tab.loadCommunity('top', null));
  assert.deepStrictEqual(result.posts[0].parent, { id: PARENT_ID, title: 'The original' });
  assert.ok(server.fetchFn.calls.some((call) => call.url.includes('select=id,title&id=in.(dddddddd-1111-2222-3333-444444444444)')));
});

testAsync('storage: sharing a saved copy records where it came from', async () => {
  const server = { fetchFn: fakeFetch({ status: 201 }) };
  const tab = openTab(server, loggedInStorage());
  const saved = logic.routineFromPost(logic.cleanPost(samplePostRow({ id: PARENT_ID })), 'r7', '2026-12-04T16:00:00.000Z');
  await tab.shareRoutine(saved, { title: 'My version', description: '', author: 'Mo' });
  assert.strictEqual(server.fetchFn.calls[0].body[0].forked_from, PARENT_ID);
});

// ---------- Moderation ----------
const REPORT_ID = 'eeeeeeee-1111-2222-3333-444444444444';

test('reportProblem: a listed reason is needed, the note is optional and short', () => {
  assert.strictEqual(logic.reportProblem({ reason: 'spam', note: '' }), '');
  assert.match(logic.reportProblem({ reason: '', note: '' }), /reason/);
  assert.match(logic.reportProblem({ reason: 'because', note: '' }), /reason/);
  assert.match(logic.reportProblem({ reason: 'rude', note: 'x'.repeat(301) }), /300/);
  assert.deepStrictEqual(logic.REPORT_REASONS.map((r) => r.value), ['spam', 'rude', 'unsafe', 'other'], 'must match the database check');
  assert.strictEqual(logic.reportReasonLabel('unsafe'), 'Unsafe advice');
});

test('cleanReport: about exactly one thing, with a known reason', () => {
  const row = { id: REPORT_ID, post_id: POST_ID, comment_id: null, reason: 'spam', note: ' ads ', created_at: '2026-12-04T17:00:00Z' };
  assert.deepStrictEqual(logic.cleanReport(row), { id: REPORT_ID, kind: 'post', targetId: POST_ID, reason: 'spam', note: 'ads', createdAt: '2026-12-04T17:00:00Z' });
  assert.strictEqual(logic.cleanReport({ ...row, post_id: null, comment_id: COMMENT_ID }).kind, 'comment');
  assert.strictEqual(logic.cleanReport({ ...row, comment_id: COMMENT_ID }), null, 'both a post and a comment');
  assert.strictEqual(logic.cleanReport({ ...row, post_id: null }), null, 'about nothing');
  assert.strictEqual(logic.cleanReport({ ...row, reason: 'meh' }), null);
});

test('hidden comes through for posts and comments, and only true counts', () => {
  assert.strictEqual(logic.cleanPost(samplePostRow({ hidden: true })).hidden, true);
  assert.strictEqual(logic.cleanPost(samplePostRow({ hidden: 'yes' })).hidden, false);
  assert.strictEqual(logic.cleanComment(sampleCommentRow({ hidden: true })).hidden, true);
});

testAsync('cloud: joining, admin check, reports and hiding send the right requests', async () => {
  const fetchFn = fakeFetch((url, options) => {
    if (url.endsWith('/rpc/community_is_admin')) return { status: 200, body: true };
    if (url.includes('community_reports') && options.method === 'POST') return { status: 409, body: { code: '23505' } };
    return { status: 200, body: [{ user_id: USER_ID }] };
  });
  const api = cloud.makeCloud(GOOD_CONFIG, fetchFn);
  assert.strictEqual((await api.membership('tok')).member, true);
  await api.join(USER_ID, 'tok');
  assert.deepStrictEqual(fetchFn.calls[1].body, { user_id: USER_ID });
  assert.strictEqual((await api.isAdmin('tok')).admin, true);
  const again = await api.report({ commentId: COMMENT_ID }, 'spam', '', 'tok');
  assert.deepStrictEqual([again.ok, again.already], [true, true]);
  assert.deepStrictEqual(fetchFn.calls[3].body, { reason: 'spam', note: '', comment_id: COMMENT_ID });
  await api.setHidden('comment', COMMENT_ID, true, 'tok');
  assert.match(fetchFn.calls[4].url, /rpc\/community_set_comment_hidden$/);
  assert.deepStrictEqual(fetchFn.calls[4].body, { target: COMMENT_ID, hide: true });
  await api.setHidden('post', POST_ID, false, 'tok');
  assert.match(fetchFn.calls[5].url, /rpc\/community_set_post_hidden$/);
  assert.strictEqual((await api.report({ postId: 'x' }, 'spam', '', 'tok')).ok, false);
  assert.strictEqual((await api.setHidden('post', '1 or 1=1', true, 'tok')).ok, false);
  assert.strictEqual(fetchFn.calls.length, 6, 'odd ids never reach the internet');
});

testAsync('storage: not joined yet means no posts are even asked for', async () => {
  const server = { fetchFn: fakeFetch((url) => (url.includes('community_members') ? { status: 200, body: [] } : { status: 200, body: [samplePostRow()] })) };
  const tab = openTab(server, loggedInStorage());
  const result = plain(await tab.loadCommunity('top', null));
  assert.deepStrictEqual([result.ok, result.member, result.posts.length], [true, false, 0]);
  assert.strictEqual(server.fetchFn.calls.some((call) => call.url.includes('community_routines')), false);
});

testAsync('storage: admins get each report with what it is about; gone things are dropped', async () => {
  const goneId = 'ffffffff-9999-2222-3333-444444444444';
  const server = { fetchFn: fakeFetch((url) => {
    if (url.includes('community_reports')) return { status: 200, body: [
      { id: REPORT_ID, post_id: null, comment_id: COMMENT_ID, reason: 'spam', note: '', created_at: '2026-12-04T17:00:00Z' },
      { id: 'abababab-1111-2222-3333-444444444444', post_id: goneId, comment_id: null, reason: 'rude', note: '', created_at: '2026-12-04T17:00:00Z' },
    ] };
    if (url.includes('community_comments')) return { status: 200, body: [sampleCommentRow({ body: 'Buy pills' })] };
    return { status: 200, body: [] };
  }) };
  const tab = openTab(server, loggedInStorage());
  const result = plain(await tab.loadReports());
  assert.strictEqual(result.reports.length, 1);
  assert.deepStrictEqual(result.reports[0].about, { text: 'Buy pills', author: 'Hana', hidden: false });
  const refused = await tab.sendReport({ postId: POST_ID }, { reason: '', note: '' });
  assert.strictEqual(refused.ok, false);
});

// ---------- Muscle map ----------
const { MUSCLES, BODY_SHAPES } = require('./data/muscles.js');

test('every exercise names real muscles, with at least one primary', () => {
  const ids = new Set(MUSCLES.map((m) => m.id));
  EXERCISES.forEach((ex) => {
    assert.ok(ex.primary.length > 0, ex.id + ' has no primary muscle');
    ex.primary.concat(ex.secondary).forEach((m) => assert.ok(ids.has(m), ex.id + ': unknown muscle ' + m));
  });
});

test('every muscle is drawn on the body at least once', () => {
  const drawn = new Set(BODY_SHAPES.front.concat(BODY_SHAPES.back).map(([muscle]) => muscle));
  MUSCLES.forEach((m) => assert.ok(drawn.has(m.id), m.id + ' is not drawn'));
});

test('daysBefore counts whole days, across a month end', () => {
  assert.strictEqual(logic.daysBefore('2026-12-10', '2026-12-10'), 0);
  assert.strictEqual(logic.daysBefore('2026-11-28', '2026-12-02'), 4);
});

function muscleWorkout(date, exerciseId, doneSets, notDone) {
  const sets = [];
  for (let i = 0; i < doneSets; i += 1) sets.push({ targetReps: 8, weightKg: 40, reps: 8, done: true });
  for (let i = 0; i < (notDone || 0); i += 1) sets.push({ targetReps: 8, weightKg: 40, reps: 8, done: false });
  return { id: 'w-' + date + exerciseId, date, exercises: [{ exerciseId, name: exerciseId, restSec: 90, sets }] };
}

test('weeklyMuscleSets: primary counts 1, secondary ½, unticked sets 0', () => {
  const sets = logic.weeklyMuscleSets([muscleWorkout('2026-12-10', 'bench-press', 3, 2)], EXERCISES, '2026-12-10');
  assert.deepStrictEqual(sets, { chest: 3, shoulders: 1.5, triceps: 1.5 });
});

test('weeklyMuscleSets: only the last 7 days, never the future', () => {
  const workouts = [
    muscleWorkout('2026-12-04', 'calf-raise', 2), // 6 days ago: counts
    muscleWorkout('2026-12-03', 'calf-raise', 5), // 7 days ago: too old
    muscleWorkout('2026-12-11', 'calf-raise', 4), // tomorrow (clock mix-up): skipped
    muscleWorkout('2026-12-10', 'made-up-exercise', 4), // unknown: skipped
  ];
  assert.deepStrictEqual(logic.weeklyMuscleSets(workouts, EXERCISES, '2026-12-10'), { calves: 2 });
});

test('muscleShade and setsText', () => {
  assert.strictEqual(logic.muscleShade(0), 0);
  assert.strictEqual(logic.muscleShade(5), 0.5);
  assert.strictEqual(logic.muscleShade(14), 1);
  assert.strictEqual(logic.setsText(6), '6');
  assert.strictEqual(logic.setsText(7.5), '7.5');
});

// ---------- Recently worked ----------
test('recentMuscles: newest day wins, shade fades and halves for helpers', () => {
  const recent = logic.recentMuscles([
    muscleWorkout('2026-12-10', 'triceps-pushdown', 2), // today, triceps primary
    muscleWorkout('2026-12-07', 'bench-press', 3), // 3 days ago
  ], EXERCISES, '2026-12-10');
  assert.deepStrictEqual(recent.triceps, { daysAgo: 0, shade: 1 });
  assert.strictEqual(recent.chest.daysAgo, 3);
  assert.ok(Math.abs(recent.chest.shade - 4 / 7) < 1e-9);
  assert.ok(Math.abs(recent.shoulders.shade - 2 / 7) < 1e-9); // secondary: half
});

test('recentMuscles: a week old, unticked or in the future is not shown', () => {
  const unticked = muscleWorkout('2026-12-10', 'calf-raise', 0, 3);
  const recent = logic.recentMuscles([
    unticked,
    muscleWorkout('2026-12-03', 'lateral-raise', 3),
    muscleWorkout('2026-12-12', 'plank', 3),
  ], EXERCISES, '2026-12-10');
  assert.deepStrictEqual(recent, {});
});

test('daysAgoText', () => {
  assert.strictEqual(logic.daysAgoText(0), 'Today');
  assert.strictEqual(logic.daysAgoText(1), 'Yesterday');
  assert.strictEqual(logic.daysAgoText(4), '4 days ago');
});

// ---------- Personal records and plates ----------

// A finished workout with one exercise and the given sets ([kg, reps], all ticked).
function liftDay(id, date, sets, exerciseId = 'bench-press') {
  return {
    id, routineId: 'r1', routineName: 'Push day', date, startedAt: date + 'T10:00:00.000Z', finishedAt: date + 'T11:00:00.000Z',
    exercises: [{ exerciseId, name: 'Bench press', restSec: 120, sets: sets.map(([kg, reps]) => ({ targetReps: reps, weightKg: kg, reps, done: true })) }],
  };
}

test('estimatedMax uses Epley for 1 to 12 reps only', () => {
  assert.strictEqual(logic.estimatedMax(100, 1), 100);
  assert.strictEqual(logic.estimatedMax(60, 10), 80);
  assert.strictEqual(logic.estimatedMax(60, 13), 0);
  assert.strictEqual(logic.estimatedMax(0, 5), 0);
});

test('newRecords: the first time is not a record', () => {
  assert.deepStrictEqual(logic.newRecords(liftDay('w1', '2026-12-01', [[60, 8]]), []), []);
});

test('newRecords: a heavier set is a weight record', () => {
  const before = [liftDay('w1', '2026-12-01', [[60, 8], [60, 8]])];
  const records = logic.newRecords(liftDay('w2', '2026-12-03', [[62.5, 6]]), before);
  assert.strictEqual(records.length, 1);
  assert.strictEqual(records[0].kind, 'weight');
  assert.strictEqual(logic.recordText(records[0], 'kg'), 'Bench press: 62.5 kg, your heaviest yet (was 60 kg)');
});

test('newRecords: more reps at a lighter weight can be a strength record', () => {
  const before = [liftDay('w1', '2026-12-01', [[65, 3]])]; // about 71.5 kg for one
  const records = logic.newRecords(liftDay('w2', '2026-12-03', [[60, 10]]), before); // about 80 kg for one
  assert.strictEqual(records.length, 1);
  assert.strictEqual(records[0].kind, 'strength');
  assert.strictEqual(logic.recordText(records[0], 'kg'), 'Bench press: 60 kg × 10, your strongest set yet (was 65 kg × 3)');
});

test('newRecords: matching your best is not a record, and unticked sets do not count', () => {
  const before = [liftDay('w1', '2026-12-01', [[60, 8]])];
  const same = liftDay('w2', '2026-12-03', [[60, 8]]);
  same.exercises[0].sets.push({ targetReps: 8, weightKg: 100, reps: 8, done: false });
  assert.deepStrictEqual(logic.newRecords(same, before), []);
});

test('recordsByWorkout counts records in date order', () => {
  const workouts = [
    liftDay('w3', '2026-12-05', [[65, 5]]),
    liftDay('w1', '2026-12-01', [[60, 5]]),
    liftDay('w2', '2026-12-03', [[62.5, 5]]),
  ];
  assert.deepStrictEqual(logic.recordsByWorkout(workouts), { w2: 1, w3: 1 });
});

test('platesPerSide: bar, then the biggest plates that fit', () => {
  assert.deepStrictEqual(logic.platesPerSide(82.5, 'kg'), { bar: 20, perSide: [25, 5, 1.25], leftover: 0 });
  assert.deepStrictEqual(logic.platesPerSide(20, 'kg'), { bar: 20, perSide: [], leftover: 0 });
  assert.deepStrictEqual(logic.platesPerSide(225, 'lb'), { bar: 45, perSide: [45, 45], leftover: 0 });
  assert.strictEqual(logic.platesPerSide(15, 'kg'), null);
});

test('platesPerSide: says what is left over when plates cannot make it', () => {
  assert.deepStrictEqual(logic.platesPerSide(21, 'kg'), { bar: 20, perSide: [], leftover: 1 });
});


test('longDate writes the day out the same everywhere', () => {
  assert.strictEqual(logic.longDate('2026-12-11'), 'Friday, Dec 11, 2026');
  assert.strictEqual(logic.longDate('2027-01-01'), 'Friday, Jan 1, 2027');
});

test('workoutMinutes ignores missing, backwards and forgotten workouts', () => {
  assert.strictEqual(logic.workoutMinutes({ startedAt: '2026-12-11T10:00:00Z', finishedAt: '2026-12-11T10:52:20Z' }), 52);
  assert.strictEqual(logic.workoutMinutes({ startedAt: '2026-12-11T10:00:00Z', finishedAt: null }), null);
  assert.strictEqual(logic.workoutMinutes({ startedAt: '2026-12-11T10:00:00Z', finishedAt: '2026-12-11T09:00:00Z' }), null);
  assert.strictEqual(logic.workoutMinutes({ startedAt: '2026-12-11T10:00:00Z', finishedAt: '2026-12-11T19:00:00Z' }), null);
});

test('shareCardData: stats, best set per exercise and records', () => {
  const set = (weightKg, reps, done = true) => ({ weightKg, reps, targetReps: reps, done });
  const before = { id: 'a', routineName: 'Push', date: '2026-12-04', startedAt: '2026-12-04T10:00:00Z', exercises: [
    { exerciseId: 'bench', name: 'Bench press', sets: [set(60, 8)] },
  ] };
  const today = { id: 'b', routineName: 'Push', date: '2026-12-11', startedAt: '2026-12-11T10:00:00Z', finishedAt: '2026-12-11T10:45:00Z', exercises: [
    { exerciseId: 'bench', name: 'Bench press', sets: [set(62.5, 5), set(60, 8), set(70, 1, false)] },
    { exerciseId: 'dips', name: 'Dips', sets: [set(0, 10), set(0, 12)] },
    { exerciseId: 'fly', name: 'Cable fly', sets: [set(10, 12, false)] },
  ] };
  const card = logic.shareCardData(today, [before], 'kg');
  assert.strictEqual(card.title, 'Push');
  assert.strictEqual(card.date, 'Friday, Dec 11, 2026');
  assert.deepStrictEqual(card.stats, [
    { label: 'Sets', value: '4' },
    { label: 'Moved', value: '793 kg' },
    { label: 'Time', value: '45 min' },
  ]);
  assert.deepStrictEqual(card.lines, [
    { name: 'Bench press', best: '62.5 kg × 5  (2 sets)', record: true },
    { name: 'Dips', best: '12 reps  (2 sets)', record: false },
  ]);
  assert.strictEqual(card.more, 0);
  assert.strictEqual(card.recordCount, 1);
});

test('shareCardData: bodyweight only has no Moved, and long workouts say how many more', () => {
  const exercises = [1, 2, 3, 4, 5, 6, 7].map((n) => ({ exerciseId: 'e' + n, name: 'Move ' + n, sets: [{ weightKg: 0, reps: 10, done: true }] }));
  const card = logic.shareCardData({ routineName: 'Home', date: '2026-12-11', exercises }, [], 'lb');
  assert.deepStrictEqual(card.stats, [{ label: 'Sets', value: '7' }]);
  assert.strictEqual(card.lines.length, 5);
  assert.strictEqual(card.more, 2);
});

// ---------- Road to a goal lift ----------

function benchDay(date, weightKg, reps) {
  return { date, exercises: [{ exerciseId: 'bench', name: 'Bench press', sets: [{ weightKg, reps, done: true }] }] };
}

test('goalProjection: a steady climb gives a date', () => {
  // 1 rep sets so the estimated max equals the weight: +2.5 kg a week.
  const workouts = [benchDay('2026-11-13', 60, 1), benchDay('2026-11-20', 62.5, 1), benchDay('2026-11-27', 65, 1), benchDay('2026-12-04', 67.5, 1), benchDay('2026-12-11', 70, 1)];
  const p = logic.goalProjection(workouts, 'bench', 80, '2026-12-11');
  assert.strictEqual(p.status, 'on-track');
  assert.strictEqual(p.days, 28); // 10 kg to go at 2.5 kg a week
  assert.strictEqual(p.date, '2027-01-08');
  assert.ok(Math.abs(p.perWeekKg - 2.5) < 0.001);
  assert.strictEqual(logic.goalText(p, 80, 'kg'), 'At this pace, around Friday, Jan 8, 2027 (in about 4 weeks). You gain about 2.5 kg a week. It is a rough guess.');
});

test('goalProjection: already there, too little data, flat and far', () => {
  const climb = [benchDay('2026-11-27', 60, 1), benchDay('2026-12-04', 60.5, 1), benchDay('2026-12-11', 61, 1)];
  assert.strictEqual(logic.goalProjection(climb, 'bench', 60, '2026-12-11').status, 'reached');
  assert.strictEqual(logic.goalProjection(climb.slice(0, 2), 'bench', 100, '2026-12-11').status, 'need-more');
  assert.strictEqual(logic.goalProjection(climb, 'bench', 200, '2026-12-11').status, 'far');
  const flat = [benchDay('2026-11-27', 60, 1), benchDay('2026-12-04', 60, 1), benchDay('2026-12-11', 60, 1)];
  assert.strictEqual(logic.goalProjection(flat, 'bench', 100, '2026-12-11').status, 'flat');
  // Three days in one week are not enough spread to guess.
  const bunched = [benchDay('2026-12-07', 60, 1), benchDay('2026-12-09', 62, 1), benchDay('2026-12-11', 64, 1)];
  assert.strictEqual(logic.goalProjection(bunched, 'bench', 100, '2026-12-11').status, 'need-more');
});

test('goalProjection: logged often but only bodyweight or 13+ rep sets says why there is no date', () => {
  // Bug: these sets never count toward the estimated max, so the old text
  // asked for 3 days over 2 weeks even though that already happened.
  const bodyweight = [benchDay('2026-11-27', 0, 10), benchDay('2026-12-04', 0, 12), benchDay('2026-12-11', 0, 15)];
  const p = logic.goalProjection(bodyweight, 'bench', 100, '2026-12-11');
  assert.strictEqual(p.status, 'need-more');
  assert.strictEqual(p.noWeightedSets, true);
  assert.strictEqual(logic.goalText(p, 100, 'kg'), 'No date yet: a date needs sets with a weight and 12 reps or fewer.');
  const highReps = [benchDay('2026-11-27', 40, 15), benchDay('2026-12-04', 40, 20), benchDay('2026-12-11', 40, 20)];
  assert.strictEqual(logic.goalProjection(highReps, 'bench', 100, '2026-12-11').noWeightedSets, true);
  // Truly too few days keeps the old text.
  const few = logic.goalProjection(bodyweight.slice(0, 2), 'bench', 100, '2026-12-11');
  assert.strictEqual(few.noWeightedSets, false);
  assert.strictEqual(logic.goalText(few, 100, 'kg'), 'Log this lift on 3 days over at least 2 weeks and a date shows up here.');
});

test('goalProjection: a climb too small to show (under 0.05 kg a week) counts as flat', () => {
  // +0.04 kg a week: the card would say "You gain about 0 kg a week" next to a date.
  const tiny = [benchDay('2026-11-27', 100, 1), benchDay('2026-12-04', 100.04, 1), benchDay('2026-12-11', 100.08, 1)];
  assert.strictEqual(logic.goalProjection(tiny, 'bench', 101, '2026-12-11').status, 'flat');
});

test('goalText: the flat message names the real span, not always 8 weeks', () => {
  // Data starts 3 weeks before today, so the card should say 3 weeks.
  const flat = [benchDay('2026-11-20', 60, 1), benchDay('2026-11-27', 60, 1), benchDay('2026-12-04', 60, 1), benchDay('2026-12-11', 60, 1)];
  const p = logic.goalProjection(flat, 'bench', 100, '2026-12-11');
  assert.strictEqual(logic.goalText(p, 100, 'kg'), 'Not climbing over the last 3 weeks (your estimated best is 60 kg), so no date yet. A plateau is normal.');
});

test('strengthHistory: keeps the strongest set per day', () => {
  const day = { date: '2026-12-11', exercises: [{ exerciseId: 'bench', sets: [{ weightKg: 60, reps: 10, done: true }, { weightKg: 65, reps: 3, done: true }, { weightKg: 90, reps: 1, done: false }] }] };
  const history = logic.strengthHistory([day], 'bench');
  assert.strictEqual(history.length, 1);
  assert.ok(Math.abs(history[0].maxKg - 80) < 0.001); // 60 × (1 + 10/30) = 80 beats 65 × 1.1 = 71.5; the unticked 90 doesn't count
});

test('reading cards: each one is short and links to its source', () => {
  const { READING_CARDS } = require('./data/reading-cards.js');
  assert.ok(READING_CARDS.length >= 30);
  const titles = new Set();
  READING_CARDS.forEach((card) => {
    assert.ok(['training', 'sleep', 'food'].includes(card.topic), card.title);
    assert.ok(card.text.length > 0 && card.text.length <= 280, card.title);
    assert.ok(/^https:\/\//.test(card.source.url) && card.source.label, card.title);
    assert.ok(!titles.has(card.title), 'two cards called ' + card.title);
    titles.add(card.title);
  });
});

test('cardForDay: same day, same card; next day, next card; wraps around', () => {
  const cards = ['a', 'b', 'c'];
  assert.strictEqual(logic.cardForDay(cards, '2026-01-01'), 'a');
  assert.strictEqual(logic.cardForDay(cards, '2026-01-02'), 'b');
  assert.strictEqual(logic.cardForDay(cards, '2026-01-04'), 'a');
  assert.strictEqual(logic.cardForDay(cards, '2025-12-31'), 'c'); // before the start date still works
  assert.strictEqual(logic.cardForDay([], '2026-01-01'), null);
});

// ---------- Bug hunt (Dec 2026) ----------
// Each of the first three tests failed before its fix (see LEARNING.md).

test('bug hunt: an untouched weight box keeps the saved kg (no fake record in lb)', () => {
  // 60 kg shows as "132.3" in lb. Ticking the set without touching the box
  // used to save 60.01 kg and call it "your heaviest yet (was 132.3 lb)".
  assert.strictEqual(logic.typedWeightToKg(132.3, 60, 'lb'), 60);
  assert.strictEqual(logic.typedWeightToKg(61.2, 61.235, 'kg'), 61.235); // 135 lb seen in kg
  assert.strictEqual(logic.typedWeightToKg(220.5, 100, 'lb'), 100); // a goal box works the same
  // A number you really changed is converted as usual.
  assert.strictEqual(logic.typedWeightToKg(135, 60, 'lb'), 61.235);
  assert.strictEqual(logic.typedWeightToKg(62.5, 60, 'kg'), 62.5);
  assert.strictEqual(logic.typedWeightToKg(0, 60, 'kg'), 0); // emptied box = bodyweight
  assert.strictEqual(logic.typedWeightToKg(40, 0, 'kg'), 40); // nothing saved yet
  const set = (kg) => ({ weightKg: kg, reps: 5, targetReps: 5, done: true });
  const day = (id, date, kg) => ({ id, date, startedAt: date + 'T10:00', routineName: 'x', exercises: [{ exerciseId: 'bench-press', name: 'Bench', sets: [set(kg)] }] });
  const before = day('a', '2026-12-01', 60);
  const again = day('b', '2026-12-03', logic.typedWeightToKg(132.3, 60, 'lb'));
  assert.deepStrictEqual(logic.newRecords(again, [before]), []);
});

test('bug hunt: freeName never gives two routines the same long name', () => {
  const long = 'A'.repeat(logic.LIMITS.nameLength);
  const mine = [{ name: long }];
  const first = logic.freeName(long, mine);
  mine.push({ name: first });
  const second = logic.freeName(long, mine);
  assert.notStrictEqual(second, first);
  assert.ok(second.endsWith(' (3)'));
  assert.ok(first.length <= logic.LIMITS.nameLength && second.length <= logic.LIMITS.nameLength);
});

test('bug hunt: a link with impossible numbers is refused', () => {
  const tamper = (value) => logic.routineFromHash('#routine=' + logic.toBase64Url(JSON.stringify(value)));
  const exercise = (restSec, sets) => ({ name: 'X', exerciseId: 'x', muscle: 'm', restSec, sets });
  assert.ok(tamper({ name: 'Neg rest', exercises: [exercise(-30, [{ reps: 8 }])] }).error);
  assert.ok(tamper({ name: 'Long rest', exercises: [exercise(601, [{ reps: 8 }])] }).error);
  assert.ok(tamper({ name: 'Neg reps', exercises: [exercise(60, [{ reps: -5 }])] }).error);
  assert.ok(tamper({ name: 'Half rep', exercises: [exercise(60, [{ reps: 2.5 }])] }).error);
  assert.ok(tamper({ name: 'Huge reps', exercises: [exercise(60, [{ reps: 1e9 }])] }).error);
  assert.ok(tamper({ name: 'Zero reps', exercises: [exercise(60, [{ reps: 0 }])] }).error);
  assert.ok(tamper({ name: 'No sets', exercises: [exercise(60, [])] }).error);
  // The limits themselves are fine: rest 0 and 600, reps 1 and 100.
  assert.ok(tamper({ name: 'Edges', exercises: [exercise(0, [{ reps: 1 }]), exercise(600, [{ reps: 100 }])] }).routine);
});

test('parseWeight: edge cases of typed weights', () => {
  assert.strictEqual(logic.parseWeight('   '), 0); // empty = bodyweight
  assert.strictEqual(logic.parseWeight(' 62,5 '), 62.5);
  assert.strictEqual(logic.parseWeight('1000'), 1000);
  assert.strictEqual(logic.parseWeight('1000.5'), null);
  assert.strictEqual(logic.parseWeight('-5'), null);
  assert.strictEqual(logic.parseWeight('.5'), null);
  assert.strictEqual(logic.parseWeight('5 kg'), null);
  assert.strictEqual(logic.parseWeight('NaN'), null);
});

test('units: lb plates survive the trip to kg and back', () => {
  [45, 95, 102.5, 135, 225, 315].forEach((lb) => {
    assert.strictEqual(logic.formatWeight(logic.unitToKg(lb, 'lb'), 'lb'), lb + ' lb');
  });
  [20, 22.5, 61.5, 100].forEach((kg) => {
    assert.strictEqual(logic.formatWeight(logic.unitToKg(kg, 'kg'), 'kg'), kg + ' kg');
  });
});

test('dates: day counts are right across DST changes, month ends and Feb 29', () => {
  assert.strictEqual(logic.daysBefore('2026-03-07', '2026-03-09'), 2); // clocks jump forward Mar 8
  assert.strictEqual(logic.daysBefore('2026-10-31', '2026-11-02'), 2); // clocks fall back Nov 1
  assert.strictEqual(logic.daysBefore('2028-02-28', '2028-03-01'), 2); // 2028 has a Feb 29
  assert.strictEqual(logic.daysBefore('2026-02-28', '2026-03-01'), 1);
  assert.strictEqual(logic.friendlyDate('2026-12-31', '2027-01-01'), 'Yesterday');
  assert.strictEqual(logic.friendlyDate('2028-02-29', '2028-03-01'), 'Yesterday');
  assert.strictEqual(logic.friendlyDate('2025-12-30', '2026-01-01'), 'Dec 30, 2025');
  assert.strictEqual(logic.longDate('2028-02-29'), 'Tuesday, Feb 29, 2028');
  // A late-evening Date is still that day (local time, not UTC).
  assert.strictEqual(logic.localDateString(new Date(2026, 11, 31, 23, 30)), '2026-12-31');
  assert.strictEqual(logic.localDateString(new Date(2026, 0, 1, 0, 5)), '2026-01-01');
});

test('weekly muscle sets: today and the 6 days before, nothing older or in the future', () => {
  const day = (id, date) => makeWorkout(id, date, 'bench-press', [[60, 8, true]]);
  const sets = logic.weeklyMuscleSets([
    day('a', '2026-12-10'), // 6 days ago: counts
    day('b', '2026-12-09'), // 7 days ago: too old
    day('c', '2026-12-17'), // tomorrow (clock was wrong): skipped
  ], EXERCISES, '2026-12-16');
  const bench = EXERCISES.find((e) => e.id === 'bench-press');
  bench.primary.forEach((muscle) => assert.strictEqual(sets[muscle], 1, muscle));
});

test('sortNewestFirst: same day goes by finish time, missing finish time last, list not changed', () => {
  const list = [
    { id: 'a', date: '2026-12-01', finishedAt: '2026-12-01T09:00:00Z' },
    { id: 'b', date: '2026-12-02', finishedAt: null },
    { id: 'c', date: '2026-12-01', finishedAt: '2026-12-01T18:00:00Z' },
    { id: 'd', date: '2026-12-01' },
  ];
  assert.deepStrictEqual(logic.sortNewestFirst(list).map((w) => w.id), ['b', 'c', 'a', 'd']);
  assert.deepStrictEqual(list.map((w) => w.id), ['a', 'b', 'c', 'd']);
  assert.deepStrictEqual(logic.sortNewestFirst([]), []);
});

test('cleanSettings: anything but "lb" is kg (old or broken settings)', () => {
  assert.deepStrictEqual(logic.cleanSettings({ unit: 'lb' }), { unit: 'lb' });
  assert.deepStrictEqual(logic.cleanSettings({ unit: 'LB' }), { unit: 'kg' });
  assert.deepStrictEqual(logic.cleanSettings({}), { unit: 'kg' });
  assert.deepStrictEqual(logic.cleanSettings(null), { unit: 'kg' });
});

test('isValidWorkout: older saved workouts without a done flag or a date are left out', () => {
  const good = makeWorkout('w1', '2026-12-01', 'bench-press', [[60, 8, true]]);
  assert.strictEqual(logic.isValidWorkout(good), true);
  const noDone = JSON.parse(JSON.stringify(good));
  delete noDone.exercises[0].sets[0].done;
  assert.strictEqual(logic.isValidWorkout(noDone), false);
  assert.strictEqual(logic.isValidWorkout({ ...good, date: '2026-12-1' }), false);
  const nanWeight = JSON.parse(JSON.stringify(good));
  nanWeight.exercises[0].sets[0].weightKg = null; // JSON turns NaN into null
  assert.strictEqual(logic.isValidWorkout(nanWeight), false);
});

test('sync diff: unsafe ids never go up, and a removed one is deleted once', () => {
  const snapshot = logic.snapshotOf([{ id: 'r1', name: 'A' }, { id: 'bad id!', name: 'B' }]);
  assert.deepStrictEqual(Object.keys(snapshot), ['r1']);
  const diff = logic.diffById(snapshot, [{ id: 'bad id!', name: 'B2' }, { id: 'r2', name: 'C' }]);
  assert.deepStrictEqual(diff.upserts.map((item) => item.id), ['r2']);
  assert.deepStrictEqual(diff.deleteIds, ['r1']);
  assert.deepStrictEqual(logic.diffById({}, []), { upserts: [], deleteIds: [] });
});

testAsync('deleteRows sends 100 ids at a time, upsertRows sends { user_id, id, data }', async () => {
  const fetchFn = fakeFetch({ status: 204 });
  const api = cloud.makeCloud(GOOD_CONFIG, fetchFn);
  const ids = Array.from({ length: 230 }, (_, i) => 'w' + i);
  assert.strictEqual((await api.deleteRows('workout_logs', ids, 'tok')).ok, true);
  assert.strictEqual(fetchFn.calls.length, 3);
  const counts = fetchFn.calls.map((call) => decodeURIComponent(call.url).split('in.(')[1].split(',').length);
  assert.deepStrictEqual(counts, [100, 100, 30]);
  assert.ok(fetchFn.calls.every((call) => call.options.method === 'DELETE'));
  const routine = sampleRoutine();
  await api.upsertRows('workout_routines', USER_ID, [routine], 'tok');
  assert.deepStrictEqual(fetchFn.calls[3].body, [{ user_id: USER_ID, id: 'r1', data: routine }]);
  assert.strictEqual((await api.upsertRows('workout_routines', USER_ID, [], 'tok')).ok, true);
  assert.strictEqual(fetchFn.calls.length, 4, 'an empty upsert sends nothing');
  assert.strictEqual((await api.deleteRows('not_a_table', ids, 'tok')).ok, false);
});

// ---------- Bug hunt 2: the screens (Dec 2026) ----------

test('bug hunt 2: a routine saved during a pull is kept on top of the server list', () => {
  // What the device had after the last push (the server agreed with it).
  const a = { id: 'a', name: 'A' };
  const b = { id: 'b', name: 'B' };
  const snapshot = logic.snapshotOf([a, b]);
  // While the pull waited: a new routine, B renamed, A deleted.
  const fresh = { id: 'n', name: 'New' };
  const renamedB = { id: 'b', name: 'B2' };
  const pending = logic.diffById(snapshot, [renamedB, fresh]);
  // The server's list (another phone added "c" meanwhile).
  const c = { id: 'c', name: 'C' };
  const merged = logic.withPendingChanges([a, b, c], pending);
  assert.deepStrictEqual(merged, [renamedB, c, fresh]);
  // Nothing pending: the server's list is used exactly (what a normal pull did before).
  assert.deepStrictEqual(logic.withPendingChanges([a, c], { upserts: [], deleteIds: [] }), [a, c]);
  // And the next push sends exactly the pending changes.
  const again = logic.diffById(logic.snapshotOf([a, b, c]), merged);
  assert.deepStrictEqual(again.upserts.map((item) => item.id), ['b', 'n']);
  assert.deepStrictEqual(again.deleteIds, ['a']);
});

test('bug hunt 2: an old community answer is dropped once a newer request started', () => {
  const loads = logic.makeLatestTracker();
  const top = loads.start(); // press Top
  const fresh = loads.start(); // then New, before Top answered
  assert.strictEqual(loads.isLatest(top), false, 'the slow Top answer must not draw the list');
  assert.strictEqual(loads.isLatest(fresh), true);
  // Two trackers don't share tickets.
  const other = logic.makeLatestTracker();
  assert.strictEqual(other.isLatest(other.start()), true);
  assert.strictEqual(loads.isLatest(fresh), true);
});

// ---------- Bug hunt 3: data and time ----------

// 32 letters, then an emoji (2 JavaScript characters), then more: a 40-character name
// where a cut at 33 lands between the emoji's two halves.
const EMOJI_NAME = 'Leg day for the long weekend ok \u{1F4AA}xxxxxx'.slice(0, 40);

test('bug hunt 3: "(copy)" and "(2)" never cut an emoji in half', () => {
  const loneHalf = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])/;
  assert.strictEqual(EMOJI_NAME.length, 40);
  const copy = logic.copyName(EMOJI_NAME);
  assert.ok(!loneHalf.test(copy), 'half an emoji in: ' + JSON.stringify(copy));
  assert.ok(copy.length <= 40);
  const numbered = logic.freeName(EMOJI_NAME, [{ name: EMOJI_NAME }]);
  assert.ok(!loneHalf.test(numbered), 'half an emoji in: ' + JSON.stringify(numbered));
  assert.ok(numbered.length <= 40);
});

test('bug hunt 3: a copied routine keeps its exact name through a share link', () => {
  const copy = logic.forkRoutine({ ...sampleRoutine(), name: EMOJI_NAME }, 'r2', '2026-12-19T10:00:00.000Z');
  const back = logic.routineFromHash('#' + logic.routineToLink(copy, BASE).split('#')[1]);
  assert.strictEqual(back.routine.name, copy.name);
});

test('bug hunt 3: export then import gives back routines, workouts and settings unchanged', () => {
  const routines = [sampleRoutine(), logic.forkRoutine(sampleRoutine(), 'r2', '2026-12-02T10:00:00.000Z')];
  const workout = logic.startWorkout(routines[0], [], 'w1', '2026-12-03', '2026-12-03T10:00:00.000Z');
  workout.exercises[0].sets[0] = { ...workout.exercises[0].sets[0], weightKg: 61.235, done: true };
  workout.finishedAt = '2026-12-03T11:00:00.000Z';
  const file = JSON.stringify(logic.makeBackup({ routines, workouts: [workout], settings: { unit: 'lb' } }, 'x'));
  const back = logic.readBackup(file);
  assert.deepStrictEqual(back.routines, routines);
  assert.deepStrictEqual(back.workouts, [workout]);
  assert.deepStrictEqual(back.settings, { unit: 'lb' });
  assert.strictEqual(back.skipped, 0);
});

test('bug hunt 3: an old workout with no targetReps or times still loads and gives no hint', () => {
  const old = {
    id: 'w-old', routineName: 'Push day', date: '2026-06-01',
    exercises: [{ exerciseId: 'bench-press', name: 'Bench press', sets: [{ weightKg: 50, reps: 8, done: true }] }],
  };
  assert.strictEqual(logic.isValidWorkout(old), true);
  assert.strictEqual(logic.progressionHint([old, { ...old, id: 'w-old2', date: '2026-06-03' }], 'bench-press', 'kg'), null);
  assert.strictEqual(logic.workoutMinutes(old), null); // no "NaN min" on the share card
});

test('bug hunt 3: a year of workouts (about 5,000 sets) fits in a backup and records count once', () => {
  const routine = sampleRoutine();
  const workouts = [];
  for (let i = 0; i < 200; i += 1) {
    const date = logic.addDaysTo('2026-01-01', Math.floor(i * 1.8));
    const w = logic.startWorkout(routine, [], 'w' + i, date, date + 'T10:00:00.000Z');
    // 5 sets x 5 exercises... here 5 sets per workout, all ticked, the bar going up 0.5 kg each time.
    w.exercises.forEach((ex) => ex.sets.forEach((set) => { set.weightKg = 40 + i * 0.5; set.done = true; }));
    workouts.push(w);
  }
  const text = JSON.stringify(logic.makeBackup({ routines: [routine], workouts, settings: { unit: 'kg' } }, 'x'));
  assert.ok(text.length < 1024 * 1024, 'a year of workouts is under 1 MB: ' + text.length);
  assert.strictEqual(logic.readBackup(text).workouts.length, 200);
  // Every workout after the first lifts more, so each sets one record per exercise (2).
  const records = logic.recordsByWorkout(workouts);
  assert.strictEqual(records.w0, undefined); // the first time is never a record
  assert.strictEqual(Object.keys(records).length, 199);
  assert.ok(Object.values(records).every((count) => count === 2));
});

test('bug hunt 3: an empty account gives zeros and empty lists, never NaN', () => {
  assert.deepStrictEqual(logic.weeklyMuscleSets([], EXERCISES, '2026-12-19'), {});
  assert.deepStrictEqual(logic.recentMuscles([], EXERCISES, '2026-12-19'), {});
  assert.deepStrictEqual(logic.loggedExercises([]), []);
  assert.deepStrictEqual(logic.recordsByWorkout([]), {});
  assert.strictEqual(logic.setsDonePercent(0, 0), 0);
  assert.strictEqual(logic.lastTimeFor([], 'bench-press'), null);
});

test('bug hunt 3: the muscle week rolls forward with the date (why the page redraws at midnight)', () => {
  const routine = sampleRoutine();
  const w = logic.startWorkout(routine, [], 'w1', '2026-12-12', '2026-12-12T10:00:00.000Z');
  w.exercises[0].sets.forEach((set) => { set.done = true; });
  // Dec 18: Dec 12 is 6 days ago, still in the week. Dec 19: 7 days ago, out.
  assert.ok(logic.weeklyMuscleSets([w], EXERCISES, '2026-12-18').chest > 0);
  assert.strictEqual(logic.weeklyMuscleSets([w], EXERCISES, '2026-12-19').chest, undefined);
});

// ---------- Bug hunt 4: fuzzing (Dec 2026) ----------
// "Fuzzing" = throwing thousands of random or broken inputs at a function to
// see if it crashes. mulberry32 is a tiny "seeded" random generator: the same
// seed always gives the same numbers, so a failure can be repeated exactly.
function mulberry32(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const FUZZ_PIECES = ['', '0', '1', '60', '62', '.', ',', '-', '+', ' ', 'e', '1e3', 'Infinity', 'NaN', '"', '{', '}',
  '[', ']', ':', '=', '#routine=', 'é', '😀', '\uD83D', '\u0000', '\u202e', '%', '_'];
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
// Makes a routine link straight from any data, like someone editing a link by hand.
function linkFor(data) {
  return '#routine=' + Buffer.from(JSON.stringify(data)).toString('base64url');
}

test('bug hunt 4: a routine link whose muscle is not text gets an empty muscle', () => {
  // The smallest input the fuzzer found. In the page, the muscle is shown with
  // String(muscle), and String() of {"toString":1} throws: the editor crashed.
  // Imported routines may have no muscle at all, so the link must still work:
  // anything that isn't text becomes '' (like routineFromPost).
  const exercise = { exerciseId: 'bench-press', name: 'Bench press', restSec: 60, sets: [{ reps: 8 }] };
  for (const muscle of [{ toString: 1 }, ['Chest'], 5, null, undefined]) {
    const result = logic.routineFromHash(linkFor({ name: 'Push', exercises: [{ ...exercise, muscle }] }));
    assert.ok(result.routine, JSON.stringify(muscle));
    assert.strictEqual(result.routine.exercises[0].muscle, '');
  }
  const ok = logic.routineFromHash(linkFor({ name: 'Push', exercises: [{ ...exercise, muscle: 'Chest' }] }));
  assert.strictEqual(ok.routine.exercises[0].muscle, 'Chest');
});

test('bug hunt 4: importing a backup that lists the same id twice adds it once', () => {
  // Two routines with the same id would make Edit and Delete act on the wrong one.
  const text = JSON.stringify({ app: 'rep-book', version: 1, routines: [sampleRoutine(), { ...sampleRoutine(), name: 'Copy' }], workouts: [] });
  const merged = logic.mergeById([], logic.readBackup(text).routines);
  assert.strictEqual(merged.added, 1);
  assert.deepStrictEqual(merged.list.map((r) => r.name), ['Push day']); // the first one wins
});

test('bug hunt 4 (fuzz): weights and routine links never crash, and what comes out is valid', () => {
  const random = mulberry32(2026);
  for (let i = 0; i < 2000; i += 1) {
    const text = fuzzText(random, 10);
    const weight = logic.parseWeight(text);
    assert.ok(weight === null || (Number.isFinite(weight) && weight >= 0 && weight <= 1000), JSON.stringify(text));
    for (const hash of ['#routine=' + text, linkFor(text), text]) {
      const result = logic.routineFromHash(hash);
      assert.ok(result === null || typeof result.error === 'string' || logic.isValidRoutine({ ...result.routine, id: 'x' }));
    }
    assert.strictEqual(typeof logic.readBackup(text).ok, 'boolean');
  }
});

test('bug hunt 4: a routine sent by link comes back exactly the same', () => {
  // decode(encode(x)) === x, with accents and emoji in every name.
  const routine = sampleRoutine();
  routine.name = 'Épaules 😀 façade';
  routine.exercises[0].name = 'Développé couché ✓';
  const back = logic.routineFromHash('#' + logic.routineToLink(routine, 'https://x/').split('#')[1]).routine;
  assert.deepStrictEqual(back, logic.publicRoutine(routine));
});

test('bug hunt 4: a very long weight or link is handled fast (no regex that gets stuck)', () => {
  for (const input of ['1'.repeat(10000), '1.'.repeat(5000) + 'x', '9'.repeat(9999) + '.x', '#routine=' + 'A'.repeat(10000)]) {
    const start = Date.now();
    logic.parseWeight(input);
    logic.routineFromHash(input);
    assert.ok(Date.now() - start < 50, input.slice(0, 10) + ' took ' + (Date.now() - start) + ' ms');
  }
});

// ---------- Accessibility pass 2: focus, announcements, which box is wrong ----------

test('neighbourAfterRemoval: next, else previous, else null', () => {
  assert.strictEqual(logic.neighbourAfterRemoval(['a', 'b', 'c'], 'b'), 'c');
  assert.strictEqual(logic.neighbourAfterRemoval(['a', 'b', 'c'], 'c'), 'b');
  assert.strictEqual(logic.neighbourAfterRemoval(['a'], 'a'), null);
  assert.strictEqual(logic.neighbourAfterRemoval(['a'], 'x'), null);
});

test('freshMessage: the same sentence twice is still a change', () => {
  assert.strictEqual(logic.freshMessage('', 'Copied.'), 'Copied.');
  assert.strictEqual(logic.freshMessage('Copied.', 'Copied.'), 'Copied.\u00a0');
  assert.strictEqual(logic.freshMessage('Copied.', ''), '');
});

test('attributeSelector: skips empty parts and escapes quotes', () => {
  assert.strictEqual(logic.attributeSelector([['data-post', 'p1'], ['data-action', 'vote'], ['name', null]]),
    '[data-post="p1"][data-action="vote"]');
  assert.strictEqual(logic.attributeSelector([['data-id', 'a"b\\c']]), '[data-id="a\\"b\\\\c"]');
  assert.strictEqual(logic.attributeSelector([]), '');
});

test('customExercise: a tidy name, and the same id however you type it', () => {
  assert.deepStrictEqual(logic.customExercise('  Leg   extension '), { id: 'custom-leg-extension', name: 'Leg extension', muscle: '' });
  assert.strictEqual(logic.customExercise('LEG-EXTENSION').id, 'custom-leg-extension');
  assert.strictEqual(logic.customExercise('Élévation').id, 'custom-elevation');
  // Letters that aren't a to z stay in the id, so two such names never share one.
  assert.notStrictEqual(logic.customExercise('スクワット').id, logic.customExercise('ベンチ').id);
  // Never longer than a routine name, and never ends in half an emoji.
  assert.strictEqual(logic.customExercise('a'.repeat(39) + '\u{1F4AA}').name, 'a'.repeat(39));
});

test('canAddCustom: any name that is not already in the list', () => {
  assert.strictEqual(logic.canAddCustom(EXERCISES, 'Chest press'), true); // finds others, but not this one
  assert.strictEqual(logic.canAddCustom(EXERCISES, 'leg press machine'), true);
  assert.strictEqual(logic.canAddCustom(EXERCISES, ' LEG  press '), false);
  assert.strictEqual(logic.canAddCustom(EXERCISES, 'push up'), false); // it is "Push-up"
  assert.strictEqual(logic.canAddCustom(EXERCISES, '  '), false);
});

test('a custom exercise survives links, posts, backups, history and the chart', () => {
  const custom = logic.customExercise('Leg extension');
  const routine = { ...sampleRoutine(), exercises: [logic.makeRoutineExercise(custom, 3, 10, 90)] };
  assert.strictEqual(logic.isValidRoutine(routine), true);
  assert.strictEqual(logic.routineProblem(routine), '');

  // Share link.
  const link = logic.routineToLink(routine, 'https://example.com/');
  assert.deepStrictEqual(logic.routineFromHash(link.slice(link.indexOf('#'))).routine.exercises, routine.exercises);

  // Community post, even with the longest name possible.
  const long = logic.makeRoutineExercise(logic.customExercise('각'.repeat(60)), 3, 10, 90);
  const post = logic.cleanPost({
    id: '11111111-1111-4111-8111-111111111111', user_id: '22222222-2222-4222-8222-222222222222',
    title: 'Legs', author_name: 'Sam', created_at: '2026-12-01T10:00:00Z',
    routine: logic.publicRoutine({ ...routine, exercises: [routine.exercises[0], long] }),
  });
  assert.deepStrictEqual(post.routine.exercises, [routine.exercises[0], long]);

  // Workout, then backup.
  const workout = logic.startWorkout(routine, [], 'w1', '2026-12-01', '2026-12-01T10:00:00.000Z');
  Object.assign(workout.exercises[0].sets[0], { weightKg: 40, done: true });
  assert.strictEqual(logic.isValidWorkout(workout), true);
  const backup = logic.readBackup(JSON.stringify(logic.makeBackup({ routines: [routine], workouts: [workout], settings: {} }, '2026-12-01T10:00:00.000Z')));
  assert.deepStrictEqual([backup.routines, backup.workouts, backup.skipped], [[routine], [workout], 0]);

  // Last time, the chart, and the muscle map (which skips it calmly).
  assert.strictEqual(logic.lastTimeFor([workout], custom.id).sets.length, 1);
  assert.deepStrictEqual(logic.loggedExercises([workout]), [{ exerciseId: custom.id, name: 'Leg extension' }]);
  assert.deepStrictEqual(logic.bestWeightHistory([workout], custom.id), [{ date: '2026-12-01', weightKg: 40 }]);
  assert.deepStrictEqual(logic.weeklyMuscleSets([workout], EXERCISES, '2026-12-01'), {});
  assert.deepStrictEqual(logic.recentMuscles([workout], EXERCISES, '2026-12-01'), {});
});

test('carryWeight: later sets follow, unless ticked or given their own weight', () => {
  const sets = [60, 0, 0, 0, 50].map((weightKg) => ({ weightKg, reps: 10, done: false }));
  sets[2].done = true; // a bodyweight set you already did
  assert.deepStrictEqual(logic.carryWeight(sets, 0, 0), [1, 3]);
  assert.deepStrictEqual(sets.map((s) => s.weightKg), [60, 60, 0, 60, 50]);
  // Set 2 goes up: only the sets AFTER it follow, never set 1.
  sets[1].weightKg = 62.5;
  assert.deepStrictEqual(logic.carryWeight(sets, 1, 60), [3]);
  assert.deepStrictEqual(sets.map((s) => s.weightKg), [60, 62.5, 0, 62.5, 50]);
});

test('searchResultsText: short counts for a screen reader', () => {
  assert.strictEqual(logic.searchResultsText(0, 0), 'No exercise matches. You can add it as your own.');
  assert.strictEqual(logic.searchResultsText(1, 1), '1 exercise found.');
  assert.strictEqual(logic.searchResultsText(3, 3), '3 exercises found.');
  assert.strictEqual(logic.searchResultsText(20, 8), '20 exercises found, showing the first 8.');
});

test('the *Check functions name the box to fix and agree with *Problem', () => {
  assert.deepStrictEqual(logic.routineCheck({ name: '', exercises: [] }), { field: 'name', message: 'Give the routine a name.' });
  assert.strictEqual(logic.routineCheck({ name: 'Push', exercises: [] }).field, 'exercises');
  assert.strictEqual(logic.publishCheck({ title: '', author: 'x' }).field, 'title');
  assert.strictEqual(logic.publishCheck({ title: 'T', description: 'x'.repeat(999), author: 'x' }).field, 'description');
  assert.strictEqual(logic.publishCheck({ title: 'T', author: 'me@mail.com' }).field, 'author');
  assert.deepStrictEqual(logic.publishCheck({ title: 'T', author: 'Sam' }), { field: '', message: '' });
  assert.strictEqual(logic.commentCheck({ body: '', author: 'Sam' }).field, 'body');
  assert.strictEqual(logic.commentCheck({ body: 'Nice', author: '' }).field, 'author');
  for (const form of [{ title: '' }, { title: 'T', author: '' }, { title: 'T', author: 'Sam' }]) {
    assert.strictEqual(logic.publishProblem(form), logic.publishCheck(form).message);
  }
});

test('credentialsProblemField points at the box the message is about', () => {
  const cloudModule = require('./cloud.js');
  assert.strictEqual(cloudModule.credentialsProblemField('nope', 'longpassword', false), 'email');
  assert.strictEqual(cloudModule.credentialsProblemField('a@b.co', '', false), 'password');
  assert.strictEqual(cloudModule.credentialsProblemField('a@b.co', 'short', true), 'password');
  assert.strictEqual(cloudModule.credentialsProblemField('a@b.co', 'longpassword', true), null);
  assert.strictEqual(cloudModule.credentialsProblem('a@b.co', 'x'.repeat(80), false), 'That password is too long (72 characters max).');
});

// ---------- Fix a saved workout ----------

function loggedWorkout() {
  return { id: 'w1', routineName: 'Push', date: '2027-01-01', exercises: [
    { exerciseId: 'bench', name: 'Bench', restSec: 90, sets: [{ weightKg: 80, reps: 8, done: true }, { weightKg: 60, reps: 8, done: false }, { weightKg: 60, reps: 7, done: true }] },
  ] };
}

test('fixWorkout changes the sets and the date, and leaves the original alone', () => {
  const original = loggedWorkout();
  const rows = [{ exercise: 0, set: 0, weight: '60', reps: '9' }, { exercise: 0, set: 2, weight: '60', reps: '' }];
  const { workout } = logic.fixWorkout(original, rows, '2026-12-31', 'kg', '2027-01-02');
  assert.strictEqual(workout.date, '2026-12-31');
  assert.deepStrictEqual(workout.exercises[0].sets.map((s) => [s.weightKg, s.reps, s.done]), [[60, 9, true], [60, 8, false], [60, 7, false]]);
  assert.deepStrictEqual(original, loggedWorkout());
  assert.ok(logic.isValidWorkout(workout));
});

test('fixWorkout: an untouched weight in lb keeps its exact kg', () => {
  const original = loggedWorkout();
  const { workout } = logic.fixWorkout(original, [{ exercise: 0, set: 0, weight: '176.4', reps: '8' }], '2027-01-01', 'lb', '2027-01-02');
  assert.strictEqual(workout.exercises[0].sets[0].weightKg, 80);
});

test('fixWorkout refuses typos, a future date and an empty workout', () => {
  const fix = (rows, date = '2027-01-01') => logic.fixWorkout(loggedWorkout(), rows, date, 'kg', '2027-01-02');
  const good = { exercise: 0, set: 0, weight: '60', reps: '8' };
  assert.strictEqual(fix([good, { ...good, weight: 'abc' }]).row, 1);
  assert.match(fix([{ ...good, reps: '8.5' }]).message, /^Reps/);
  assert.strictEqual(fix([good], '2027-01-03').row, -1);
  assert.strictEqual(fix([good], '').row, -1);
  assert.match(fix([{ ...good, reps: ' ' }, { ...good, set: 2, reps: '' }]).message, /at least one set/);
});

test('isRealDate refuses dates that only look right', () => {
  assert.ok(logic.isRealDate('2028-02-29'));
  for (const bad of ['2026-02-29', '2026-13-45', '2026-1-1', '', 5, null]) assert.ok(!logic.isRealDate(bad), String(bad));
  assert.strictEqual(logic.fixWorkout(loggedWorkout(), [], '0026-12-31', 'kg', '2027-01-02').row, -1);
});

test('extraSet copies the last weight and target, not ticked', () => {
  const sets = [{ targetReps: 8, weightKg: 60, reps: 8, done: true }, { targetReps: 8, weightKg: 62.5, reps: 5, done: true }];
  assert.deepStrictEqual(logic.extraSet(sets), { targetReps: 8, weightKg: 62.5, reps: 8, done: false });
});

test('extraExercise starts from last time', () => {
  const done = loggedWorkout();
  const extra = logic.extraExercise({ id: 'bench', name: 'Bench', muscle: 'Chest' }, [done]);
  assert.strictEqual(extra.exerciseId, 'bench');
  assert.strictEqual(extra.sets.length, 3);
  assert.ok(extra.sets.every((set) => set.reps === 10 && !set.done && set.weightKg > 0));
  assert.ok(logic.isValidWorkout({ ...done, exercises: [extra] }));
});

// ---------- Food diary ----------

const YOGURT = { id: 'f1', name: 'Yogourt grec', portion: '3/4 cup', favourite: false, nutrients: { kcal: 120, protein: 18, calcium: 200 } };
const OATS = { id: 'f2', name: 'Oats', portion: '30 g', favourite: false, nutrients: { kcal: 110, fibre: 3, protein: 4, iron: 1.25 } };
const emptyFoodForm = { name: '', portion: '', kcal: '', fibre: '', protein: '', potassium: '', calcium: '', iron: '' };

test('readFoodForm: an empty box is left out, not saved as 0', () => {
  const result = logic.readFoodForm({ ...emptyFoodForm, name: ' Oats ', kcal: '110', iron: '1,25', fibre: '0', calcium: '0,125' });
  assert.deepStrictEqual(result.food, { name: 'Oats', portion: '1 portion', nutrients: { kcal: 110, fibre: 0, calcium: 0.125, iron: 1.25 } });
});

test('readFoodForm says which box is wrong', () => {
  assert.strictEqual(logic.readFoodForm({ ...emptyFoodForm, kcal: '10' }).field, 'name');
  assert.strictEqual(logic.readFoodForm({ ...emptyFoodForm, name: 'X' }).field, 'kcal');
  for (const bad of ['1,000', '12,500', 'abc', '-3', '1e9', '99999', '.']) {
    assert.strictEqual(logic.readFoodForm({ ...emptyFoodForm, name: 'X', iron: bad }).field, 'iron', bad);
  }
});

test('nutrientTotals multiplies by portions and counts foods that do not say', () => {
  const entries = [logic.makeEntry(YOGURT, 2, '2027-01-02', 'breakfast', 'e1'), logic.makeEntry(OATS, 0.5, '2027-01-02', 'breakfast', 'e2')];
  const totals = logic.nutrientTotals(entries);
  assert.deepStrictEqual(totals.kcal, { amount: 295, missing: 0 });
  assert.deepStrictEqual(totals.calcium, { amount: 400, missing: 1 });
  assert.deepStrictEqual(totals.potassium, { amount: 0, missing: 2 });
  assert.strictEqual(logic.nutrientText(totals.kcal, 'kcal'), '295 kcal');
  assert.strictEqual(logic.nutrientText(totals.calcium, 'mg'), '400+ mg');
  assert.strictEqual(logic.nutrientText(totals.iron, 'mg'), '0.6+ mg');
});

test('your own protein guide: kept if sensible, 56 g otherwise', () => {
  const protein = logic.NUTRIENTS.find((n) => n.id === 'protein');
  const iron = logic.NUTRIENTS.find((n) => n.id === 'iron');
  assert.deepStrictEqual(logic.cleanSettings({ unit: 'lb', proteinGuide: 110 }), { unit: 'lb', proteinGuide: 110 });
  for (const bad of [null, '110', 5, 401, 70.5, NaN]) assert.deepStrictEqual(logic.cleanSettings({ proteinGuide: bad }), { unit: 'kg' });
  assert.strictEqual(logic.guideFor(protein, { proteinGuide: 110 }), 110);
  assert.strictEqual(logic.guideFor(protein, {}), 56);
  assert.strictEqual(logic.guideFor(iron, { proteinGuide: 110 }), 18);
});

test('weekAverage counts only the days you logged', () => {
  const entries = [
    logic.makeEntry(OATS, 2, '2027-01-02', 'lunch', 'a'), logic.makeEntry(OATS, 1, '2027-01-02', 'supper', 'b'),
    logic.makeEntry(OATS, 1, '2026-12-27', 'lunch', 'c'),  // the 7th day back: in
    logic.makeEntry(OATS, 50, '2026-12-26', 'lunch', 'd'), // the 8th: out
    logic.makeEntry(OATS, 50, '2027-01-03', 'lunch', 'e'), // after: out
  ];
  const week = logic.weekAverage(entries, '2027-01-02');
  assert.strictEqual(week.days, 2);
  assert.strictEqual(week.totals.kcal.amount, 220); // (330 + 110) / 2
  assert.deepStrictEqual(logic.weekAverage([], '2027-01-02').totals.kcal, { amount: 0, missing: 0 });
});

test('previousMeal finds the same meal on the closest earlier day', () => {
  const line = (date, meal, id) => logic.makeEntry(OATS, 1, date, meal, id);
  const entries = [line('2026-12-30', 'lunch', 'a'), line('2026-12-28', 'lunch', 'b'), line('2026-12-30', 'lunch', 'c'), line('2027-01-01', 'supper', 'd'), line('2027-01-03', 'lunch', 'e')];
  assert.deepStrictEqual(logic.previousMeal(entries, '2027-01-02', 'lunch').map((e) => e.id), ['a', 'c']);
  assert.deepStrictEqual(logic.previousMeal(entries, '2026-12-28', 'lunch'), []);
});

test('copyToMeal: new ids, right day, portions multiplied, odd results refused', () => {
  const items = logic.recipeItems([logic.makeEntry(OATS, 1.5, '2027-01-01', 'lunch', 'old')]);
  assert.ok(!('id' in items[0]) && !('date' in items[0]) && !('meal' in items[0]));
  const [line] = logic.copyToMeal(items, 0.5, '2027-01-02', 'snack', () => 'new');
  assert.deepStrictEqual(line, { ...logic.makeEntry(OATS, 0.75, '2027-01-02', 'snack', 'new') });
  assert.strictEqual(logic.copyToMeal(items, 50, '2027-01-02', 'snack', () => 'x'), null); // 75 portions
  assert.strictEqual(logic.copyToMeal(items, 0.001, '2027-01-02', 'snack', () => 'x'), null); // too small
  const eighth = logic.recipeItems([logic.makeEntry(OATS, 0.125, '2027-01-01', 'lunch', 'old')]);
  assert.strictEqual(logic.copyToMeal(eighth, 1, '2027-01-02', 'lunch', () => 'x')[0].servings, 0.125); // a copy stays exact
});

test('recipes are checked when loaded', () => {
  const items = logic.recipeItems([logic.makeEntry(OATS, 1, '2027-01-01', 'lunch', 'e')]);
  const good = { id: 'm1', name: 'Porridge', items };
  const clean = logic.cleanFoodData({ recipes: [good, { ...good, items: [] }, { ...good, name: '' }, { ...good, items: [{ name: 'x' }] }] });
  assert.deepStrictEqual(clean.recipes, [good]);
  assert.strictEqual(clean.skipped, 3);
});

test('guidePercent fills up to the guide and then stays full', () => {
  assert.strictEqual(logic.guidePercent(0, 28), 0);
  assert.strictEqual(logic.guidePercent(14, 28), 50);
  assert.strictEqual(logic.guidePercent(90, 28), 100);
  // Calories are shown, but must never get a target.
  assert.deepStrictEqual(logic.NUTRIENTS.filter((n) => !n.guide).map((n) => n.id), ['kcal']);
});

test('a diary line keeps its own numbers when the food changes later', () => {
  const food = { ...OATS, nutrients: { ...OATS.nutrients } };
  const entry = logic.makeEntry(food, 1, '2027-01-02', 'lunch', 'e1');
  food.nutrients.kcal = 999;
  assert.strictEqual(entry.nutrients.kcal, 110);
});

test('searchFoods: favourites, then latest used, then by name; accents ignored', () => {
  const foods = [{ ...OATS, id: 'z', name: 'Zucchini' }, { ...OATS, id: 'a', name: 'Apple' }, OATS, YOGURT, { ...OATS, id: 's', name: 'Soy milk', favourite: true }];
  const entries = [logic.makeEntry(YOGURT, 1, '2027-01-02', 'lunch', 'e1'), logic.makeEntry(OATS, 1, '2027-01-02', 'lunch', 'e2')];
  assert.deepStrictEqual(logic.searchFoods(foods, entries, '').map((f) => f.id), ['s', 'f2', 'f1', 'a', 'z']);
  assert.deepStrictEqual(logic.searchFoods(foods, entries, 'GRÉC yog').map((f) => f.id), ['f1']);
});

test('food survives a backup round trip; broken items are left out and counted', () => {
  const entry = logic.makeEntry(OATS, 1.5, '2027-01-02', 'snack', 'e1');
  const food = { foods: [OATS, null, { ...OATS, nutrients: { kcal: 'lots' } }], entries: [entry, { ...entry, servings: 0 }, { ...entry, meal: 'brunch' }, { ...entry, date: 5 }] };
  const back = logic.readBackup(JSON.stringify(logic.makeBackup({ routines: [], workouts: [], settings: {}, food }, 'x')));
  assert.deepStrictEqual(back.food.foods, [OATS]);
  assert.deepStrictEqual(back.food.entries, [entry]);
  assert.strictEqual(back.skipped, 5);
  // A backup from before the diary still loads.
  assert.deepStrictEqual(logic.readBackup('{"app":"rep-book","version":1}').food.foods, []);
});

// Runs the async tests in order, then prints the total.
(async () => {
  for (const { name, fn } of asyncTests) {
    try {
      await fn();
      passed += 1;
    } catch (error) {
      failed += 1;
      console.log('FAIL: ' + name);
      console.log('   ' + error.message.split('\n').join('\n   '));
    }
  }
  console.log(passed + ' passed, ' + failed + ' failed');
  if (failed > 0) process.exit(1); // a non-zero exit code makes GitHub show a red X
})();
