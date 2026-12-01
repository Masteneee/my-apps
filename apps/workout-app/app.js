// app.js: everything you see and click. It reads and saves data through
// storage.js and does math through logic.js, but never touches localStorage.

// ---------- Small helpers ----------

// Shortcut for document.getElementById.
function $(id) {
  return document.getElementById(id);
}

// Builds an element: el('button', { class: 'primary', type: 'button' }, 'Save').
// Text goes in with textContent, never innerHTML, so a routine called
// "<b>hi</b>" shows those characters instead of being run as HTML.
function el(tag, attributes, children) {
  const node = document.createElement(tag);
  Object.entries(attributes || {}).forEach(([name, value]) => {
    if (value === false || value === null || value === undefined) return;
    if (name === 'hidden') node.hidden = Boolean(value);
    else node.setAttribute(name, value === true ? '' : String(value));
  });
  [].concat(children === undefined ? [] : children).forEach((child) => {
    if (child === null || child === undefined || child === false) return;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  });
  return node;
}

// A unique-enough id: the time in base 36 plus a few random characters.
function makeId(prefix) {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

// ---------- Tabs ----------
// Each tab button controls the panel named in its aria-controls attribute.
function showTab(tabButton) {
  document.querySelectorAll('[role="tab"]').forEach((button) => {
    const isThisOne = button === tabButton;
    button.setAttribute('aria-selected', String(isThisOne));
    $(button.getAttribute('aria-controls')).hidden = !isThisOne;
  });
  window.scrollTo(0, 0);
}

document.querySelectorAll('[role="tab"]').forEach((button) => {
  button.addEventListener('click', () => showTab(button));
});

// ---------- App state ----------
// The data the page shows. We load it once, change it in memory, and save it
// back through storage.js after every change.
const state = {
  routines: loadRoutines(),
  draft: null,          // the routine being edited (a copy), or null
  confirmDeleteId: null, // which routine shows "Delete? Keep it / Delete"
};

function saveAllRoutines() {
  if (!saveRoutines(state.routines)) {
    alertCalm('Could not save on this browser (storage is full or blocked).');
  }
}

// A calm message above the routines list instead of a pop-up.
function alertCalm(text) {
  $('routines-message').textContent = text;
}

// ---------- Routine list (tasks 1.2 to 1.4) ----------

function renderRoutines() {
  const list = $('routine-list');
  list.replaceChildren();
  $('routines-empty').hidden = state.routines.length > 0;

  state.routines.forEach((routine) => {
    const confirming = state.confirmDeleteId === routine.id;
    const card = el('li', { class: 'card routine-card', 'data-id': routine.id }, [
      el('h3', {}, routine.name),
      routine.forkedFrom ? el('p', { class: 'forked' }, 'Forked from ' + routine.forkedFrom.name) : null,
      el('p', { class: 'muted' }, routineSummary(routine)),
      el('p', { class: 'exercise-names' }, routine.exercises.map((ex) => ex.name).join(', ')),
      el('div', { class: 'button-row', hidden: confirming }, [
        el('button', { type: 'button', class: 'primary', 'data-action': 'start' }, 'Start'),
        el('button', { type: 'button', class: 'secondary', 'data-action': 'edit' }, 'Edit'),
        el('button', { type: 'button', class: 'secondary', 'data-action': 'fork' }, 'Make a copy'),
        el('button', { type: 'button', class: 'quiet', 'data-action': 'delete' }, 'Delete'),
      ]),
      // Task 1.3: the confirm step lives inside the card, not in a browser
      // pop-up, and the safe choice ("Keep it") comes first.
      confirming ? el('div', { class: 'confirm', role: 'group', 'aria-label': 'Confirm delete' }, [
        el('p', {}, 'Delete "' + routine.name + '"? Workouts you already logged stay in your history.'),
        el('div', { class: 'button-row' }, [
          el('button', { type: 'button', class: 'secondary', 'data-action': 'keep' }, 'Keep it'),
          el('button', { type: 'button', class: 'danger', 'data-action': 'confirm-delete' }, 'Delete'),
        ]),
      ]) : null,
    ]);
    list.append(card);
  });

  if (state.confirmDeleteId) {
    const keep = list.querySelector('[data-action="keep"]');
    if (keep) keep.focus();
  }
}

// One click listener for the whole list ("event delegation"): we look at
// which button was clicked and which card it's in, instead of adding a
// listener to every single button.
$('routine-list').addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const id = button.closest('[data-id]').getAttribute('data-id');
  const routine = state.routines.find((r) => r.id === id);
  if (!routine) return;
  const action = button.getAttribute('data-action');

  if (action === 'edit') openEditor(routine);
  if (action === 'start' && typeof startWorkoutFor === 'function') startWorkoutFor(routine);
  if (action === 'fork') {
    const copy = forkRoutine(routine, makeId('r'), new Date().toISOString());
    // Put the copy right under the original so you can see it appear.
    const index = state.routines.indexOf(routine);
    state.routines.splice(index + 1, 0, copy);
    saveAllRoutines();
    renderRoutines();
  }
  if (action === 'delete') {
    state.confirmDeleteId = id;
    renderRoutines();
  }
  if (action === 'keep') {
    state.confirmDeleteId = null;
    renderRoutines();
  }
  if (action === 'confirm-delete') {
    state.routines = state.routines.filter((r) => r.id !== id);
    state.confirmDeleteId = null;
    saveAllRoutines();
    renderRoutines();
  }
});

