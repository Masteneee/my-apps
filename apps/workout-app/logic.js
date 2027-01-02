// logic.js: pure functions only. They take inputs and return an output, and
// never touch the page or storage. That's what makes them easy to test.
// Weights are always stored in kilograms; the display unit is a setting.

function appName() {
  return 'Rep Book';
}

// ---------- Exercises ----------

// Lowercase and strip accents, so "Développé" matches "developpe" and
// "SQUAT" matches "squat". normalize('NFD') splits "é" into "e" + an accent
// mark, and the regex removes the accent marks.
function simplify(text) {
  return String(text).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
}

// Exercises that contain every word typed, in any order. We search the name,
// the muscle and the equipment together, so "row dumbbell" finds
// "One-arm dumbbell row" and "chest" finds every chest exercise.
// An empty search gives the whole list.
function searchExercises(exercises, query) {
  const words = simplify(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return exercises.slice();
  return exercises.filter((exercise) => {
    const haystack = simplify(exercise.name + ' ' + exercise.muscle + ' ' + exercise.equipment);
    return words.every((word) => haystack.includes(word));
  });
}

// ---------- Routines ----------
// A routine holds exercises, and each exercise holds sets:
// { id, name, createdAt, forkedFrom, exercises: [
//     { exerciseId, name, muscle, restSec, sets: [ { reps: 10 }, { reps: 10 } ] }
// ] }

const LIMITS = {
  nameLength: 40,
  maxSets: 10,
  maxReps: 100,
  maxRestSec: 600,
  maxExercises: 20,
};

// An exercise that isn't in data/exercises.js, made from what you typed in the
// search box. The id comes from the name, so typing "Leg extension" again next
// month gives the same id: "Last time", records and the chart keep working.
// "custom-" in front so it can never be mistaken for one of ours. No muscle:
// we can't know it, so these sets don't count on the muscle map.
function customExercise(text) {
  const name = cutText(text.trim().replace(/\s+/g, ' '), LIMITS.nameLength).trim();
  // normalize('NFC') puts split letters back together (simplify takes them apart).
  return { id: 'custom-' + simplify(name).normalize('NFC').replace(/[\s-]+/g, '-'), name, muscle: '' };
}

// Offer "Add" for this text? Not when the list already has exactly that name.
// Comparing ids ignores capitals, accents and hyphens ("push up" = "Push-up").
function canAddCustom(exercises, text) {
  const id = customExercise(text).id;
  return text.trim() !== '' && !exercises.some((ex) => customExercise(ex.name).id === id);
}

// Builds one routine exercise from a library exercise. The name is copied
// (not just the id) so the routine still reads right if the list changes.
function makeRoutineExercise(exercise, setCount, reps, restSec) {
  const sets = [];
  for (let i = 0; i < setCount; i += 1) sets.push({ reps });
  return {
    exerciseId: exercise.id,
    name: exercise.name,
    muscle: exercise.muscle,
    restSec,
    sets,
  };
}

// Sets "sets × reps" on an exercise, returning a NEW exercise object.
// We never change the original: app.js keeps the old one until Save.
function withSetsAndReps(routineExercise, setCount, reps) {
  const sets = [];
  for (let i = 0; i < setCount; i += 1) sets.push({ reps });
  return { ...routineExercise, sets };
}

// Reads a whole number from a text box. Returns null if it isn't one, or is
// outside [min, max]. "08" is fine, "8.5" and "abc" are not.
function parseWholeNumber(text, min, max) {
  const trimmed = String(text).trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const value = Number(trimmed);
  if (value < min || value > max) return null;
  return value;
}

// Checks a routine before saving. Returns '' when it's fine, or a short
// friendly sentence saying what to fix.
// The name of an exercise that is in the list twice, or ''. Not part of
// routineCheck: an old link from a friend with a double should still open.
function doubledExercise(exercises) {
  const double = exercises.find((ex, index) => exercises.findIndex((other) => other.exerciseId === ex.exerciseId) !== index);
  return double ? double.name : '';
}

function routineProblem(routine) {
  return routineCheck(routine).message;
}

// The same check, plus WHICH box is wrong ('name' or 'exercises'), so the page
// can mark that box and put the cursor in it. { field: '', message: '' } = fine.
function routineCheck(routine) {
  const name = String(routine.name || '').trim();
  if (name === '') return { field: 'name', message: 'Give the routine a name.' };
  if (name.length > LIMITS.nameLength) return { field: 'name', message: 'Keep the name under ' + LIMITS.nameLength + ' characters.' };
  if (!Array.isArray(routine.exercises) || routine.exercises.length === 0) return { field: 'exercises', message: 'Add at least one exercise.' };
  if (routine.exercises.length > LIMITS.maxExercises) return { field: 'exercises', message: 'That is a lot of exercises: keep it to ' + LIMITS.maxExercises + '.' };
  return { field: '', message: '' };
}

// A light shape check, used when loading saved data or importing a file,
// so one broken routine can't crash the page.
function isValidRoutine(routine) {
  return Boolean(
    routine && typeof routine === 'object' &&
    typeof routine.id === 'string' &&
    typeof routine.name === 'string' &&
    Array.isArray(routine.exercises) &&
    routine.exercises.every((ex) =>
      ex && typeof ex.name === 'string' && typeof ex.exerciseId === 'string' &&
      Number.isFinite(ex.restSec) && Array.isArray(ex.sets) &&
      ex.sets.every((set) => set && Number.isFinite(set.reps)))
  );
}

// Moves one item up (direction -1) or down (+1). Returns a NEW list; moving
// past either end returns an unchanged copy.
function moveItem(list, index, direction) {
  const copy = list.slice();
  const target = index + direction;
  if (index < 0 || index >= copy.length || target < 0 || target >= copy.length) return copy;
  const item = copy[index];
  copy[index] = copy[target];
  copy[target] = item;
  return copy;
}

// Removes the item at index. Returns a NEW list.
function removeAt(list, index) {
  return list.filter((_, i) => i !== index);
}

// Replaces the routine with the same id, or adds it at the end if it's new.
function upsertById(list, item) {
  const index = list.findIndex((other) => other.id === item.id);
  if (index === -1) return list.concat([item]);
  const copy = list.slice();
  copy[index] = item;
  return copy;
}

// A "deep copy": a copy all the way down, so the nested exercises and sets
// are new objects too. A plain { ...routine } would share the same exercises
// array, and editing the copy would secretly edit the original.
function deepCopy(value) {
  return JSON.parse(JSON.stringify(value));
}

// "Make a copy". The copy remembers where it came from.
function forkRoutine(original, newId, nowIso) {
  const copy = deepCopy(original);
  copy.id = newId;
  copy.name = copyName(original.name);
  copy.createdAt = nowIso;
  copy.forkedFrom = { id: original.id, name: original.name };
  return copy;
}

// Cuts text to at most `limit` characters without breaking an emoji in two.
// JavaScript counts most emoji as 2 characters (a "surrogate pair": two halves
// that only mean something together). A plain slice() that lands between them
// keeps a lone first half: it shows as a broken box, and the database refuses
// it ("Unicode low surrogate must follow a high surrogate"), so the routine
// could never sync. If the last kept character is a first half, drop it too.
function cutText(text, limit) {
  const cut = String(text).slice(0, limit);
  return /[\uD800-\uDBFF]$/.test(cut) ? cut.slice(0, -1) : cut;
}

// "Push day" -> "Push day (copy)", trimmed so it stays under the name limit.
function copyName(name) {
  const suffix = ' (copy)';
  return cutText(name, LIMITS.nameLength - suffix.length) + suffix;
}

// One line under a routine's name: "4 exercises · 12 sets".
function routineSummary(routine) {
  const exerciseCount = routine.exercises.length;
  const setCount = routine.exercises.reduce((sum, ex) => sum + ex.sets.length, 0);
  return plural(exerciseCount, 'exercise') + ' · ' + plural(setCount, 'set');
}

function plural(count, word) {
  return count + ' ' + word + (count === 1 ? '' : 's');
}

// 90 -> "1:30", 45 -> "0:45". Used for rest times and the timer.
function formatSeconds(totalSeconds) {
  const safe = Math.max(0, Math.round(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return minutes + ':' + String(seconds).padStart(2, '0');
}

// ---------- Units (kg is stored, kg or lb is shown) ----------

const KG_PER_LB = 0.45359237; // the exact official value

// Rounds to 1 decimal and drops a useless ".0": 60 -> "60", 132.28 -> "132.3".
function roundForDisplay(value) {
  return String(Math.round(value * 10) / 10);
}

function kgToUnit(kg, unit) {
  return unit === 'lb' ? kg / KG_PER_LB : kg;
}

// What you type (in your unit) -> kilograms for storage. Rounded to 3
// decimals so 135 lb -> 61.235 kg -> shows as 135 lb again.
function unitToKg(value, unit) {
  const kg = unit === 'lb' ? value * KG_PER_LB : value;
  return Math.round(kg * 1000) / 1000;
}

// The weight box shows the saved kg rounded to 1 decimal in your unit
// (60 kg shows as "132.3" lb). Turning that rounded number back into kg
// gives 60.01, not 60: a little drift each time, and a fake "heaviest yet"
// record. So if the box still shows exactly what we put in it, keep the
// saved kg; only a number you really changed gets converted.
function typedWeightToKg(value, savedKg, unit) {
  if (savedKg && roundForDisplay(kgToUnit(savedKg, unit)) === String(value)) return savedKg;
  return unitToKg(value, unit);
}

// You changed the weight of one set: the sets after it usually use that weight
// too. So each later set that isn't ticked and still had the OLD weight follows.
// A set you already gave its own weight (60, 60, then 50) stays as it is.
// Changes the sets directly and returns the numbers of the ones that changed.
function carryWeight(sets, index, oldKg) {
  const changed = [];
  sets.forEach((set, i) => {
    if (i <= index || set.done || set.weightKg !== oldKg) return;
    set.weightKg = sets[index].weightKg;
    changed.push(i);
  });
  return changed;
}

// "60 kg", "132.3 lb". 0 means bodyweight (push-ups, pull-ups...).
function formatWeight(kg, unit) {
  if (!kg) return 'Bodyweight';
  return roundForDisplay(kgToUnit(kg, unit)) + ' ' + unit;
}

// Some exercises are held, not repeated: "Plank (seconds)". Their "reps" box
// holds seconds. The name is the only place that says so, so we read it there.
function isTimed(exerciseName) {
  return /\(seconds\)\s*$/i.test(String(exerciseName || ''));
}

// One set as text: "60 kg × 8", or "8 reps" when there's no added weight.
// Give the exercise's name too, so a plank reads "30 s" and not "30 reps"
// (without a name, it is counted in reps as before).
function formatSet(set, unit, exerciseName) {
  const timed = isTimed(exerciseName);
  if (!set.weightKg) return timed ? set.reps + ' s' : plural(set.reps, 'rep');
  return roundForDisplay(kgToUnit(set.weightKg, unit)) + ' ' + unit + ' × ' + set.reps + (timed ? ' s' : '');
}

// Reads a weight from a text box. Accepts "60", "62.5" and "62,5" (Quebec
// keyboards). Empty means 0 (bodyweight). Returns null if it's not a number
// or is over 1000 (surely a typo).
function parseWeight(text) {
  const trimmed = String(text).trim().replace(',', '.');
  if (trimmed === '') return 0;
  if (!/^\d+(\.\d+)?$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return value <= 1000 ? value : null;
}

// ---------- Dates ----------

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// A Date -> "2026-12-01" in the person's own time zone. (toISOString would
// use UTC, which can be tomorrow already at 9 pm in Montreal.)
function localDateString(date) {
  return date.getFullYear() + '-' +
    String(date.getMonth() + 1).padStart(2, '0') + '-' +
    String(date.getDate()).padStart(2, '0');
}

// "2026-02-31" looks like a date but isn't one. The computer turns it into
// March 3, so if it doesn't come back the same, it was never real.
function isRealDate(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const time = Date.parse(text + 'T00:00:00Z');
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === text;
}

// "2026-12-01" -> "Today", "Yesterday", or "Dec 1" (with the year if it's
// not this year).
function friendlyDate(dateString, todayString) {
  if (dateString === todayString) return 'Today';
  const [y, m, d] = dateString.split('-').map(Number);
  const [ty, tm, td] = todayString.split('-').map(Number);
  // Date.UTC avoids daylight-saving surprises when subtracting days.
  const days = Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(y, m - 1, d)) / 86400000);
  if (days === 1) return 'Yesterday';
  return MONTHS[m - 1] + ' ' + d + (y === ty ? '' : ', ' + y);
}

// ---------- Workouts ----------
// A workout is a dated copy of a routine where each set gets what you
// actually did:
// { id, routineId, routineName, date: '2026-12-01', startedAt, finishedAt,
//   exercises: [ { exerciseId, name, restSec,
//     sets: [ { targetReps: 8, weightKg: 60, reps: 8, done: true } ] } ] }

// Builds a fresh workout from a routine. Weights are pre-filled with what you
// did last time so logging is mostly ticking boxes.
function startWorkout(routine, pastWorkouts, id, dateString, nowIso) {
  return {
    id,
    routineId: routine.id,
    routineName: routine.name,
    date: dateString,
    startedAt: nowIso,
    finishedAt: null,
    exercises: routine.exercises.map((ex) => {
      const last = lastTimeFor(pastWorkouts, ex.exerciseId);
      return {
        exerciseId: ex.exerciseId,
        name: ex.name,
        restSec: ex.restSec,
        sets: ex.sets.map((set, index) => ({
          targetReps: set.reps,
          weightKg: last ? lastWeightForSet(last, index) : 0,
          reps: set.reps,
          done: false,
        })),
      };
    }),
  };
}

// Changing the plan halfway (the machine is taken, or you feel like one more
// set) only changes this workout, never the routine.
// One more set: same weight and target as the one before it, not ticked.
function extraSet(sets) {
  const last = sets[sets.length - 1];
  return { targetReps: last.targetReps, weightKg: last.weightKg, reps: last.targetReps, done: false };
}

// One more exercise: 3 sets of 10 with 90 s of rest, weights from last time.
// startWorkout already knows how to do that for a whole routine, so we hand it
// a routine with a single exercise and take that exercise out.
function extraExercise(exercise, pastWorkouts) {
  const routine = { id: '', name: '', exercises: [makeRoutineExercise(exercise, 3, 10, 90)] };
  return startWorkout(routine, pastWorkouts, '', '', '').exercises[0];
}

// The weight for set number `index` last time. If last time had fewer sets,
// use its last set (you probably want the same weight for the extra one).
function lastWeightForSet(last, index) {
  const set = last.sets[Math.min(index, last.sets.length - 1)];
  return set ? set.weightKg : 0;
}

// Counts the ticked sets and the total weight moved (weight × reps added up).
// A held exercise ("Plank (seconds)") counts as sets but moves nothing: its
// number is seconds, and 10 kg × 30 seconds is not 300 kg moved.
function workoutSummary(workout) {
  let setsDone = 0;
  let volumeKg = 0;
  workout.exercises.forEach((ex) => {
    const timed = isTimed(ex.name);
    ex.sets.forEach((set) => {
      if (!set.done) return;
      setsDone += 1;
      if (!timed) volumeKg += set.weightKg * set.reps;
    });
  });
  return { setsDone, volumeKg: Math.round(volumeKg) };
}

// '' if the workout can be saved, or what to do first.
function workoutProblem(workout) {
  return workoutSummary(workout).setsDone === 0 ? 'Tick at least one set before finishing.' : '';
}

// Fixing a workout that's already in History. rows = what the boxes say:
// [ { exercise: 0, set: 2, weight: '60', reps: '8' } ], the two numbers saying
// which set it is. Empty reps means "I didn't do that set".
// Gives { workout } (a new object, the old one is untouched) or
// { message, row } with the row to fix (row: -1 = the date).
function fixWorkout(workout, rows, date, unit, todayString) {
  // Before 2000 is a slip (the year box starts at 0002 while you type 2026).
  if (!isRealDate(date) || date < '2000-01-01' || date > todayString) return { row: -1, message: 'Pick a real date that isn\'t in the future.' };
  const fixed = deepCopy(workout);
  fixed.date = date;
  for (const [index, row] of rows.entries()) {
    const set = fixed.exercises[row.exercise].sets[row.set];
    if (row.reps.trim() === '') {
      set.done = false;
      continue;
    }
    const weight = parseWeight(row.weight);
    const reps = parseWholeNumber(row.reps, 0, LIMITS.maxReps);
    if (weight === null) return { row: index, message: 'Weight should be a number like 60 or 62.5 (leave it empty for bodyweight).' };
    if (reps === null) return { row: index, message: 'Reps should be a whole number from 0 to ' + LIMITS.maxReps + '.' };
    set.weightKg = typedWeightToKg(weight, set.weightKg, unit);
    set.reps = reps;
  }
  if (workoutSummary(fixed).setsDone === 0) return { row: 0, message: 'Keep at least one set, or cancel and use Delete.' };
  return { workout: fixed };
}

function isValidWorkout(workout) {
  // An && chain returns one of the values it looked at (the first false-ish one,
  // or the last one), not always true/false. Boolean(...) makes it a real boolean.
  return Boolean(
    workout && typeof workout === 'object' &&
    typeof workout.id === 'string' &&
    typeof workout.routineName === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(workout.date) &&
    Array.isArray(workout.exercises) &&
    workout.exercises.every((ex) =>
      ex && typeof ex.exerciseId === 'string' && typeof ex.name === 'string' &&
      Array.isArray(ex.sets) &&
      ex.sets.every((set) => set && Number.isFinite(set.weightKg) && Number.isFinite(set.reps) && typeof set.done === 'boolean'))
  );
}

// Newest first: by date, then by finish time for two workouts on one day.
function sortNewestFirst(workouts) {
  // sort() changes the list it is called on, so slice() first makes a copy:
  // the caller's list keeps its order.
  return workouts.slice().sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    // "|| ''": an old workout (or one still in progress) has no finishedAt;
    // '' sorts it after the finished ones of its day (String(null) would give
    // the word "null", which would sort it as the newest of the day).
    return String(b.finishedAt || '').localeCompare(String(a.finishedAt || ''));
  });
}

