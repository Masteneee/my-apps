// logic.js: pure functions only. They take inputs and return an output, and
// never touch the page or storage. That's what makes them easy to test.
// Weights are always stored in kilograms; the display unit is a setting.

function appName() {
  return 'Rep Book';
}

// ---------- Exercises (task 1.1) ----------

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

// ---------- Routines (tasks 1.2 to 1.4) ----------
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
function routineProblem(routine) {
  const name = String(routine.name || '').trim();
  if (name === '') return 'Give the routine a name.';
  if (name.length > LIMITS.nameLength) return 'Keep the name under ' + LIMITS.nameLength + ' characters.';
  if (!Array.isArray(routine.exercises) || routine.exercises.length === 0) return 'Add at least one exercise.';
  if (routine.exercises.length > LIMITS.maxExercises) return 'That is a lot of exercises: keep it to ' + LIMITS.maxExercises + '.';
  return '';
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

// Task 1.4: "Make a copy". The copy remembers where it came from.
function forkRoutine(original, newId, nowIso) {
  const copy = deepCopy(original);
  copy.id = newId;
  copy.name = copyName(original.name);
  copy.createdAt = nowIso;
  copy.forkedFrom = { id: original.id, name: original.name };
  return copy;
}

// "Push day" -> "Push day (copy)", trimmed so it stays under the name limit.
function copyName(name) {
  const suffix = ' (copy)';
  return String(name).slice(0, LIMITS.nameLength - suffix.length) + suffix;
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

// Lets tests.js (which runs in Node, not a browser) use these functions.
// In the browser, "module" doesn't exist, so this part is skipped.
if (typeof module !== 'undefined') {
  module.exports = {
    appName,
    simplify,
    searchExercises,
    LIMITS,
    makeRoutineExercise,
    withSetsAndReps,
    parseWholeNumber,
    routineProblem,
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
  };
}