// ---------- Editor (tasks 1.2 and 1.3) ----------

// Opens the editor on a COPY of the routine, so Cancel can just throw the
// copy away and the saved routine never changed.
function openEditor(routine) {
  state.draft = routine
    ? deepCopy(routine)
    : { id: makeId('r'), name: '', createdAt: new Date().toISOString(), forkedFrom: null, exercises: [] };
  $('editor-title').textContent = routine ? 'Edit routine' : 'New routine';
  $('routine-name').value = state.draft.name;
  $('exercise-search').value = '';
  $('editor-message').textContent = '';
  $('routine-list-view').hidden = true;
  $('routine-editor').hidden = false;
  renderDraft();
  renderSearchResults();
  $('routine-name').focus();
}

function closeEditor() {
  state.draft = null;
  $('routine-editor').hidden = true;
  $('routine-list-view').hidden = false;
  renderRoutines();
}

// Draws the exercises in the draft, each with sets / reps / rest boxes and
// up, down and remove buttons.
function renderDraft() {
  const list = $('editor-exercises');
  list.replaceChildren();
  const exercises = state.draft.exercises;
  $('editor-no-exercises').hidden = exercises.length > 0;

  exercises.forEach((ex, index) => {
    const sets = ex.sets.length;
    const reps = ex.sets.length ? ex.sets[0].reps : 10;
    list.append(el('li', { class: 'editor-row', 'data-index': index }, [
      el('div', { class: 'editor-row-head' }, [
        el('span', { class: 'editor-row-name' }, ex.name),
        el('span', { class: 'chip' }, ex.muscle),
      ]),
      el('div', { class: 'number-fields' }, [
        numberField('Sets', 'sets', sets),
        numberField('Reps', 'reps', reps),
        numberField('Rest (sec)', 'rest', ex.restSec),
      ]),
      el('div', { class: 'button-row compact' }, [
        el('button', { type: 'button', class: 'secondary', 'data-move': '-1', disabled: index === 0, 'aria-label': 'Move ' + ex.name + ' up' }, '↑ Up'),
        el('button', { type: 'button', class: 'secondary', 'data-move': '1', disabled: index === exercises.length - 1, 'aria-label': 'Move ' + ex.name + ' down' }, '↓ Down'),
        el('button', { type: 'button', class: 'quiet', 'data-remove': 'yes', 'aria-label': 'Remove ' + ex.name }, 'Remove'),
      ]),
    ]));
  });
}

// inputmode="numeric" shows the number keypad on phones.
function numberField(label, field, value) {
  return el('label', { class: 'field small-field' }, [
    el('span', {}, label),
    el('input', { type: 'text', inputmode: 'numeric', 'data-field': field, value: String(value), maxlength: 3 }),
  ]);
}