// ---------- Last time ----------

// The most recent workout where you did at least one set of this exercise.
// Returns { date, sets: [only the ticked sets] } or null for a first time.
function lastTimeFor(workouts, exerciseId) {
  for (const workout of sortNewestFirst(workouts)) {
    const ex = workout.exercises.find((e) => e.exerciseId === exerciseId);
    if (!ex) continue;
    const doneSets = ex.sets.filter((set) => set.done);
    if (doneSets.length > 0) return { date: workout.date, sets: doneSets };
  }
  return null;
}

// The little grey text next to a set: "Last: 60 kg × 8" ("Last: 30 s" for a plank).
function lastSetText(last, index, unit, exerciseName) {
  if (!last) return 'First time';
  const set = last.sets[index];
  return set ? 'Last: ' + formatSet(set, unit, exerciseName) : 'Last: no set ' + (index + 1);
}

// ---------- Rest timer ----------

// Seconds left, rounded UP so the timer shows 0:01 until it's really over.
function secondsLeft(endsAtMs, nowMs) {
  return Math.max(0, Math.ceil((endsAtMs - nowMs) / 1000));
}

// The -15 s / +15 s buttons: moves the moment the rest ends. It never moves it
// into the past: -15 s with 10 s left simply ends the rest now (no "negative
// rest"). deltaSec is +15 or -15 (any whole number of seconds works).
function adjustRestEnd(endsAtMs, nowMs, deltaSec) {
  return Math.max(nowMs, endsAtMs + deltaSec * 1000);
}