// Reads every sets / reps / rest box back into the draft. Returns '' if all
// are fine, or a sentence about the first one that isn't.
function syncDraftFromInputs() {
  state.draft.name = $('routine-name').value.trim();
  let problem = '';
  document.querySelectorAll('#editor-exercises .editor-row').forEach((row) => {
    const index = Number(row.getAttribute('data-index'));
    const ex = state.draft.exercises[index];
    const read = (field) => row.querySelector('[data-field="' + field + '"]');
    const sets = parseWholeNumber(read('sets').value, 1, LIMITS.maxSets);
    const reps = parseWholeNumber(read('reps').value, 1, LIMITS.maxReps);
    const rest = parseWholeNumber(read('rest').value, 0, LIMITS.maxRestSec);
    read('sets').setAttribute('aria-invalid', String(sets === null));
    read('reps').setAttribute('aria-invalid', String(reps === null));
    read('rest').setAttribute('aria-invalid', String(rest === null));
    if (!problem && sets === null) problem = ex.name + ': sets should be 1 to ' + LIMITS.maxSets + '.';
    if (!problem && reps === null) problem = ex.name + ': reps should be 1 to ' + LIMITS.maxReps + '.';
    if (!problem && rest === null) problem = ex.name + ': rest should be 0 to ' + LIMITS.maxRestSec + ' seconds.';
    // Only keep numbers that make sense; a bad box keeps the old value.
    if (sets !== null && reps !== null) state.draft.exercises[index] = withSetsAndReps(ex, sets, reps);
    if (rest !== null) state.draft.exercises[index].restSec = rest;
  });
  return problem;
}

$('editor-exercises').addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  syncDraftFromInputs(); // keep what was typed before redrawing
  const index = Number(button.closest('[data-index]').getAttribute('data-index'));
  if (button.hasAttribute('data-move')) {
    const direction = Number(button.getAttribute('data-move'));
    state.draft.exercises = moveItem(state.draft.exercises, index, direction);
    renderDraft();
    // Keep the focus on the same button of the moved row, so tapping "Up"
    // three times moves the exercise three places.
    const moved = document.querySelector('#editor-exercises [data-index="' + (index + direction) + '"] [data-move="' + direction + '"]');
    if (moved && !moved.disabled) moved.focus();
  }
  if (button.hasAttribute('data-remove')) {
    state.draft.exercises = removeAt(state.draft.exercises, index);
    renderDraft();
  }
});

// Task 1.1: search results. Shows at most 8 so the list stays short on a phone.
function renderSearchResults() {
  const results = $('exercise-results');
  results.replaceChildren();
  const query = $('exercise-search').value;
  if (query.trim() === '') return;
  const found = searchExercises(EXERCISES, query);
  if (found.length === 0) {
    results.append(el('li', { class: 'empty-note' }, 'Nothing matches "' + query.trim() + '".'));
    return;
  }
  found.slice(0, 8).forEach((exercise) => {
    results.append(el('li', {}, el('button', { type: 'button', class: 'result', 'data-exercise': exercise.id }, [
      el('span', {}, exercise.name),
      el('span', { class: 'muted' }, exercise.muscle + ' · ' + exercise.equipment),
    ])));
  });
}

$('exercise-search').addEventListener('input', renderSearchResults);

$('exercise-results').addEventListener('click', (event) => {
  const button = event.target.closest('[data-exercise]');
  if (!button) return;
  syncDraftFromInputs();
  if (state.draft.exercises.length >= LIMITS.maxExercises) {
    $('editor-message').textContent = 'That is a lot of exercises: keep it to ' + LIMITS.maxExercises + '.';
    return;
  }
  const exercise = EXERCISES.find((e) => e.id === button.getAttribute('data-exercise'));
  // Default: 3 sets of 10 with 90 seconds of rest, a common starting point.
  state.draft.exercises.push(makeRoutineExercise(exercise, 3, 10, 90));
  $('exercise-search').value = '';
  $('editor-message').textContent = exercise.name + ' added.';
  renderSearchResults();
  renderDraft();
  $('exercise-search').focus();
});

$('new-routine').addEventListener('click', () => openEditor(null));
$('cancel-edit').addEventListener('click', closeEditor);

$('save-routine').addEventListener('click', () => {
  const problem = syncDraftFromInputs() || routineProblem(state.draft);
  if (problem) {
    $('editor-message').textContent = problem;
    return;
  }
  state.routines = upsertById(state.routines, state.draft);
  saveAllRoutines();
  closeEditor();
});

renderRoutines();