// How much of the workout is ticked, 0 to 100, for the yellow stripe.
// Rounded DOWN, so it only says 100 when every set is really ticked.
// A workout with no sets is 0, never "divide by zero".
function setsDonePercent(setsDone, totalSets) {
  if (totalSets <= 0) return 0;
  return Math.min(100, Math.floor((setsDone * 100) / totalSets));
}

// ---------- History and progress ----------

// Every exercise you've ever ticked a set of, for the progress dropdown.
function loggedExercises(workouts) {
  const seen = new Map();
  sortNewestFirst(workouts).forEach((workout) => {
    workout.exercises.forEach((ex) => {
      if (!seen.has(ex.exerciseId) && ex.sets.some((set) => set.done)) {
        seen.set(ex.exerciseId, { exerciseId: ex.exerciseId, name: ex.name });
      }
    });
  });
  return Array.from(seen.values()).sort((a, b) => a.name.localeCompare(b.name));
}

// The heaviest ticked set of an exercise per day, oldest first, for the
// chart. Bodyweight-only days (0 kg) are left out: there's no weight to show.
function bestWeightHistory(workouts, exerciseId) {
  const bestByDate = {};
  workouts.forEach((workout) => {
    const ex = workout.exercises.find((e) => e.exerciseId === exerciseId);
    if (!ex) return;
    ex.sets.forEach((set) => {
      if (!set.done || set.weightKg <= 0) return;
      if (!(workout.date in bestByDate) || set.weightKg > bestByDate[workout.date]) {
        bestByDate[workout.date] = set.weightKg;
      }
    });
  });
  return Object.keys(bestByDate).sort().map((date) => ({ date, weightKg: bestByDate[date] }));
}

// ---------- Export and import ----------

const BACKUP_APP = 'rep-book';
const BACKUP_VERSION = 1;

function cleanSettings(settings) {
  const clean = { unit: settings && settings.unit === 'lb' ? 'lb' : 'kg' };
  // Only there if you chose your own number; without it the app uses 56 g.
  if (settings && isProteinGuide(settings.proteinGuide)) clean.proteinGuide = settings.proteinGuide;
  return clean;
}

// Wide limits: they only catch typos, they don't judge.
function isProteinGuide(value) {
  return Number.isInteger(value) && value >= 10 && value <= 400;
}

// The day's guide for a nutrient: yours for protein if you set one, else ours.
function guideFor(nutrient, settings) {
  return (nutrient.id === 'protein' && settings.proteinGuide) || nutrient.guide;
}

function makeBackup(data, nowIso) {
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: nowIso,
    routines: data.routines,
    workouts: data.workouts,
    settings: data.settings,
    food: data.food,
  };
}

// Reads a backup file's text. Never throws: returns { ok: false, message }
// for anything that isn't our own backup, or the good parts plus how many
// broken items were left out.
function readBackup(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch (error) {
    return { ok: false, message: 'That file isn\'t a backup (it\'s not valid JSON).' };
  }
  if (!data || data.app !== BACKUP_APP) {
    return { ok: false, message: 'That file isn\'t a Rep Book backup.' };
  }
  if (data.version !== BACKUP_VERSION) {
    return { ok: false, message: 'That backup is from a newer version of the app.' };
  }
  const routines = Array.isArray(data.routines) ? data.routines : [];
  const workouts = Array.isArray(data.workouts) ? data.workouts : [];
  const goodRoutines = routines.filter(isValidRoutine);
  const goodWorkouts = workouts.filter(isValidWorkout);
  const food = cleanFoodData(data.food); // empty lists for a backup made before the food diary
  return {
    ok: true,
    routines: goodRoutines,
    workouts: goodWorkouts,
    settings: cleanSettings(data.settings),
    food,
    skipped: routines.length - goodRoutines.length + workouts.length - goodWorkouts.length + food.skipped,
  };
}

// Adds the incoming items whose id isn't here yet. What's already here wins,
// so importing the same file twice changes nothing, and nothing is deleted.
function mergeById(current, incoming) {
  const ids = new Set(current.map((item) => item.id));
  const added = incoming.filter((item) => {
    if (ids.has(item.id)) return false;
    // Remember each id as it's added: a file that lists the same id twice
    // (edited by hand) used to add both, and Edit/Delete then hit the wrong one.
    ids.add(item.id);
    return true;
  });
  return { list: current.concat(added), added: added.length };
}

// ---------- Share a routine by link ----------
// The whole routine travels inside the link, after "#routine=". No server
// is needed: the part after "#" (the "hash") stays in the browser and is
// never sent to any website.

const LINK_PREFIX = '#routine=';
const LINK_MAX_LENGTH = 8000; // a real routine is far shorter; this stops giant junk links

// Text -> UTF-8 bytes -> base64url. btoa only understands bytes, so we turn
// the text into UTF-8 first; that's how "é" and "ç" survive. base64url is
// base64 with "-" and "_" instead of "+" and "/" (which mean other things in
// a URL), and without the "=" padding at the end.
function toBase64Url(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  // btoa wants one character per byte, so each byte (0 to 255) becomes the
  // character with that code. The text looks like nonsense but holds the bytes.
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// The reverse. Throws on junk; routineFromHash catches it.
// fatal: true makes broken UTF-8 an error instead of "?" characters.
function fromBase64Url(code) {
  const binary = atob(code.replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

// Builds the link. publicRoutine keeps only the plan: name and
// exercises with their sets and reps. No ids, dates, history or weights.
function routineToLink(routine, baseUrl) {
  const pageUrl = String(baseUrl).split('#')[0]; // drop any old hash
  return pageUrl + LINK_PREFIX + toBase64Url(JSON.stringify(publicRoutine(routine)));
}

// Reads a hash like "#routine=eyJuYW1l...". Never throws. Returns:
//   null            when the hash has no shared routine (a normal visit)
//   { routine }     a clean routine (no id yet) when the link is good
//   { error }       a calm sentence when the link is broken or tampered with
function routineFromHash(hash) {
  const text = String(hash || '');
  if (!text.startsWith(LINK_PREFIX)) return null;
  const broken = { error: 'That routine link looks broken or incomplete. Nothing was added.' };
  if (text.length > LINK_MAX_LENGTH) return { error: 'That routine link is too long. Nothing was added.' };
  let data;
  try {
    data = JSON.parse(fromBase64Url(text.slice(LINK_PREFIX.length)));
  } catch (error) {
    return broken;
  }
  // The SAME checks as a saved or imported routine. isValidRoutine wants an
  // id, so we lend it a pretend one just for the check.
  const candidate = { ...data, id: 'from-link' };
  if (!isValidRoutine(candidate) || routineProblem(candidate) !== '') return broken;
  const routine = publicRoutine(candidate);
  // The page shows the muscle with String(muscle), and a made-up muscle like
  // {"toString":1} made String() throw (the editor crashed). Rejecting the whole
  // link was too strict: imported routines may have no muscle at all. So, like
  // routineFromPost, anything that isn't text simply becomes '' (nothing shown).
  routine.exercises = routine.exercises.map((ex) => ({
    ...ex,
    muscle: typeof ex.muscle === 'string' ? ex.muscle.slice(0, 40) : '',
  }));
  // isValidRoutine only checks that the numbers ARE numbers. A link can be
  // edited by anyone, so also hold it to the editor's own limits: whole
  // numbers, at least one set, reps 1 to 100, rest 0 to 600 seconds.
  const sensible = routine.exercises.every((ex) =>
    isWholeIn(ex.restSec, 0, LIMITS.maxRestSec) && ex.sets.length > 0 &&
    ex.sets.every((set) => isWholeIn(set.reps, 1, LIMITS.maxReps)));
  return sensible ? { routine } : broken;
}

// "Push day" -> "Push day (2)" if you already have a "Push day", then (3)...
function freeName(name, routines) {
  const taken = new Set(routines.map((r) => r.name));
  if (!taken.has(name)) return name;
  // Check the SHORTENED name: a 40-character name is cut to make room for
  // " (2)", and it's that cut name that must be free.
  const numbered = (n) => cutText(name, LIMITS.nameLength - (' (' + n + ')').length) + ' (' + n + ')';
  let n = 2;
  while (taken.has(numbered(n))) n += 1;
  return numbered(n);
}

// The shared routine becomes one of YOUR routines: a fresh id, today's
// date, and a name that doesn't clash with yours.
function routineFromLink(shared, routines, newId, nowIso) {
  return {
    id: newId,
    name: freeName(shared.name, routines),
    createdAt: nowIso,
    forkedFrom: null,
    exercises: deepCopy(shared.exercises),
  };
}

// ---------- Starter splits ----------

// Turns one day of a split into a normal routine. The split stores short
// [id, sets, reps, rest] lists; we look each id up in the exercise list.
function splitDayToRoutine(split, day, exercises, id, nowIso) {
  return {
    id,
    name: day.name,
    createdAt: nowIso,
    forkedFrom: { id: split.id, name: 'Starter: ' + split.name },
    exercises: day.exercises.map(([exerciseId, sets, reps, restSec]) => {
      const exercise = exercises.find((e) => e.id === exerciseId);
      return makeRoutineExercise(exercise, sets, reps, restSec);
    }),
  };
}

// Copying a split = one routine per day. ids is a list with one new id per day.
function copySplit(split, exercises, ids, nowIso) {
  return split.days.map((day, index) => splitDayToRoutine(split, day, exercises, ids[index], nowIso));
}

// Counts words the way a person would: anything between spaces.
function wordCount(text) {
  return String(text).trim().split(/\s+/).filter(Boolean).length;
}

// ---------- Progression hints ----------

// Did you do every set of this exercise, each with at least the target reps?
function hitAllTargets(exerciseLog) {
  return exerciseLog.sets.length > 0 &&
    exerciseLog.sets.every((set) => set.done && set.reps >= set.targetReps);
}

// Looks at the last two sessions of an exercise. If both hit every target,
// returns a suggestion; otherwise null (no hint, no pressure).
//   { kind: 'weight', fromKg, toKg }  for weighted exercises
//   { kind: 'reps' }                  for bodyweight ones
// The step is 2.5 kg, or 5 lb for people who think in pounds (the smallest
// pair of plates in most gyms).
function progressionHint(workouts, exerciseId, unit) {
  const sessions = [];
  for (const workout of sortNewestFirst(workouts)) {
    const ex = workout.exercises.find((e) => e.exerciseId === exerciseId);
    if (ex && ex.sets.some((set) => set.done)) sessions.push(ex);
    if (sessions.length === 2) break;
  }
  if (sessions.length < 2 || !sessions.every(hitAllTargets)) return null;

  const fromKg = Math.max(...sessions[0].sets.map((set) => set.weightKg));
  if (fromKg <= 0) return { kind: 'reps' };
  if (unit === 'lb') {
    // Work in pounds so the suggestion is a round number on the bar.
    const fromLb = Math.round(kgToUnit(fromKg, 'lb') * 10) / 10;
    return { kind: 'weight', fromKg, toKg: unitToKg(fromLb + 5, 'lb') };
  }
  return { kind: 'weight', fromKg, toKg: Math.round((fromKg + 2.5) * 1000) / 1000 };
}

// Neutral wording: a suggestion, never an order, and no judgement either way.
// Give the exercise's name too: a held one ("Plank (seconds)") talks about
// seconds, not reps.
function progressionText(hint, unit, exerciseName) {
  if (!hint) return '';
  const timed = isTimed(exerciseName);
  if (hint.kind === 'reps') {
    return timed
      ? 'You held every set for its full time two sessions in a row. If it felt easy, try a few more seconds per set.'
      : 'You hit every rep two sessions in a row. If it felt easy, try one or two more reps per set.';
  }
  return (timed ? 'You held every set for its full time at ' : 'You hit every rep at ') + formatWeight(hint.fromKg, unit) +
    ' two sessions in a row. If it felt good, you could try ' + formatWeight(hint.toKg, unit) + ' today.';
}

// ---------- Syncing with the online database ----------

// The database only accepts short, plain ids (the same rule is in the SQL
// file). Ids made by this app always pass; a strange id from an edited
// backup file stays on this device instead of breaking every upload.
function isSyncableId(id) {
  return typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id);
}

// A "snapshot" remembers what the database has: id -> the item as text.
// Comparing text is the simplest way to see if anything inside changed.
function snapshotOf(list) {
  const snapshot = {};
  list.forEach((item) => {
    if (isSyncableId(item.id)) snapshot[item.id] = JSON.stringify(item);
  });
  return snapshot;
}

// What to send so the database matches the list:
// upserts: new or changed items, deleteIds: items that are gone from the list.
function diffById(snapshot, list) {
  const seen = new Set();
  const upserts = [];
  list.forEach((item) => {
    if (!isSyncableId(item.id)) return;
    seen.add(item.id);
    // Same text as last time means nothing inside changed, so nothing to send.
    if (snapshot[item.id] !== JSON.stringify(item)) upserts.push(item);
  });
  const deleteIds = Object.keys(snapshot).filter((id) => !seen.has(id));
  return { upserts, deleteIds };
}

// A pull (downloading the account's data) takes a moment. If you save a
// routine during that moment, the server's list doesn't have it yet, and
// copying the server's list over yours would erase it. So the changes you
// made but haven't sent ("pending", a diffById result) are laid on top of
// the server's list: changed or new items replace or join it, deleted ones
// leave it. The next push then sends them.
function withPendingChanges(serverList, pending) {
  const gone = new Set(pending.deleteIds);
  // A Map built from [id, item] pairs lets us find a changed item by its id
  // quickly, instead of searching the whole list for every server item.
  const changed = new Map(pending.upserts.map((item) => [item.id, item]));
  const result = serverList
    .filter((item) => !gone.has(item.id))
    .map((item) => (changed.has(item.id) ? changed.get(item.id) : item));
  const ids = new Set(result.map((item) => item.id));
  pending.upserts.forEach((item) => {
    if (!ids.has(item.id)) result.push(item); // new on this device
  });
  return result;
}

// The items of "local" whose id the account doesn't have yet: what the
// "upload this device's data?" offer would add.
function itemsToUpload(local, account) {
  const ids = new Set(account.map((item) => item.id));
  return local.filter((item) => !ids.has(item.id) && isSyncableId(item.id));
}

// ---------- Only the newest answer counts ----------
// Network answers can come back in a different order than the questions went
// out: press "New" then "Top" quickly and the slow "New" answer may land last,
// showing the wrong list under the "Top" button. Each request takes a ticket
// (1, 2, 3...); when an answer arrives, it's only used if its ticket is still
// the newest one.
function makeLatestTracker() {
  // "newest" lives inside makeLatestTracker, so only start() and isLatest() can
  // see or change it (a "closure"). Each tracker keeps its own count.
  let newest = 0;
  return {
    start() {
      newest += 1;
      return newest;
    },
    isLatest(ticket) {
      return ticket === newest;
    },
  };
}

// ---------- Community ----------
// Shared routines are seen by OTHER people, so two rules: share as little as
// possible (publicRoutine), and trust nothing that comes back (cleanPost).

const COMMUNITY = { titleLength: 60, descriptionLength: 500, authorLength: 30 };
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Checks the "Share" form. Same limits as the database, so the person gets a
// clear sentence here instead of a refusal from the server.
function publishProblem(form) {
  return publishCheck(form).message;
}

// The same check, plus which box to fix: 'title', 'description' or 'author'.
function publishCheck(form) {
  const title = String(form.title || '').trim();
  const description = String(form.description || '').trim();
  const author = String(form.author || '').trim();
  const bad = (field, message) => ({ field, message });
  if (title === '') return bad('title', 'Give your post a title.');
  if (title.length > COMMUNITY.titleLength) return bad('title', 'Keep the title under ' + COMMUNITY.titleLength + ' characters.');
  if (description.length > COMMUNITY.descriptionLength) return bad('description', 'Keep the description under ' + COMMUNITY.descriptionLength + ' characters.');
  if (author === '') return bad('author', 'Pick a name to show. A nickname is perfect.');
  if (author.length > COMMUNITY.authorLength) return bad('author', 'Keep the name under ' + COMMUNITY.authorLength + ' characters.');
  // An email here would be public: refuse it, in case someone types theirs.
  if (author.includes('@')) return bad('author', 'Use a nickname, not an email address.');
  return bad('', '');
}

// What goes public: only the plan. No device ids, no dates, no "forked from"
// pointing at your private routines.
function publicRoutine(routine) {
  return {
    name: String(routine.name).slice(0, LIMITS.nameLength),
    exercises: routine.exercises.slice(0, LIMITS.maxExercises).map((ex) => ({
      exerciseId: ex.exerciseId,
      name: ex.name,
      muscle: ex.muscle,
      restSec: ex.restSec,
      sets: ex.sets.slice(0, LIMITS.maxSets).map((set) => ({ reps: set.reps })),
    })),
  };
}

function isWholeIn(value, min, max) {
  return Number.isInteger(value) && value >= min && value <= max;
}

function shortText(value, max) {
  return typeof value === 'string' && value.trim() !== '' && value.length <= max;
}

// A post from the database, checked field by field. Returns a clean copy with
// only what the page uses, or null. Someone could send odd data straight to
// the database (skipping our app), so one strange post must not break the
// list for everyone.
function cleanPost(row) {
  if (!row || typeof row !== 'object') return null;
  if (!UUID_PATTERN.test(String(row.id)) || !UUID_PATTERN.test(String(row.user_id))) return null;
  if (!shortText(row.title, COMMUNITY.titleLength) || !shortText(row.author_name, COMMUNITY.authorLength)) return null;
  if (typeof row.created_at !== 'string' || Number.isNaN(Date.parse(row.created_at))) return null;
  const routine = row.routine;
  if (!routine || !Array.isArray(routine.exercises)) return null;
  if (routine.exercises.length === 0 || routine.exercises.length > LIMITS.maxExercises) return null;
  const exercises = [];
  for (const ex of routine.exercises) {
    if (!ex || !shortText(ex.name, 80) || !shortText(ex.exerciseId, 64)) return null;
    if (!isWholeIn(ex.restSec, 0, LIMITS.maxRestSec)) return null;
    if (!Array.isArray(ex.sets) || ex.sets.length === 0 || ex.sets.length > LIMITS.maxSets) return null;
    if (!ex.sets.every((set) => set && isWholeIn(set.reps, 1, LIMITS.maxReps))) return null;
    exercises.push({
      exerciseId: ex.exerciseId,
      name: ex.name.trim(),
      muscle: typeof ex.muscle === 'string' ? ex.muscle.slice(0, 40) : '',
      restSec: ex.restSec,
      sets: ex.sets.map((set) => ({ reps: set.reps })),
    });
  }
  const title = row.title.trim();
  return {
    id: row.id,
    userId: row.user_id,
    sourceId: typeof row.source_id === 'string' ? row.source_id : '',
    title,
    description: typeof row.description === 'string' ? row.description.trim().slice(0, COMMUNITY.descriptionLength) : '',
    author: row.author_name.trim(),
    createdAt: row.created_at,
    votes: isWholeIn(row.vote_count, 0, 1e9) ? row.vote_count : 0,
    commentCount: isWholeIn(row.comment_count, 0, 1e9) ? row.comment_count : 0,
    forkedFrom: UUID_PATTERN.test(String(row.forked_from)) && row.forked_from !== row.id ? row.forked_from : null,
    forkCount: isWholeIn(row.fork_count, 0, 1e9) ? row.fork_count : 0,
    parent: null, // { id, title } of the original, filled in by storage.js
    hidden: row.hidden === true, // only its author and admins ever get a hidden post
    voted: false, // filled in by storage.js from your own votes
    routine: {
      name: shortText(routine.name, LIMITS.nameLength) ? routine.name.trim() : title.slice(0, LIMITS.nameLength),
      exercises,
    },
  };
}

// "Save a copy": a community routine becomes one of YOUR routines. forkedFrom
// remembers the post, so the card says where it came from.
function routineFromPost(post, newId, nowIso) {
  return {
    id: newId,
    name: post.routine.name,
    createdAt: nowIso,
    forkedFrom: { id: post.id, name: post.title, community: true },
    exercises: deepCopy(post.routine.exercises),
  };
}

// The post after you press the upvote button. A new object, so the
// page can keep the old one and put it back if the internet says no.
function withVote(post, on) {
  if (post.voted === on) return post;
  return { ...post, voted: on, votes: Math.max(0, post.votes + (on ? 1 : -1)) };
}

// ---------- Comments ----------
const COMMENT_LENGTH = 500;

// The comment form: some words, and a nickname (same rules as posts).
function commentProblem(form) {
  return commentCheck(form).message;
}

// The same check, plus which box to fix: 'body' or 'author'.
function commentCheck(form) {
  const bad = (field, message) => ({ field, message });
  const body = String(form.body || '').trim();
  if (body === '') return bad('body', 'Write something first.');
  if (body.length > COMMENT_LENGTH) return bad('body', 'Keep it under ' + COMMENT_LENGTH + ' characters.');
  const author = String(form.author || '').trim();
  if (author === '') return bad('author', 'Pick a name to show. A nickname is perfect.');
  if (author.length > COMMUNITY.authorLength) return bad('author', 'Keep the name under ' + COMMUNITY.authorLength + ' characters.');
  if (author.includes('@')) return bad('author', 'Use a nickname, not an email address.');
  return bad('', '');
}

// Like cleanPost: a comment from the database, checked, or null.
function cleanComment(row) {
  if (!row || typeof row !== 'object') return null;
  if (!UUID_PATTERN.test(String(row.id)) || !UUID_PATTERN.test(String(row.user_id))) return null;
  if (!shortText(row.author_name, COMMUNITY.authorLength) || !shortText(row.body, COMMENT_LENGTH)) return null;
  if (typeof row.created_at !== 'string' || Number.isNaN(Date.parse(row.created_at))) return null;
  return {
    id: row.id,
    userId: row.user_id,
    postId: UUID_PATTERN.test(String(row.post_id)) ? row.post_id : null,
    author: row.author_name.trim(),
    body: row.body.trim(),
    createdAt: row.created_at,
    hidden: row.hidden === true,
  };
}

// Which community post a routine came from, if it's a copy saved
// with "Save a copy". Sharing it then records the lineage. Only a real post
// id counts; a copy of one of your own routines has no public lineage.
function lineageOf(routine) {
  const from = routine && routine.forkedFrom;
  return from && from.community === true && UUID_PATTERN.test(String(from.id)) ? from.id : null;
}

// "1 fork", "12 forks".
function forkCountText(count) {
  return plural(count, 'fork');
}

// ---------- Moderation ----------
// Same list as the check in the database migration.
const REPORT_REASONS = [
  { value: 'spam', label: 'Spam or ads' },
  { value: 'rude', label: 'Rude or mean' },
  { value: 'unsafe', label: 'Unsafe advice' },
  { value: 'other', label: 'Something else' },
];
const REPORT_NOTE_LENGTH = 300;

function reportReasonLabel(value) {
  const found = REPORT_REASONS.find((reason) => reason.value === value);
  return found ? found.label : 'Something else';
}

function reportProblem(form) {
  if (!REPORT_REASONS.some((reason) => reason.value === form.reason)) return 'Pick a reason.';
  if (String(form.note || '').trim().length > REPORT_NOTE_LENGTH) return 'Keep the note under ' + REPORT_NOTE_LENGTH + ' characters.';
  return '';
}

// A report from the database (admins only see these), checked, or null.
function cleanReport(row) {
  if (!row || typeof row !== 'object' || !UUID_PATTERN.test(String(row.id))) return null;
  const postId = UUID_PATTERN.test(String(row.post_id)) ? row.post_id : null;
  const commentId = UUID_PATTERN.test(String(row.comment_id)) ? row.comment_id : null;
  if ((postId === null) === (commentId === null)) return null; // about exactly one thing
  if (!REPORT_REASONS.some((reason) => reason.value === row.reason)) return null;
  if (typeof row.created_at !== 'string' || Number.isNaN(Date.parse(row.created_at))) return null;
  return {
    id: row.id,
    kind: postId ? 'post' : 'comment',
    targetId: postId || commentId,
    reason: row.reason,
    note: typeof row.note === 'string' ? row.note.trim().slice(0, REPORT_NOTE_LENGTH) : '',
    createdAt: row.created_at,
  };
}

// Your post for one of your routines, if you already shared it.
function myPostFor(posts, userId, routineId) {
  return posts.find((post) => post.userId === userId && post.sourceId === routineId) || null;
}

// ---------- Muscle map ----------

// About 10 hard sets per muscle per week is a common starting guide in
// training research. It's a line to look at, not a target to hit.
const MUSCLE_GUIDE_SETS = 10;

// Whole days from dateString to todayString ('2026-12-01' to '2026-12-03' = 2).
function daysBefore(dateString, todayString) {
  const [y, m, d] = dateString.split('-').map(Number);
  const [ty, tm, td] = todayString.split('-').map(Number);
  // Date.UTC counts in UTC, where every day is exactly 86,400,000 ms long, so a
  // daylight-saving change can't make a day 23 or 25 hours. Months start at 0.
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(y, m - 1, d)) / 86400000);
}

// Sets per muscle over the last 7 days (today and the 6 days before).
// A rolling week instead of Monday to Sunday, so the map never drops to
// zero on a Monday. Each ticked set counts 1 for the exercise's primary
// muscles and ½ for its secondary ones. Exercises we don't know are skipped.
// Returns { chest: 6, triceps: 3, ... } (muscles with no sets are left out).
function weeklyMuscleSets(workouts, exercises, todayString) {
  const sets = {};
  const add = (muscle, amount) => { sets[muscle] = (sets[muscle] || 0) + amount; };
  workouts.forEach((workout) => {
    const age = daysBefore(workout.date, todayString);
    if (age < 0 || age > 6) return; // older than a week, or a future date
    workout.exercises.forEach((ex) => {
      const info = exercises.find((e) => e.id === ex.exerciseId);
      if (!info || !info.primary) return;
      const done = ex.sets.filter((set) => set.done).length;
      if (done === 0) return;
      info.primary.forEach((muscle) => add(muscle, done));
      // "|| []": some exercises have no secondary muscles, and forEach on
      // undefined would crash, so we loop over an empty list instead.
      (info.secondary || []).forEach((muscle) => add(muscle, done / 2));
    });
  });
  return sets;
}

// How dark a muscle is drawn: 0 (no sets) to 1 (the guide or more).
function muscleShade(sets) {
  return Math.min(Math.max(sets, 0) / MUSCLE_GUIDE_SETS, 1);
}

// Muscles worked recently, for the "Recent" view of the map.
// Returns { chest: { daysAgo: 0, shade: 1 }, ... } for every muscle worked
// in the last 7 days. The shade fades by a seventh each day (today 1, six
// days ago about 0.14), and is halved when the muscle only helped
// (secondary). It's an estimate from your log, NOT a measure of recovery:
// sleep, food, effort and age change recovery far more than a date does.
const RECENT_FADE_DAYS = 7;

function recentMuscles(workouts, exercises, todayString) {
  const result = {};
  workouts.forEach((workout) => {
    const age = daysBefore(workout.date, todayString);
    if (age < 0 || age >= RECENT_FADE_DAYS) return;
    const fade = 1 - age / RECENT_FADE_DAYS;
    workout.exercises.forEach((ex) => {
      const info = exercises.find((e) => e.id === ex.exerciseId);
      if (!info || !info.primary || !ex.sets.some((set) => set.done)) return;
      const mark = (muscle, weight) => {
        const before = result[muscle] || { daysAgo: age, shade: 0 };
        result[muscle] = {
          daysAgo: Math.min(before.daysAgo, age),
          shade: Math.max(before.shade, fade * weight), // the strongest mark wins, they don't add up
        };
      };
      info.primary.forEach((muscle) => mark(muscle, 1));
      (info.secondary || []).forEach((muscle) => mark(muscle, 0.5));
    });
  });
  return result;
}

// 0 -> "Today", 1 -> "Yesterday", 3 -> "3 days ago".
function daysAgoText(days) {
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return days + ' days ago';
}

// 7.5 -> "7.5", 6 -> "6" (half sets come from secondary muscles).
function setsText(sets) {
  return Number.isInteger(sets) ? String(sets) : sets.toFixed(1);
}

// ---------- First steps ----------
// "Three things to start" at the top of Routines, for new people. Each step
// ticks itself from what you've already done; the card goes away by itself
// once all three are done (or when you press Hide).
function firstSteps(counts) {
  const routines = counts.routineCount;
  const workouts = counts.workoutCount;
  return [
    { id: 'routine', label: 'Make a routine', hint: 'Copy a starter split below, or start from scratch.', done: routines >= 1 },
    { id: 'log', label: 'Log your first workout', hint: 'Press Start on a routine, tick your sets, then Finish.', done: workouts >= 1 },
    { id: 'three', label: 'Log three workouts', hint: 'A few sessions give the progress chart a real line to draw.', done: workouts >= 3 },
  ];
}

// Show the card while a step is left, unless the person hid it.
function showFirstSteps(steps, hidden) {
  return !hidden && steps.some((step) => !step.done);
}

// ---------- Personal records ----------
// Two kinds of record: "weight" (the heaviest set ever) and "strength" (60 kg
// × 10 beats 65 kg × 3). Strength uses an estimated one-rep max, the Epley
// formula weight × (1 + reps / 30), which is only close enough up to 12 reps.
// The first time you do an exercise is not a record: there's nothing to beat.

const RECORD_MAX_REPS = 12;

// Estimated one-rep max in kg, or 0 when it can't be estimated.
function estimatedMax(weightKg, reps) {
  // !(x > 0) instead of x <= 0: it is also true when x is NaN or undefined.
  if (!(weightKg > 0) || !(reps >= 1) || reps > RECORD_MAX_REPS) return 0;
  if (reps === 1) return weightKg;
  // This is the Epley formula, a common gym estimate: every rep you can do adds
  // about 1/30 of the weight to what you could lift once. It gets unreliable
  // past about 12 reps, which is why RECORD_MAX_REPS stops there.
  return weightKg * (1 + reps / 30);
}

// The best ticked set of one exercise in a list of workouts: heaviest weight,
// and the set with the biggest estimated max. null if it was never done with weight.
function bestSets(workouts, exerciseId) {
  let heaviest = null;
  let strongest = null;
  workouts.forEach((workout) => {
    const ex = workout.exercises.find((e) => e.exerciseId === exerciseId);
    if (!ex) return;
    ex.sets.forEach((set) => {
      if (!set.done || !(set.weightKg > 0)) return;
      if (!heaviest || set.weightKg > heaviest.weightKg) heaviest = set;
      const max = estimatedMax(set.weightKg, set.reps);
      if (max > 0 && (!strongest || max > estimatedMax(strongest.weightKg, strongest.reps))) strongest = set;
    });
  });
  return heaviest ? { heaviest, strongest } : null;
}

// The records set in `workout`, compared with `earlier` workouts (not including it).
// One record per exercise at most: a heavier weight beats a stronger set.
// Returns [{ exerciseId, name, kind: 'weight' | 'strength', set, previous }].
function newRecords(workout, earlier) {
  const records = [];
  workout.exercises.forEach((ex) => {
    const now = bestSets([workout], ex.exerciseId);
    const before = bestSets(earlier, ex.exerciseId);
    if (!now || !before) return; // nothing lifted now, or first time ever
    if (now.heaviest.weightKg > before.heaviest.weightKg) {
      records.push({ exerciseId: ex.exerciseId, name: ex.name, kind: 'weight', set: now.heaviest, previous: before.heaviest });
    } else if (now.strongest && before.strongest &&
      estimatedMax(now.strongest.weightKg, now.strongest.reps) > estimatedMax(before.strongest.weightKg, before.strongest.reps) + 0.01) {
      // (The "+ 0.01" above: decimals in JavaScript can be off by a hair, like
      // 0.1 + 0.2 = 0.30000000000000004, so a tie must not count as a record.)
      records.push({ exerciseId: ex.exerciseId, name: ex.name, kind: 'strength', set: now.strongest, previous: before.strongest });
    }
  });
  return records;
}

// One line for a record: "Bench press: 62.5 kg, your heaviest yet (was 60 kg)".
function recordText(record, unit) {
  if (record.kind === 'weight') {
    return record.name + ': ' + formatWeight(record.set.weightKg, unit) + ', your heaviest yet (was ' + formatWeight(record.previous.weightKg, unit) + ')';
  }
  return record.name + ': ' + formatSet(record.set, unit, record.name) + ', your strongest set yet (was ' + formatSet(record.previous, unit, record.name) + ')';
}

// How many records each workout set, by workout id, for the History list.
// Each workout is compared only with the ones BEFORE it (by date, then start time).
function recordsByWorkout(workouts) {
  const ordered = workouts.slice().sort((a, b) => (a.date + (a.startedAt || '')).localeCompare(b.date + (b.startedAt || '')));
  const counts = {};
  ordered.forEach((workout, index) => {
    // slice(0, index) = every workout BEFORE this one in the sorted list, so each
    // workout is only compared with its past, never with later ones.
    const found = newRecords(workout, ordered.slice(0, index)).length;
    if (found > 0) counts[workout.id] = found;
  });
  return counts;
}

// ---------- Plate calculator ----------
// "What do I put on the bar for 82.5 kg?" Take off the bar, halve what's left
// (each side gets the same), then use the biggest plate that fits, again and
// again. That greedy way gives the fewest plates for normal gym plates.

const PLATES = {
  kg: { bar: 20, plates: [25, 20, 15, 10, 5, 2.5, 1.25] },
  lb: { bar: 45, plates: [45, 35, 25, 10, 5, 2.5] },
};

// target and the answer are in the unit you lift in (kg or lb).
// Returns { bar, perSide: [20, 5, 1.25], leftover } where leftover is what
// couldn't be made with these plates (0 when it fits exactly), or null when
// the target is lighter than the empty bar.
function platesPerSide(target, unit) {
  const setup = PLATES[unit] || PLATES.kg;
  if (!(target >= setup.bar)) return null; // written this way so NaN also gives null
  // Work in hundredths so 2.5 and 1.25 add up without floating-point crumbs.
  let side = Math.round(((target - setup.bar) / 2) * 100);
  const perSide = [];
  setup.plates.forEach((plate) => {
    const size = Math.round(plate * 100);
    while (side >= size) {
      perSide.push(plate);
      side -= size;
    }
  });
  return { bar: setup.bar, perSide, leftover: (side * 2) / 100 };
}

// ---------- Share card ----------
// Everything the share picture needs, worked out here so it can be tested.
// app.js only draws it. Nothing private goes on the card: no account, no
// body weight, only what this one workout was.

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']; // MONTHS is near friendlyDate above
const SHARE_MAX_LINES = 5;

// '2026-12-11' -> 'Friday, Dec 11, 2026'. Built by hand so the card reads the
// same on every computer, whatever its language setting.
function longDate(dateString) {
  const [y, m, d] = dateString.split('-').map(Number);
  const day = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return WEEKDAYS[day] + ', ' + MONTHS[m - 1] + ' ' + d + ', ' + y;
}

// Minutes between start and finish, or null when it can't be trusted
// (missing, backwards, or over 5 hours: probably left open by mistake).
function workoutMinutes(workout) {
  const start = Date.parse(workout.startedAt);
  const end = Date.parse(workout.finishedAt);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
  const minutes = Math.round((end - start) / 60000);
  return minutes >= 1 && minutes <= 300 ? minutes : null;
}

// { title, date, stats: [{ label, value }], lines: [{ name, best, record }],
//   more, recordCount }. `earlier` = workouts before this one (for records).
function shareCardData(workout, earlier, unit) {
  const summary = workoutSummary(workout);
  const minutes = workoutMinutes(workout);
  const recordIds = new Set(newRecords(workout, earlier).map((r) => r.exerciseId));
  const stats = [{ label: 'Sets', value: String(summary.setsDone) }];
  if (summary.volumeKg) stats.push({ label: 'Moved', value: formatWeight(summary.volumeKg, unit) });
  if (minutes) stats.push({ label: 'Time', value: minutes + ' min' });

  const done = workout.exercises.filter((ex) => ex.sets.some((set) => set.done));
  const lines = done.slice(0, SHARE_MAX_LINES).map((ex) => {
    const doneSets = ex.sets.filter((set) => set.done);
    // The heaviest set, and among equal weights the one with more reps.
    const best = doneSets.reduce((a, b) =>
      b.weightKg > a.weightKg || (b.weightKg === a.weightKg && b.reps > a.reps) ? b : a);
    return {
      name: ex.name,
      best: formatSet(best, unit, ex.name) + (doneSets.length > 1 ? '  (' + doneSets.length + ' sets)' : ''),
      record: recordIds.has(ex.exerciseId),
    };
  });
  return {
    title: workout.routineName,
    date: longDate(workout.date),
    stats,
    lines,
    more: Math.max(0, done.length - SHARE_MAX_LINES),
    recordCount: recordIds.size,
  };
}

// ---------- Road to a goal lift ----------
// "When could I bench 100 kg?" Take the best estimated max of each workout
// day, fit a straight line through them ("least squares": the line with the
// smallest total of squared misses) and see where it crosses the goal.
// Progress isn't a straight line forever, so we only guess with enough data.

const GOAL_WINDOW_DAYS = 56; // about 8 weeks
const GOAL_MIN_DAYS = 3; // workout days needed for a guess
const GOAL_MIN_SPAN = 14; // ...spread over at least this many days
const GOAL_MAX_DAYS = 365;

// Best estimated max per workout day, oldest first: [{ date, maxKg }].
function strengthHistory(workouts, exerciseId) {
  const best = {};
  workouts.forEach((workout) => {
    const ex = workout.exercises.find((e) => e.exerciseId === exerciseId);
    if (!ex) return;
    ex.sets.forEach((set) => {
      if (!set.done) return;
      const max = estimatedMax(set.weightKg, set.reps);
      if (max > 0 && (!(workout.date in best) || max > best[workout.date])) best[workout.date] = max;
    });
  });
  return Object.keys(best).sort().map((date) => ({ date, maxKg: best[date] }));
}

// Adds days to 'YYYY-MM-DD' (in UTC, so time zones can't shift it).
function addDaysTo(dateString, days) {
  const [y, m, d] = dateString.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

// Returns one of:
// { status: 'reached', bestKg }            your estimated max is already there
// { status: 'need-more', days, needed }    too few workout days (or too close together)
//   ...plus noWeightedSets: true when you logged enough days but none of the sets count
// { status: 'flat', bestKg, days }         the line isn't going up right now
// { status: 'far', bestKg }                more than a year away at this pace
// { status: 'on-track', bestKg, date, days, perWeekKg }
function goalProjection(workouts, exerciseId, goalKg, todayString) {
  const all = strengthHistory(workouts, exerciseId);
  const bestKg = all.reduce((best, p) => Math.max(best, p.maxKg), 0);
  if (bestKg >= goalKg) return { status: 'reached', bestKg };

  const recent = all.filter((p) => daysBefore(p.date, todayString) <= GOAL_WINDOW_DAYS && daysBefore(p.date, todayString) >= 0);
  const span = recent.length ? daysBefore(recent[0].date, recent[recent.length - 1].date) : 0;
  if (recent.length < GOAL_MIN_DAYS || span < GOAL_MIN_SPAN) {
    // Bodyweight sets (no weight) and sets over 12 reps get no estimated max,
    // so a lift done only that way never counts above. If it WAS logged on
    // enough days, say so, instead of asking for days you already logged.
    const logged = workouts
      .filter((w) => daysBefore(w.date, todayString) <= GOAL_WINDOW_DAYS && daysBefore(w.date, todayString) >= 0)
      .filter((w) => w.exercises.some((e) => e.exerciseId === exerciseId && e.sets.some((set) => set.done)))
      .map((w) => w.date)
      .sort();
    const loggedDays = new Set(logged).size; // a Set drops repeated dates
    const loggedSpan = logged.length ? daysBefore(logged[0], logged[logged.length - 1]) : 0;
    const noWeightedSets = loggedDays >= GOAL_MIN_DAYS && loggedSpan >= GOAL_MIN_SPAN;
    return { status: 'need-more', days: recent.length, needed: GOAL_MIN_DAYS, noWeightedSets };
  }

  // Least squares: x = days before today (negative = past), y = estimated max.
  // "Least squares" draws the straight line that fits the dots best. The slope
  // is how much the line goes up per day: points that are both far right of the
  // average day AND far above the average weight push it up the most.
  const xs = recent.map((p) => -daysBefore(p.date, todayString));
  const ys = recent.map((p) => p.maxKg);
  const meanX = xs.reduce((a, b) => a + b, 0) / xs.length;
  const meanY = ys.reduce((a, b) => a + b, 0) / ys.length;
  let top = 0;
  let bottom = 0;
  xs.forEach((x, i) => {
    top += (x - meanX) * (ys[i] - meanY);
    bottom += (x - meanX) * (x - meanX);
  });
  const slope = top / bottom; // kg per day
  // Under 0.05 kg a week the card would say "0 kg a week", so that's flat too.
  // days = how far back the data goes, for "over the last 3 weeks".
  if (!(slope * 7 >= 0.05)) return { status: 'flat', bestKg, days: daysBefore(recent[0].date, todayString) };

  // The line's value today, then how many days until it reaches the goal.
  // The best-fit line always passes through the average point (meanX, meanY),
  // so from there we follow the slope to x = 0, which is today.
  const todayKg = meanY + slope * (0 - meanX);
  const days = Math.max(1, Math.ceil((goalKg - todayKg) / slope));
  if (days > GOAL_MAX_DAYS) return { status: 'far', bestKg };
  return { status: 'on-track', bestKg, date: addDaysTo(todayString, days), days, perWeekKg: slope * 7 };
}

// One sentence for the Progress card.
// 10 -> "10 days", 30 -> "4 weeks".
function howLong(days) {
  return days < 14 ? plural(days, 'day') : plural(Math.round(days / 7), 'week');
}

function goalText(projection, goalKg, unit) {
  const goal = formatWeight(goalKg, unit);
  const best = (p) => 'your estimated best is ' + formatWeight(p.bestKg, unit);
  switch (projection.status) {
    case 'reached': return 'You can likely lift ' + goal + ' already: ' + best(projection) + '. Time for a new goal?';
    case 'need-more':
      if (projection.noWeightedSets) return 'No date yet: a date needs sets with a weight and 12 reps or fewer.';
      return 'Log this lift on ' + plural(projection.needed, 'day') + ' over at least 2 weeks and a date shows up here.';
    case 'flat': return 'Not climbing over the last ' + howLong(projection.days) + ' (' + best(projection) + '), so no date yet. A plateau is normal.';
    case 'far': return 'More than a year away at this pace (' + best(projection) + ').';
    default:
      return 'At this pace, around ' + longDate(projection.date) + ' (in about ' + howLong(projection.days) +
        '). You gain about ' + formatWeight(projection.perWeekKg, unit) + ' a week. It is a rough guess.';
  }
}

// ---------- Daily reading card ----------

// The card for a day: days since 2026-01-01, wrapped around the list with %.
// Same day = same card on every device, and the list goes in order, so you
// see all of them before one comes back. ((n % len) + len) % len keeps the
// answer positive for dates before 2026, where n is negative.
function cardForDay(cards, todayString) {
  if (!cards.length) return null;
  const n = daysBefore('2026-01-01', todayString);
  return cards[((n % cards.length) + cards.length) % cards.length];
}

// ---------- Food diary ----------
// A food is what you copy from a Nutrition Facts label, for ONE portion:
// { id, name, portion: '3/4 cup', favourite, nutrients: { kcal: 120, protein: 9 } }
// A box left empty on the label form is simply missing from nutrients: "we
// don't know" is not the same as 0, and the totals must not mix them up.
// An entry is one line of the diary. It keeps its own copy of the numbers, so
// editing or deleting a food later never rewrites what you ate last week:
// { id, date, meal, foodId, name, portion, servings, nutrients }

const MEALS = [
  { id: 'breakfast', name: 'Breakfast' },
  { id: 'lunch', name: 'Lunch' },
  { id: 'supper', name: 'Supper' },
  { id: 'snack', name: 'Snacks' },
];

// Same order as a Canadian label, so you can type straight down the list.
// guide = a day's reference amount, from two Health Canada tables (the links
// are in index.html, under "Where the guides come from"). Calories have none
// on purpose: this app shows them but never sets a calorie target.
const NUTRIENTS = [
  { id: 'kcal', name: 'Calories', unit: 'kcal' },
  { id: 'fibre', name: 'Fibre', unit: 'g', guide: 28 },
  { id: 'protein', name: 'Protein', unit: 'g', guide: 56 },
  { id: 'potassium', name: 'Potassium', unit: 'mg', guide: 3400 },
  { id: 'calcium', name: 'Calcium', unit: 'mg', guide: 1300 },
  { id: 'iron', name: 'Iron', unit: 'mg', guide: 18 },
];

const FOOD_LIMITS = { nameLength: 60, portionLength: 40, maxNutrient: 10000, minServings: 0.01, maxServings: 50 };

// "1,5" or "1.5" -> 1.5, an empty box -> null, anything else -> NaN.
// "1,000" is NaN too: it means a thousand to some people and 1 to others, and
// saving 1 mg instead of 1000 would be a silent mistake.
function parseAmount(text) {
  if (/^\s*[1-9]\d{0,2},\d{3}\s*$/.test(text)) return NaN;
  const trimmed = String(text).trim().replace(',', '.');
  if (trimmed === '') return null;
  return /^(\d+\.?\d*|\.\d+)$/.test(trimmed) ? Number(trimmed) : NaN;
}

function isServings(value) {
  return Number.isFinite(value) && value >= FOOD_LIMITS.minServings && value <= FOOD_LIMITS.maxServings;
}

// form: every value is the text of a box: { name, portion, kcal: '120', iron: '' ... }
// Gives { food } or { field, message }, like routineCheck.
function readFoodForm(form) {
  const name = cutText(form.name.trim(), FOOD_LIMITS.nameLength);
  if (!name) return { field: 'name', message: 'Give the food a name.' };
  const nutrients = {};
  for (const nutrient of NUTRIENTS) {
    const value = parseAmount(form[nutrient.id]);
    if (value === null) continue; // not on the label: leave it out
    if (!(value <= FOOD_LIMITS.maxNutrient)) { // NaN fails this test too
      return { field: nutrient.id, message: nutrient.name + ' should be a number up to ' + FOOD_LIMITS.maxNutrient + ' (1000, not 1,000), or empty if the label doesn\'t say.' };
    }
    nutrients[nutrient.id] = value;
  }
  if (Object.keys(nutrients).length === 0) return { field: 'kcal', message: 'Copy at least one number from the label.' };
  return { food: { name, portion: cutText(form.portion.trim(), FOOD_LIMITS.portionLength) || '1 portion', nutrients } };
}

function isValidNutrients(nutrients) {
  return Boolean(nutrients) && typeof nutrients === 'object' && !Array.isArray(nutrients) &&
    Object.values(nutrients).every((v) => Number.isFinite(v) && v >= 0 && v <= FOOD_LIMITS.maxNutrient);
}

// The parts a food and a diary line have in common.
function hasFoodShape(item) {
  return Boolean(item) && typeof item.id === 'string' && item.id !== '' &&
    typeof item.name === 'string' && item.name !== '' && item.name.length <= FOOD_LIMITS.nameLength &&
    typeof item.portion === 'string' && item.portion.length <= FOOD_LIMITS.portionLength &&
    isValidNutrients(item.nutrients);
}

function isValidEntry(entry) {
  return hasFoodShape(entry) && typeof entry.foodId === 'string' && isServings(entry.servings) &&
    isRealDate(entry.date) && MEALS.some((meal) => meal.id === entry.meal);
}

// A recipe is a name and some diary lines without their date and meal:
// { id, name, items: [ { foodId, name, portion, servings, nutrients } ] }
function isValidRecipe(recipe) {
  return Boolean(recipe) && typeof recipe.id === 'string' && recipe.id !== '' &&
    typeof recipe.name === 'string' && recipe.name !== '' && recipe.name.length <= FOOD_LIMITS.nameLength &&
    Array.isArray(recipe.items) && recipe.items.length > 0 &&
    // An item becomes a diary line once it gets an id, a date and a meal, so check it as one.
    recipe.items.every((item) => isValidEntry({ ...item, id: 'x', date: '2027-01-01', meal: 'lunch' }));
}

// Whatever was saved (or sits in a backup file) -> lists we can trust, plus
// how many broken items were left out.
function cleanFoodData(data) {
  const list = (name) => (data && Array.isArray(data[name]) ? data[name] : []);
  const foods = list('foods').filter(hasFoodShape);
  const entries = list('entries').filter(isValidEntry);
  const recipes = list('recipes').filter(isValidRecipe);
  const received = list('foods').length + list('entries').length + list('recipes').length;
  return { foods, entries, recipes, skipped: received - foods.length - entries.length - recipes.length };
}

function makeEntry(food, servings, date, meal, id) {
  return { id, date, meal, foodId: food.id, name: food.name, portion: food.portion, servings, nutrients: { ...food.nutrients } };
}

// The same meal on the closest earlier day that has one, or [] if there is none.
// Usually yesterday, but a skipped breakfast shouldn't break the shortcut.
// Dates written "2027-01-02" sort like words, so < and > work on the text.
function previousMeal(entries, date, meal) {
  const earlier = entries.filter((entry) => entry.meal === meal && entry.date < date);
  const last = earlier.reduce((latest, entry) => (entry.date > latest ? entry.date : latest), '');
  return earlier.filter((entry) => entry.date === last);
}

// Diary lines -> recipe items: the same lines without id, date and meal.
function recipeItems(entries) {
  return entries.map(({ foodId, name, portion, servings, nutrients }) => ({ foodId, name, portion, servings, nutrients: { ...nutrients } }));
}

// Recipe items (or another day's lines) -> new lines for this day and meal.
// times = how many portions of the whole recipe. Gives null if a line would
// end up with a number of portions we don't accept, so nothing odd is saved.
function copyToMeal(items, times, date, meal, makeNewId) {
  const lines = recipeItems(items).map((item) => ({
    ...item, id: makeNewId(), date, meal, servings: Math.round(item.servings * times * 10000) / 10000,
  }));
  return lines.every((line) => isServings(line.servings)) ? lines : null;
}

// Adds up some diary lines: { kcal: { amount: 540, missing: 1 }, ... }.
// missing = how many lines don't give that number.
function nutrientTotals(entries) {
  const totals = {};
  NUTRIENTS.forEach(({ id }) => {
    const known = entries.filter((entry) => id in entry.nutrients);
    totals[id] = {
      amount: known.reduce((sum, entry) => sum + entry.nutrients[id] * entry.servings, 0),
      missing: entries.length - known.length,
    };
  });
  return totals;
}

// The average day over the 7 days ending on a date, counting only the days you
// logged something: an empty day means "didn't write it down", not "ate nothing".
// Gives { days, totals } with totals in the same shape as nutrientTotals.
function weekAverage(entries, lastDate) {
  const firstDate = addDaysTo(lastDate, -6);
  const week = entries.filter((entry) => entry.date >= firstDate && entry.date <= lastDate);
  const days = new Set(week.map((entry) => entry.date)).size; // a Set keeps each date once
  const totals = nutrientTotals(week);
  Object.values(totals).forEach((total) => { total.amount /= days || 1; }); // "|| 1": never divide by 0
  return { days, totals };
}

// "540 kcal", or "540+ kcal" when a food didn't say (the real total is at
// least that). Small numbers keep one decimal: 2.4 mg of iron isn't 2.
function nutrientText(total, unit) {
  const amount = total.amount < 10 ? Math.round(total.amount * 10) / 10 : Math.round(total.amount);
  return amount + (total.missing > 0 ? '+' : '') + ' ' + unit;
}

// How full a bar is, 0 to 100. It stops at 100: past the guide is not "over",
// so nothing changes colour and nothing sticks out.
function guidePercent(amount, guide) {
  return Math.min(100, (amount / guide) * 100);
}

// Foods matching every word typed: favourites first, then the ones you logged
// most recently, then the rest by name.
function searchFoods(foods, entries, query) {
  const words = simplify(query).split(/\s+/).filter(Boolean);
  const lastUse = new Map(); // food id -> position of its latest diary line
  entries.forEach((entry, index) => lastUse.set(entry.foodId, index));
  const used = (food) => (lastUse.has(food.id) ? lastUse.get(food.id) : -1);
  return foods
    .filter((food) => words.every((word) => simplify(food.name).includes(word)))
    .sort((a, b) => Number(b.favourite === true) - Number(a.favourite === true) ||
      used(b) - used(a) || a.name.localeCompare(b.name));
}

// Lets tests.js (which runs in Node, not a browser) use these functions.
// In the browser, "module" doesn't exist, so this part is skipped.

// ---------- Keyboard and focus helpers (accessibility pass 2) ----------

// After an item leaves a list, which one should get the keyboard focus? The one
// that slid into its place, or the one before if it was last, or null when the
// list is empty (the caller then focuses the list's heading). Otherwise focus
// falls back to the top of the page and you lose your place.
function neighbourAfterRemoval(ids, removedId) {
  const index = ids.indexOf(removedId);
  if (index === -1) return null;
  if (index + 1 < ids.length) return ids[index + 1];
  if (index > 0) return ids[index - 1];
  return null;
}

// A screen reader only reads a live region (role="status") when its text
// CHANGES: "Copied." twice in a row would be silent the second time. A
// no-break space at the end makes the text new for the browser, same to the ear.
function freshMessage(previous, next) {
  if (next === '') return '';
  return previous === next ? next + '\u00a0' : next;
}

// Builds a CSS selector like [data-post="p1"][data-action="vote"] from pairs,
// so app.js can find "the same button" again after a list is redrawn.
// Quotes and backslashes in a value are escaped so a strange id can't break it.
function attributeSelector(pairs) {
  return pairs
    .filter(([, value]) => value !== null && value !== undefined && value !== '')
    .map(([name, value]) => '[' + name + '="' + String(value).replace(/["\\]/g, '\\$&').replace(/[\n\r\f]/g, (c) => '\\' + c.charCodeAt(0).toString(16) + ' ') + '"]')
    .join('');
}

// What a screen reader hears after typing in the exercise search. Short on
// purpose: it's read once the typing pauses, not on every letter.
function searchResultsText(found, shown) {
  if (found === 0) return 'No exercise matches. You can add it as your own.';
  if (found === 1) return '1 exercise found.';
  if (found > shown) return found + ' exercises found, showing the first ' + shown + '.';
  return found + ' exercises found.';
}

if (typeof module !== 'undefined') {
  module.exports = {
    routineCheck, publishCheck, commentCheck,
    neighbourAfterRemoval, freshMessage, attributeSelector, searchResultsText,
    cardForDay,
    MEALS, NUTRIENTS, FOOD_LIMITS, parseAmount, readFoodForm, cleanFoodData, makeEntry,
    nutrientTotals, nutrientText, guidePercent, searchFoods,
    weekAverage, previousMeal, recipeItems, copyToMeal,
    cutText,
    addDaysTo,
    strengthHistory,
    goalProjection,
    goalText,
    longDate,
    workoutMinutes,
    shareCardData,
    estimatedMax,
    newRecords,
    recordText,
    recordsByWorkout,
    PLATES,
    platesPerSide,
    firstSteps,
    showFirstSteps,
    appName,
    searchExercises,
    LIMITS,
    customExercise,
    canAddCustom,
    makeRoutineExercise,
    withSetsAndReps,
    parseWholeNumber,
    routineProblem,
    doubledExercise,
    isValidRoutine,
    moveItem,
    removeAt,
    upsertById,
    deepCopy,
    forkRoutine,
    copyName,
    routineSummary,
    plural,
    formatSeconds,
    kgToUnit,
    unitToKg,
    formatWeight,
    typedWeightToKg,
    carryWeight,
    isTimed,
    formatSet,
    parseWeight,
    localDateString,
    isRealDate,
    friendlyDate,
    startWorkout,
    extraSet,
    extraExercise,
    workoutSummary,
    workoutProblem,
    isValidWorkout,
    fixWorkout,
    sortNewestFirst,
    lastTimeFor,
    lastSetText,
    secondsLeft,
    adjustRestEnd,
    setsDonePercent,
    loggedExercises,
    bestWeightHistory,
    cleanSettings,
    isProteinGuide,
    guideFor,
    makeBackup,
    readBackup,
    mergeById,
    LINK_MAX_LENGTH,
    toBase64Url,
    routineToLink,
    routineFromHash,
    freeName,
    routineFromLink,
    copySplit,
    wordCount,
    progressionHint,
    progressionText,
    isSyncableId,
    snapshotOf,
    diffById,
    withPendingChanges,
    itemsToUpload,
    makeLatestTracker,
    COMMUNITY,
    publishProblem,
    publicRoutine,
    cleanPost,
    routineFromPost,
    myPostFor,
    withVote,
    COMMENT_LENGTH,
    commentProblem,
    cleanComment,
    lineageOf,
    forkCountText,
    REPORT_REASONS,
    REPORT_NOTE_LENGTH,
    reportReasonLabel,
    reportProblem,
    cleanReport,
    MUSCLE_GUIDE_SETS,
    daysBefore,
    weeklyMuscleSets,
    muscleShade,
    setsText,
    recentMuscles,
    daysAgoText,
  };
}
