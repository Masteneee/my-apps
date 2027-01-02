// app.js: everything you see and click. It reads and saves data through
// storage.js and does math through logic.js, but never touches localStorage.

// ---------- Small helpers ----------

const SAVE_FAILED = 'Could not save on this browser (storage is full or blocked).';

// Smooth scrolling is motion too: people who ask their device for less motion
// get an instant jump instead. Called each time, so a setting changed while the
// page is open still counts.
function scrollMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
}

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

// ---------- Focus and announcements (accessibility pass 2) ----------

// Says a short sentence to screen readers through the one #announcer region.
// freshMessage (logic.js) makes the same sentence twice still count as new.
function announce(text) {
  const box = $('announcer');
  box.textContent = freshMessage(box.textContent, text);
}

// Headings aren't focusable. tabindex="-1" lets JavaScript focus one (to give
// the keyboard a place to land after a card closes) without adding a Tab stop.
function focusHeading(heading) {
  if (!heading) return;
  if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
  heading.focus();
}

// Marks a box as wrong for screen readers (aria-invalid) and ties the message
// to it (aria-describedby), then puts the cursor in it.
function markInvalid(input, messageElement) {
  input.setAttribute('aria-invalid', 'true');
  if (messageElement && messageElement.id) input.setAttribute('aria-describedby', messageElement.id);
  input.focus();
}
// Typing in a marked box takes the mark off (the message stays until the next try).
document.addEventListener('input', (event) => {
  if (event.target.getAttribute && event.target.getAttribute('aria-invalid') === 'true' &&
      event.target.hasAttribute('aria-describedby')) {
    event.target.removeAttribute('aria-invalid');
    event.target.removeAttribute('aria-describedby');
  }
});

// Lists here are redrawn from scratch after most clicks, which throws away the
// button that had focus. These two remember "which button was it" as a
// selector (its card's id plus its own data-action...) and find its twin in
// the new list. attributeSelector is in logic.js.
const FOCUS_CARD_ATTRIBUTES = ['data-meal', 'data-post', 'data-comment', 'data-report', 'data-id', 'data-index'];
const FOCUS_OWN_ATTRIBUTES = ['data-action', 'data-kind', 'data-id', 'name', 'data-move', 'data-remove'];
function rememberFocus(list) {
  const active = document.activeElement;
  if (!active || !list.contains(active)) return null;
  const pairs = [];
  // Every card around the button counts (a comment inside a post, say).
  let node = active.parentElement;
  const cardParts = [];
  while (node && node !== list) {
    for (const name of FOCUS_CARD_ATTRIBUTES) {
      if (node.hasAttribute(name)) { cardParts.unshift(attributeSelector([[name, node.getAttribute(name)]])); break; }
    }
    node = node.parentElement;
  }
  for (const name of FOCUS_OWN_ATTRIBUTES) {
    if (active.hasAttribute(name)) pairs.push([name, active.getAttribute(name)]);
  }
  if (pairs.length === 0) return null;
  return cardParts.concat(active.tagName.toLowerCase() + attributeSelector(pairs)).join(' ');
}
function restoreFocus(list, selector) {
  if (!selector) return false;
  const twin = list.querySelector(selector);
  if (!twin || twin.disabled || twin.closest('[hidden]')) return false;
  twin.focus();
  return true;
}

// ---------- Tabs ----------
// Each tab button controls the panel named in its aria-controls attribute.
function showTab(tabButton) {
  document.querySelectorAll('[role="tab"]').forEach((button) => {
    const isThisOne = button === tabButton;
    button.setAttribute('aria-selected', String(isThisOne));
    // "Roving tabindex": only the open tab is in the Tab order (0); the others
    // get -1. The Tab key jumps past the whole bar in one press, and the arrow
    // keys move between tabs (below). That's how screen readers expect tabs.
    button.tabIndex = isThisOne ? 0 : -1;
    $(button.getAttribute('aria-controls')).hidden = !isThisOne;
  });
  window.scrollTo(0, 0);
}

const tabButtons = [...document.querySelectorAll('[role="tab"]')];
tabButtons.forEach((button) => {
  button.addEventListener('click', () => showTab(button));
  // Arrow keys: next/previous tab (wrapping around), Home/End: first/last.
  button.addEventListener('keydown', (event) => {
    const i = tabButtons.indexOf(button);
    const n = tabButtons.length;
    const target = {
      ArrowRight: tabButtons[(i + 1) % n],
      ArrowLeft: tabButtons[(i - 1 + n) % n],
      Home: tabButtons[0],
      End: tabButtons[n - 1],
    }[event.key];
    if (!target) return;
    event.preventDefault(); // stop the page from scrolling sideways
    showTab(target);
    target.focus();
  });
});
// Set the starting tabindex to match whichever tab is open in the HTML.
showTab(tabButtons.find((b) => b.getAttribute('aria-selected') === 'true') ?? tabButtons[0]);

// ---------- App state ----------
// The data the page shows. We load it once, change it in memory, and save it
// back through storage.js after every change.
const state = {
  routines: loadRoutines(),
  workouts: loadWorkouts(),         // finished workouts
  active: loadActiveWorkout(),      // the workout in progress, or null
  settings: loadSettings(),         // { unit: 'kg' or 'lb' }
  draft: null,          // the routine being edited (a copy), or null
  confirmDeleteId: null, // which routine shows "Delete? Keep it / Delete"
};

function saveAllRoutines() {
  const saved = saveRoutines(state.routines);
  if (!saved) alertCalm(SAVE_FAILED);
  renderStartCard(); // the "Start a workout" dropdown lists the routines
  return saved;
}

// A calm message above the routines list instead of a pop-up.
function alertCalm(text) {
  $('routines-message').textContent = text;
}

// ---------- Routine list ----------

// "Three things to start". The rules are in logic.js (firstSteps); this only
// draws the card and handles its buttons.
function renderFirstSteps() {
  const steps = firstSteps({ routineCount: state.routines.length, workoutCount: state.workouts.length });
  const show = showFirstSteps(steps, loadFirstStepsHidden());
  $('first-steps').hidden = !show;
  if (!show) return;
  const left = steps.filter((step) => !step.done).length;
  $('first-steps-left').textContent = left === 1 ? 'One left.' : left + ' left.';
  $('first-steps-list').replaceChildren(...steps.map((step, index) => el('li', { class: step.done ? 'done' : '' }, [
    // The number on a little plate, or a tick once done. Decoration only:
    // the "(done)" text is what a screen reader hears.
    el('span', { class: 'step-badge', 'aria-hidden': 'true' }, step.done ? '✓' : String(index + 1)),
    el('div', {}, [
      step.done
        ? el('span', { class: 'step-label' }, [step.label, el('span', { class: 'visually-hidden' }, ' (done)')])
        : el('button', { type: 'button', class: 'step-label link-button', 'data-step': step.id }, step.label),
      step.done ? null : el('p', { class: 'muted small' }, step.hint),
    ]),
  ])));
}

$('first-steps-list').addEventListener('click', (event) => {
  const button = event.target.closest('[data-step]');
  if (!button) return;
  // No routine yet: the starter splits are the quickest start.
  if (button.dataset.step === 'routine' || state.routines.length === 0) {
    $('split-list').scrollIntoView({ behavior: scrollMotion(), block: 'start' });
    // Move the keyboard there too, not just the screen.
    const firstCopy = $('split-list').querySelector('[data-copy-split]');
    if (firstCopy) firstCopy.focus({ preventScroll: true });
  } else {
    showTab($('tab-log'));
    focusHeading($('start-title')); // the button you pressed is in a hidden tab now
  }
});
$('first-steps-hide').addEventListener('click', () => {
  saveFirstStepsHidden();
  $('first-steps').hidden = true;
  focusHeading($('routines-title')); // the Hide button just vanished
});

function renderRoutines() {
  renderFirstSteps();
  const list = $('routine-list');
  list.replaceChildren();
  $('routines-empty').hidden = state.routines.length > 0;

  state.routines.forEach((routine) => {
    const confirming = state.confirmDeleteId === routine.id;
    const card = el('li', { class: 'card routine-card', 'data-id': routine.id }, [
      el('h3', {}, routine.name),
      routine.forkedFrom ? el('p', { class: 'forked' }, (routine.forkedFrom.community ? 'From the community: ' : 'Forked from ') + routine.forkedFrom.name) : null,
      el('p', { class: 'muted' }, routineSummary(routine)),
      el('p', { class: 'exercise-names' }, routine.exercises.map((ex) => ex.name).join(', ')),
      el('div', { class: 'button-row', hidden: confirming }, [
        el('button', { type: 'button', class: 'primary', 'data-action': 'start' }, 'Start'),
        el('button', { type: 'button', class: 'secondary', 'data-action': 'edit' }, 'Edit'),
        el('button', { type: 'button', class: 'secondary', 'data-action': 'fork' }, 'Make a copy'),
        // Works with or without accounts, no server needed.
        el('button', { type: 'button', class: 'secondary', 'data-action': 'link' }, 'Copy link'),
        // Only when online accounts exist in this copy of the app.
        cloudIsOn() ? el('button', { type: 'button', class: 'secondary', 'data-action': 'share' }, 'Share') : null,
        el('button', { type: 'button', class: 'quiet', 'data-action': 'delete' }, 'Delete'),
      ]),
      // The confirm step lives inside the card, not in a browser pop-up, and
      // the safe choice ("Keep it") comes first.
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

// Puts focus on one button of one routine card (after a redraw).
function focusRoutineButton(routineId, action) {
  const button = $('routine-list').querySelector(attributeSelector([['data-id', routineId]]) + ' ' +
    attributeSelector([['data-action', action]]));
  if (button) button.focus();
  return Boolean(button);
}

// Escape in "Delete this routine?" means "Keep it".
$('routine-list').addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || !state.confirmDeleteId) return;
  const id = state.confirmDeleteId;
  state.confirmDeleteId = null;
  renderRoutines();
  focusRoutineButton(id, 'delete');
});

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
  if (action === 'start') startWorkoutFor(routine);
  if (action === 'share') openShareForm(routine);
  if (action === 'link') copyRoutineLink(routine);
  if (action === 'fork') {
    const copy = forkRoutine(routine, makeId('r'), new Date().toISOString());
    // Put the copy right under the original so you can see it appear.
    const index = state.routines.indexOf(routine);
    state.routines.splice(index + 1, 0, copy);
    saveAllRoutines();
    renderRoutines();
    announce('Copy added: ' + copy.name + '.');
    focusRoutineButton(id, 'fork'); // the list was redrawn: same button, new element
  }
  if (action === 'delete') {
    state.confirmDeleteId = id;
    renderRoutines();
  }
  if (action === 'keep') {
    state.confirmDeleteId = null;
    renderRoutines();
    focusRoutineButton(id, 'delete'); // back where you started
  }
  if (action === 'confirm-delete') {
    const ids = state.routines.map((r) => r.id);
    state.routines = state.routines.filter((r) => r.id !== id);
    state.confirmDeleteId = null;
    saveAllRoutines();
    renderRoutines();
    announce('Deleted "' + routine.name + '".');
    // Land on the routine that took its place, or the heading if none are left.
    const nextId = neighbourAfterRemoval(ids, id);
    if (nextId === null || !focusRoutineButton(nextId, 'delete')) focusHeading($('routines-title'));
  }
});

// ---------- Share a routine by link ----------
// The routine rides inside the link (logic.js routineToLink), so a friend
// can copy it with no account and no server.

async function copyRoutineLink(routine) {
  const link = routineToLink(routine, location.href);
  const box = $('routine-link-box');
  try {
    // The clipboard can say no (old browser, permission refused), which
    // lands in catch below.
    await navigator.clipboard.writeText(link);
    box.hidden = true;
    $('routines-message').textContent = freshMessage($('routines-message').textContent, 'Link to "' + routine.name + '" copied. Send it to a friend.');
  } catch (error) {
    box.value = link;
    box.hidden = false;
    box.select();
    $('routines-message').textContent = 'Copy this link by hand and send it to a friend:';
  }
}

let linkedRoutine = null; // the routine from a "#routine=" link, waiting for Add or Dismiss

// Runs when the page opens (and if the hash changes): is there a shared routine?
function checkRoutineLink() {
  const result = routineFromHash(location.hash);
  if (!result) return; // a normal visit
  if (result.error) {
    $('routines-message').textContent = result.error; // calm message, nothing saved
    return;
  }
  linkedRoutine = result.routine;
  $('link-card-text').textContent = linkedRoutine.name + ': ' +
    plural(linkedRoutine.exercises.length, 'exercise') + '. Add to my routines?';
  $('link-card').hidden = false;
  showTab($('tab-routines'));
}

// Takes "#routine=..." out of the address bar, so a reload doesn't ask again.
function forgetRoutineLink() {
  history.replaceState(null, '', location.pathname + location.search);
  linkedRoutine = null;
  $('link-card').hidden = true;
}

$('link-add').addEventListener('click', () => {
  // Fresh id and a free name, like any other copy.
  const routine = routineFromLink(linkedRoutine, state.routines, makeId('r'), new Date().toISOString());
  state.routines.push(routine);
  saveAllRoutines();
  renderRoutines();
  $('routines-message').textContent = 'Added "' + routine.name + '" to your routines.';
  forgetRoutineLink();
  focusRoutineButton(routine.id, 'start') || focusHeading($('routines-title'));
});
$('link-dismiss').addEventListener('click', () => {
  forgetRoutineLink();
  focusHeading($('routines-title')); // the card (and this button) just hid
});
window.addEventListener('hashchange', checkRoutineLink);

// ---------- Editor ----------

// Opens the editor on a COPY of the routine, so Cancel can just throw the
// copy away and the saved routine never changed.
// What opened the editor (New routine, or a routine's Edit), so Cancel and
// Save can put the keyboard back there.
let editorOpener = null;
function openEditor(routine) {
  editorOpener = routine ? { id: routine.id, action: 'edit' } : { id: null, action: 'new' };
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

function closeEditor(savedId) {
  // A pending "N exercises found" would be read after the editor is gone.
  clearTimeout(searchAnnounceTimer);
  state.draft = null;
  $('routine-editor').hidden = true;
  $('routine-list-view').hidden = false;
  renderRoutines();
  // Back to the routine you edited or saved, else to New routine.
  const target = typeof savedId === 'string' ? savedId : editorOpener && editorOpener.id;
  editorOpener = null;
  if (!target || !focusRoutineButton(target, 'edit')) $('new-routine').focus();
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
        // Your own exercises have no muscle: no empty chip.
        ex.muscle ? el('span', { class: 'chip' }, ex.muscle) : null,
      ]),
      el('div', { class: 'number-fields' }, [
        numberField('Sets', 'sets', sets),
        // A held exercise ("Plank (seconds)") counts seconds in this box.
        numberField(isTimed(ex.name) ? 'Seconds' : 'Reps', 'reps', reps),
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
    if (!problem && reps === null) problem = ex.name + ': ' + (isTimed(ex.name) ? 'seconds' : 'reps') + ' should be 1 to ' + LIMITS.maxReps + '.';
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
    const row = document.querySelector('#editor-exercises [data-index="' + (index + direction) + '"]');
    const moved = row && row.querySelector('[data-move="' + direction + '"]');
    // At the top (or bottom) that button is disabled and can't hold focus:
    // use the other arrow of the same row instead of losing focus.
    const other = row && row.querySelector('[data-move="' + -direction + '"]');
    if (moved && !moved.disabled) moved.focus();
    else if (other) other.focus();
    announce(state.draft.exercises[index + direction].name + ' moved to place ' + (index + direction + 1) + '.');
  }
  if (button.hasAttribute('data-remove')) {
    const removedName = state.draft.exercises[index].name;
    state.draft.exercises = removeAt(state.draft.exercises, index);
    renderDraft();
    announce(removedName + ' removed.');
    // Same place in the list (the next exercise slid up), or the one before, or the search box.
    const rows = document.querySelectorAll('#editor-exercises [data-remove]');
    const next = rows[Math.min(index, rows.length - 1)];
    if (next) next.focus();
    else $('exercise-search').focus();
  }
});

function renderSearchResults() {
  drawExerciseResults($('exercise-results'), $('exercise-search').value);
}

// Search results. Shows at most 8 so the list stays short on a phone.
// Used by the routine editor and by "Add an exercise" during a workout.
function drawExerciseResults(results, query) {
  results.replaceChildren();
  if (query.trim() === '') return;
  const found = searchExercises(EXERCISES, query);
  if (found.length === 0) {
    results.append(el('li', { class: 'empty-note' }, 'Nothing matches "' + query.trim() + '".'));
  }
  found.slice(0, 8).forEach((exercise) => {
    results.append(el('li', {}, el('button', { type: 'button', class: 'result', 'data-exercise': exercise.id }, [
      el('span', {}, exercise.name),
      el('span', { class: 'muted' }, exercise.muscle + ' · ' + exercise.equipment),
    ])));
  });
  // Last, so our own exercises (which count on the muscle map) come first.
  if (canAddCustom(EXERCISES, query)) {
    const custom = customExercise(query);
    results.append(el('li', {}, el('button', { type: 'button', class: 'result', 'data-exercise': custom.id }, [
      el('span', {}, 'Add "' + custom.name + '"'),
      el('span', { class: 'muted' }, 'Your own exercise · not on the muscle map'),
    ])));
  }
}

// Say how many matches there are once typing pauses (not on every letter).
let searchAnnounceTimer = null;
function announceMatches(query) {
  clearTimeout(searchAnnounceTimer);
  if (query.trim() === '') return;
  searchAnnounceTimer = setTimeout(() => {
    const found = searchExercises(EXERCISES, query).length;
    announce(searchResultsText(found, Math.min(found, 8)));
  }, 700);
}
$('exercise-search').addEventListener('input', () => {
  renderSearchResults();
  announceMatches($('exercise-search').value);
});

// The exercise behind a search result: from our list, or the one you typed.
function pickedExercise(button, query) {
  return EXERCISES.find((e) => e.id === button.getAttribute('data-exercise')) || customExercise(query);
}

$('exercise-results').addEventListener('click', (event) => {
  const button = event.target.closest('[data-exercise]');
  if (!button) return;
  syncDraftFromInputs();
  if (state.draft.exercises.length >= LIMITS.maxExercises) {
    $('editor-message').textContent = 'That is a lot of exercises: keep it to ' + LIMITS.maxExercises + '.';
    return;
  }
  const exercise = pickedExercise(button, $('exercise-search').value);
  // "Last time", records and the chart look an exercise up by its id, so with
  // the same one twice they would only ever see the first.
  if (state.draft.exercises.some((ex) => ex.exerciseId === exercise.id)) {
    $('editor-message').textContent = exercise.name + ' is already in this routine. Give it more sets instead.';
    return;
  }
  // Default: 3 sets of 10 with 90 seconds of rest, a common starting point.
  state.draft.exercises.push(makeRoutineExercise(exercise, 3, 10, 90));
  clearTimeout(searchAnnounceTimer); // the "N found" for the old search is no longer true
  $('exercise-search').value = '';
  $('editor-message').textContent = exercise.name + ' added.';
  renderSearchResults();
  renderDraft();
  $('exercise-search').focus();
});

$('new-routine').addEventListener('click', () => openEditor(null));
$('cancel-edit').addEventListener('click', () => closeEditor());

$('save-routine').addEventListener('click', () => {
  const boxProblem = syncDraftFromInputs();
  const double = doubledExercise(state.draft.exercises);
  const check = boxProblem ? { field: 'boxes', message: boxProblem }
    : double ? { field: 'exercises', message: double + ' is in here twice. Remove one and give the other more sets.' }
    : routineCheck(state.draft);
  if (check.message) {
    $('editor-message').textContent = check.message;
    // Put the cursor where the fix is: the name, the search box, or the first wrong number.
    if (check.field === 'name') markInvalid($('routine-name'), $('editor-message'));
    else if (check.field === 'exercises') $('exercise-search').focus();
    else {
      const firstBad = document.querySelector('#editor-exercises [aria-invalid="true"]');
      if (firstBad) firstBad.focus();
    }
    return;
  }
  const savedId = state.draft.id;
  const savedName = state.draft.name;
  state.routines = upsertById(state.routines, state.draft);
  saveAllRoutines();
  closeEditor(savedId);
  announce('Saved "' + savedName + '".');
});

// ---------- Log tab: start a workout ----------

function todayString() {
  return localDateString(new Date());
}

// No routine yet: the button under the note takes you to where they're made.
$('start-go-routines').addEventListener('click', () => {
  showTab($('tab-routines'));
  focusHeading($('routines-title')); // the button you pressed is in a hidden tab now
});

function renderStartCard() {
  const hasRoutines = state.routines.length > 0;
  $('start-card').hidden = Boolean(state.active);
  $('start-empty').hidden = hasRoutines;
  $('start-form').hidden = !hasRoutines;
  const select = $('start-routine');
  const previous = select.value;
  select.replaceChildren(...state.routines.map((r) => el('option', { value: r.id }, r.name)));
  if (state.routines.some((r) => r.id === previous)) select.value = previous;
}

function startWorkoutFor(routine) {
  $('record-card').hidden = true; // last workout's records make way for the new one
  showTab($('tab-log'));
  if (state.active) {
    $('finish-message').textContent = 'Finish or discard this workout before starting another.';
    focusHeading($('active-title'));
    return;
  }
  state.active = startWorkout(routine, state.workouts, makeId('w'), todayString(), new Date().toISOString());
  // Close "Add an exercise" and empty it: it was about the workout before.
  $('extra-exercise').open = false;
  $('extra-search').value = '';
  $('extra-results').replaceChildren();
  $('extra-message').textContent = '';
  $('finish-message').textContent = '';
  keepActive();
  renderLog();
  // You may have pressed Start in the Routines tab, which is hidden now:
  // bring the keyboard to the workout you just started.
  focusHeading($('active-title'));
}

$('start-button').addEventListener('click', () => {
  const routine = state.routines.find((r) => r.id === $('start-routine').value);
  if (routine) startWorkoutFor(routine);
});

// ---------- Log tab: the workout in progress ----------

function unit() {
  return state.settings.unit;
}

// What a weight box shows for a saved weight: "62.5", or empty for bodyweight.
function weightText(kg) {
  return kg ? String(Math.round(kgToUnit(kg, unit()) * 10) / 10) : '';
}

// Back from "Throw this workout away?" to the Finish button.
function hideDiscardQuestion() {
  $('finish-row').hidden = false;
  $('discard-confirm').hidden = true;
}

// Draws every exercise of the active workout as a card with one row per set:
// "Last: 60 kg × 8" | weight box | reps box | big tick button.
function renderActive() {
  const workout = state.active;
  $('active-workout').hidden = !workout;
  if (!workout) return;
  $('active-title').textContent = workout.routineName;
  updateActiveProgress();

  const list = $('active-exercises');
  list.replaceChildren();
  workout.exercises.forEach((ex, exIndex) => {
    const last = lastTimeFor(state.workouts, ex.exerciseId);
    // A held exercise ("Plank (seconds)") counts seconds where others count reps.
    const timed = isTimed(ex.name);
    list.append(el('li', { class: 'card log-exercise', 'data-ex': exIndex }, [
      el('div', { class: 'log-exercise-head' }, [
        el('h3', {}, ex.name),
        el('span', { class: 'muted small-text' }, 'Rest ' + formatSeconds(ex.restSec)),
      ]),
      // Filled with a progression hint, if any. Empty paragraphs are hidden.
      el('p', { class: 'hint', 'data-hint': exIndex }),
      el('div', { class: 'set-head', 'aria-hidden': 'true' }, [
        el('span', {}, 'Set'), el('span', {}, unit()), el('span', {}, timed ? 'Sec' : 'Reps'), el('span', {}, 'Done'),
      ]),
      el('ol', { class: 'set-list' }, ex.sets.map((set, setIndex) => el('li', {
        class: 'set-row' + (set.done ? ' is-done' : ''), 'data-set': setIndex,
      }, [
        el('span', { class: 'set-number' }, [
          String(setIndex + 1),
          el('span', { class: 'last-time' }, lastSetText(last, setIndex, unit(), ex.name)),
        ]),
        el('input', {
          type: 'text', inputmode: 'decimal', class: 'weight-input', 'data-field': 'weight',
          value: weightText(set.weightKg),
          placeholder: '0', 'aria-label': ex.name + ' set ' + (setIndex + 1) + ' weight in ' + unit(),
        }),
        el('input', {
          type: 'text', inputmode: 'numeric', class: 'reps-input', 'data-field': 'reps',
          value: String(set.reps), 'aria-label': ex.name + ' set ' + (setIndex + 1) + (timed ? ' seconds' : ' reps') + ' (target ' + set.targetReps + ')',
        }),
        el('button', {
          type: 'button', class: 'tick', 'data-tick': 'yes', 'aria-pressed': String(set.done),
          'aria-label': 'Set ' + (setIndex + 1) + ' done',
        }, '✓'),
      ]))),
      ex.sets.length < LIMITS.maxSets
        ? el('button', { type: 'button', class: 'quiet', 'data-add-set': 'yes', 'aria-label': 'Add a set to ' + ex.name }, '+ Set') : null,
    ]));
  });
  renderHints();
}

function updateActiveProgress() {
  const total = state.active.exercises.reduce((sum, ex) => sum + ex.sets.length, 0);
  const done = workoutSummary(state.active).setsDone;
  $('active-progress').textContent = done + ' / ' + total + ' sets';
  // The yellow stripe: its fill is scaled from 0 to 1 sideways (transform),
  // which animates smoothly, instead of changing its width.
  const percent = setsDonePercent(done, total);
  $('sets-stripe').setAttribute('aria-valuenow', String(percent));
  $('sets-stripe-fill').style.transform = 'scaleX(' + percent / 100 + ')';
}

// Saves the workout in progress. If the browser refuses, say it NOW: otherwise
// you'd only find out after closing the page, with the workout gone.
function keepActive() {
  if (!saveActiveWorkout(state.active)) $('finish-message').textContent = SAVE_FAILED + ' Keep this page open until you finish.';
}

// Reads the boxes of all sets. Stops at the first typo, puts the cursor in it
// and gives false. tickedOnly: a typo in a set you didn't do doesn't matter.
function readSets(tickedOnly) {
  for (const row of document.querySelectorAll('#active-exercises .set-row')) {
    const problem = readSetRow(row);
    linkSetErrors(row);
    if (problem && (!tickedOnly || row.classList.contains('is-done'))) {
      $('finish-message').textContent = problem;
      row.querySelector('[aria-invalid="true"]').focus();
      return false;
    }
  }
  return true;
}

// Reads one set row's boxes into the workout. Returns '' or a problem.
function readSetRow(row) {
  const exIndex = Number(row.closest('[data-ex]').getAttribute('data-ex'));
  const setIndex = Number(row.getAttribute('data-set'));
  const sets = state.active.exercises[exIndex].sets;
  const set = sets[setIndex];
  const oldKg = set.weightKg;
  const weightBox = row.querySelector('[data-field="weight"]');
  const repsBox = row.querySelector('[data-field="reps"]');
  const weight = parseWeight(weightBox.value);
  const reps = parseWholeNumber(repsBox.value, 0, LIMITS.maxReps);
  weightBox.setAttribute('aria-invalid', String(weight === null));
  repsBox.setAttribute('aria-invalid', String(reps === null));
  // typedWeightToKg keeps the saved kg when the box wasn't changed (see logic.js).
  if (weight !== null) set.weightKg = typedWeightToKg(weight, set.weightKg, unit());
  if (reps !== null) set.reps = reps;
  // New weight: the next sets follow (see logic.js). Only their boxes are
  // rewritten, not the whole card, so the box you are in keeps its cursor.
  if (set.weightKg !== oldKg) {
    carryWeight(sets, setIndex, oldKg).forEach((i) => {
      const nextRow = row.parentElement.children[i];
      const box = nextRow.querySelector('[data-field="weight"]');
      box.value = weightText(set.weightKg);
      box.setAttribute('aria-invalid', 'false');
      linkSetErrors(nextRow); // a typo there is gone, so its link to the message goes too
    });
  }
  if (weight === null) return 'Weight should be a number like 60 or 62.5 (leave it empty for bodyweight).';
  if (reps === null) return 'Reps should be a whole number from 0 to ' + LIMITS.maxReps + '.';
  return '';
}

// Ties a wrong weight or reps box to the message under the workout, so a
// screen reader reads the reason when the box gets focus.
function linkSetErrors(row) {
  row.querySelectorAll('[data-field]').forEach((box) => {
    if (box.getAttribute('aria-invalid') === 'true') box.setAttribute('aria-describedby', 'finish-message');
    else box.removeAttribute('aria-describedby');
  });
}

// Typing in a box saves it straight away (the "change" event fires when you
// leave the box), so nothing is lost if the phone locks.
$('active-exercises').addEventListener('change', (event) => {
  const row = event.target.closest('.set-row');
  if (!row) return;
  $('finish-message').textContent = readSetRow(row);
  linkSetErrors(row);
  keepActive();
});

$('active-exercises').addEventListener('click', (event) => {
  const tick = event.target.closest('[data-tick]');
  if (!tick) return;
  const row = tick.closest('.set-row');
  const problem = readSetRow(row);
  const exIndex = Number(row.closest('[data-ex]').getAttribute('data-ex'));
  const exercise = state.active.exercises[exIndex];
  const set = exercise.sets[Number(row.getAttribute('data-set'))];
  if (problem && !set.done) {
    $('finish-message').textContent = problem;
    linkSetErrors(row);
    const bad = row.querySelector('[aria-invalid="true"]');
    if (bad) bad.focus(); // straight to the box with the typo
    return; // don't tick a set with a typo in it
  }
  set.done = !set.done;
  row.classList.toggle('is-done', set.done);
  tick.setAttribute('aria-pressed', String(set.done));
  $('finish-message').textContent = '';
  keepActive();
  updateActiveProgress();
  // Ticking a set starts the rest timer with that exercise's rest.
  if (set.done && exercise.restSec > 0) startRestTimer(exercise.restSec, tick);
});

// ---------- Change the plan during a workout ----------

// Redrawing the workout rebuilds its boxes from state.active, so first read
// what is typed in them, then change, save and redraw. Gives false, and
// changes nothing, if a box has a typo (a redraw would throw it away).
function changeActive(change) {
  if (!readSets()) return false;
  $('finish-message').textContent = '';
  change(state.active.exercises);
  keepActive();
  renderActive();
  return true;
}

$('active-exercises').addEventListener('click', (event) => {
  const button = event.target.closest('[data-add-set]');
  if (!button) return;
  const exIndex = Number(button.closest('[data-ex]').getAttribute('data-ex'));
  const sets = state.active.exercises[exIndex].sets;
  if (!changeActive(() => sets.push(extraSet(sets)))) return;
  announce('Set ' + sets.length + ' added.');
  // Onto the new set's tick: that's the next thing you'll press.
  $('active-exercises').children[exIndex].querySelector('.set-row:last-child .tick').focus();
});

$('extra-search').addEventListener('input', () => {
  drawExerciseResults($('extra-results'), $('extra-search').value);
  $('extra-message').textContent = ''; // it was about the last one you tapped
  announceMatches($('extra-search').value);
});

$('extra-results').addEventListener('click', (event) => {
  const button = event.target.closest('[data-exercise]');
  if (!button) return;
  const message = $('extra-message');
  const exercise = pickedExercise(button, $('extra-search').value);
  if (state.active.exercises.length >= LIMITS.maxExercises) {
    message.textContent = 'That is a lot of exercises: keep it to ' + LIMITS.maxExercises + '.';
    return;
  }
  // Twice in one workout would split its sets: point at "+ Set" instead.
  if (state.active.exercises.some((ex) => ex.exerciseId === exercise.id)) {
    message.textContent = exercise.name + ' is already in this workout. Use + Set there.';
    return;
  }
  clearTimeout(searchAnnounceTimer);
  if (!changeActive((exercises) => exercises.push(extraExercise(exercise, state.workouts)))) return;
  $('extra-search').value = '';
  $('extra-results').replaceChildren();
  message.textContent = '';
  $('extra-exercise').open = false;
  announce(exercise.name + ' added.');
  $('active-exercises').lastElementChild.querySelector('.weight-input').focus();
});

$('finish-workout').addEventListener('click', () => {
  // Read every row once more, in case a box was typed in but not left yet.
  if (!readSets(true)) return; // a typo in a ticked set would save the old number without a word
  const problem = workoutProblem(state.active);
  if (problem) {
    $('finish-message').textContent = problem;
    // "Tick at least one set": the first tick button is where to go.
    const firstTick = document.querySelector('#active-exercises [data-tick]');
    if (firstTick) firstTick.focus();
    return;
  }
  const finished = { ...state.active, finishedAt: new Date().toISOString() };
  // Build the new list on the side and only keep it once it's saved. If the
  // save fails, the workout stays "in progress", so pressing Finish again
  // must not find a first copy already in the list (two copies, same id).
  const workouts = state.workouts.concat([finished]);
  if (!saveWorkouts(workouts)) {
    $('finish-message').textContent = 'Could not save on this browser (storage is full or blocked). Your workout is still here.';
    return;
  }
  state.workouts = workouts;
  state.active = null;
  clearActiveWorkout();
  stopRestTimer();
  const summary = workoutSummary(finished);
  // Records are checked against every workout BEFORE this one.
  const records = newRecords(finished, state.workouts.filter((w) => w.id !== finished.id));
  renderLog();
  $('log-message').textContent = 'Saved: ' + plural(summary.setsDone, 'set') + '. Nice work.';
  showRecords(records);
  // The Finish button just hid with the whole workout: land on the records
  // card if there is one, else on "Start a workout" (with the Saved message).
  focusHeading(records.length ? $('record-title') : $('start-title'));
});

// ---------- Personal records ----------

// The "New record" card after a workout. Stays until you close it or start the next workout.
function showRecords(records) {
  const card = $('record-card');
  card.hidden = records.length === 0;
  if (records.length === 0) return;
  $('record-title').textContent = records.length === 1 ? 'New record' : records.length + ' new records';
  $('record-list').replaceChildren(...records.map((record) => el('li', {}, recordText(record, unit()))));
  // Restart the stamp animation even if the card was already showing.
  card.classList.remove('stamp');
  void card.offsetWidth; // reading the size makes the browser notice the class was removed
  card.classList.add('stamp');
}
$('record-close').addEventListener('click', () => {
  $('record-card').hidden = true;
  focusHeading($('start-title'));
});

// ---------- Plate math ----------

// Draws the bar: the plates of one side, biggest next to the collar, as blocks
// whose height follows the plate's weight. The text says the same in words.
function renderPlates() {
  $('plate-unit').textContent = unit();
  const box = $('plate-weight');
  const text = $('plate-text');
  const bar = $('plate-bar');
  bar.replaceChildren();
  const target = parseWeight(box.value);
  if (!box.value.trim()) { text.textContent = ''; return; }
  if (target === null) { text.textContent = 'Type a number like 82.5.'; return; }
  const result = platesPerSide(target, unit());
  if (!result) { text.textContent = 'That is lighter than the empty bar (' + PLATES[unit()].bar + ' ' + unit() + ').'; return; }
  const biggest = PLATES[unit()].plates[0];
  bar.append(el('span', { class: 'plate-sleeve' }));
  result.perSide.forEach((plate) => {
    const node = el('span', { class: 'plate' }, String(plate));
    node.style.height = Math.round(34 + 46 * (plate / biggest)) + 'px';
    bar.append(node);
  });
  bar.append(el('span', { class: 'plate-shaft' }));
  const words = result.perSide.length
    ? 'Each side: ' + result.perSide.join(' + ') + ' ' + unit() + '.'
    : 'Just the empty bar.';
  text.textContent = words + (result.leftover > 0 ? ' ' + result.leftover + ' ' + unit() + ' short: these plates can\'t make it exactly.' : '');
}
$('plate-weight').addEventListener('input', renderPlates);
// Tapping a weight box in the workout copies its number into the calculator.
$('active-exercises').addEventListener('focusin', (event) => {
  const box = event.target.closest('[data-field="weight"]');
  if (!box || !box.value.trim()) return;
  $('plate-weight').value = box.value;
  renderPlates();
});

$('discard-workout').addEventListener('click', () => {
  $('finish-row').hidden = true;
  $('discard-confirm').hidden = false;
  $('discard-keep').focus();
});
$('discard-keep').addEventListener('click', () => {
  hideDiscardQuestion();
  $('discard-workout').focus(); // back where you started
});
// Escape in the question means "Keep going".
$('discard-confirm').addEventListener('keydown', (event) => {
  if (event.key === 'Escape') $('discard-keep').click();
});
$('discard-yes').addEventListener('click', () => {
  state.active = null;
  clearActiveWorkout();
  stopRestTimer();
  hideDiscardQuestion();
  renderLog();
  announce('Workout discarded.');
  focusHeading($('start-title'));
});

// ---------- Rest timer ----------
// setInterval runs a function again and again, every N milliseconds, until
// clearInterval stops it. We DON'T count down by subtracting 1 each tick:
// phones slow down timers in the background, so ticks can be late. Instead
// we remember when the rest ENDS and, at each tick, show "end minus now".

const timer = { endsAt: 0, intervalId: null, hideId: null, opener: null };

// opener: the tick button that started the rest, so focus can go back to it
// when the panel hides (instead of jumping to the tab bar, far away).
function startRestTimer(seconds, opener) {
  // Only stop the clocks here, don't hide the panel: hiding it would throw the
  // keyboard out of "+15 s" when that button starts a fresh rest.
  clearInterval(timer.intervalId);
  clearTimeout(timer.hideId);
  if (opener) timer.opener = opener;
  // The digits are role="timer" with aria-live="off" (reading every second
  // would drown everything else). So we announce the start and the end only.
  announce('Rest ' + formatSeconds(seconds) + '.');
  timer.endsAt = Date.now() + seconds * 1000;
  $('rest-timer').hidden = false;
  $('rest-timer').classList.remove('is-over');
  $('rest-label').textContent = 'Rest';
  $('rest-less').disabled = false;
  tickRestTimer();
  timer.intervalId = setInterval(tickRestTimer, 250); // 4 times a second, so it never looks stuck
}

function tickRestTimer() {
  const left = secondsLeft(timer.endsAt, Date.now());
  $('rest-time').textContent = formatSeconds(left);
  if (left > 0) return;
  clearInterval(timer.intervalId);
  timer.intervalId = null;
  $('rest-label').textContent = 'Rest done';
  $('rest-time').textContent = 'Next set when ready';
  announce('Rest done. Next set when ready.');
  $('rest-timer').classList.add('is-over');
  // A disabled button can't keep keyboard focus: the browser would drop it to
  // the top of the page. So if -15 s had focus, hand it to +15 s first.
  if (document.activeElement === $('rest-less')) $('rest-more').focus();
  $('rest-less').disabled = true; // nothing left to take away
  // A short buzz on phones that support it (iPhones ignore this quietly).
  if (navigator.vibrate) navigator.vibrate(200);
  timer.hideId = setTimeout(stopRestTimer, 8000);
}

function stopRestTimer() {
  clearInterval(timer.intervalId);
  clearTimeout(timer.hideId);
  timer.intervalId = null;
  // Same idea when the whole panel hides: if focus was on one of its buttons,
  // put it back on the open tab instead of losing it.
  const hadFocus = $('rest-timer').contains(document.activeElement);
  $('rest-timer').hidden = true;
  const opener = timer.opener;
  timer.opener = null;
  if (!hadFocus) return;
  // Back to the set you just ticked if it's still on screen, else the open tab.
  // "?." only calls focus() if a tab was found; with no match it does nothing
  // instead of crashing on null.
  if (opener && opener.isConnected && !opener.closest('[hidden]')) opener.focus();
  else document.querySelector('[role="tab"][aria-selected="true"]')?.focus();
}

$('rest-more').addEventListener('click', () => {
  if (timer.intervalId === null) {
    startRestTimer(15); // the rest was already over: start a fresh 15 s
    return;
  }
  timer.endsAt = adjustRestEnd(timer.endsAt, Date.now(), 15);
  tickRestTimer();
  announce(formatSeconds(secondsLeft(timer.endsAt, Date.now())) + ' left.');
});
// -15 s: adjustRestEnd (logic.js) never moves the end into the past, so
// taking away more than is left just finishes the rest now.
$('rest-less').addEventListener('click', () => {
  if (timer.intervalId === null) return; // already over
  timer.endsAt = adjustRestEnd(timer.endsAt, Date.now(), -15);
  tickRestTimer();
  // When that finished the rest, tickRestTimer already said "Rest done".
  if (timer.intervalId !== null) announce(formatSeconds(secondsLeft(timer.endsAt, Date.now())) + ' left.');
});
$('rest-skip').addEventListener('click', stopRestTimer);

// ---------- History and progress ----------

// True when History should be redrawn but an Edit form was open in it.
let historyIsStale = false;

function renderHistory() {
  // A redraw would throw away what you're typing in the form (at midnight, or
  // when another tab saves). closeWorkoutForm catches up.
  historyIsStale = Boolean($('history-list').querySelector('.fix-form'));
  if (historyIsStale) return;
  const list = $('history-list');
  list.replaceChildren();
  const today = todayString();
  const workouts = sortNewestFirst(state.workouts);
  const records = recordsByWorkout(state.workouts); // { workoutId: how many records it set }
  $('history-empty').hidden = workouts.length > 0;
  workouts.forEach((workout) => {
    const summary = workoutSummary(workout);
    const doneExercises = workout.exercises.filter((ex) => ex.sets.some((set) => set.done));
    // <details> is a built-in open/close box: no JavaScript needed to expand it.
    list.append(el('li', { 'data-workout': workout.id }, el('details', { class: 'history-item' }, [
      el('summary', {}, [
        el('span', { class: 'history-date' }, friendlyDate(workout.date, today)),
        el('span', { class: 'history-name' }, workout.routineName),
        el('span', { class: 'muted small-text' }, plural(summary.setsDone, 'set') +
          (summary.volumeKg ? ' · ' + formatWeight(summary.volumeKg, unit()) + ' moved' : '')),
        records[workout.id] ? el('span', { class: 'pr-chip' }, records[workout.id] === 1 ? 'Record' : records[workout.id] + ' records') : null,
      ]),
      el('ul', { class: 'history-sets' }, doneExercises.map((ex) => el('li', {}, [
        el('strong', {}, ex.name + ': '),
        ex.sets.filter((set) => set.done).map((set) => formatSet(set, unit(), ex.name)).join(', '),
      ]))),
      shareRow(workout),
    ])));
  });
}

// Delete a workout. Same steps as deleting a routine: the question appears
// inside the row, "Keep it" comes first, Escape means "Keep it".
// The list isn't redrawn for the question, because redrawing closes every <details>.
function askDeleteWorkout(row, workout) {
  row.querySelector('.share-row').hidden = true;
  row.querySelector('.history-item').append(el('div', { class: 'confirm', role: 'group', 'aria-label': 'Confirm delete' }, [
    el('p', {}, 'Delete "' + workout.routineName + '" (' + friendlyDate(workout.date, todayString()) + ')? Its sets leave your progress and records too. This can\'t be undone.'),
    el('div', { class: 'button-row' }, [
      el('button', { type: 'button', class: 'secondary', 'data-action': 'keep' }, 'Keep it'),
      el('button', { type: 'button', class: 'danger', 'data-action': 'confirm-delete' }, 'Delete'),
    ]),
    el('p', { class: 'form-message', role: 'status' }),
  ]));
  row.querySelector('[data-action="keep"]').focus();
}

function keepWorkout(row) {
  row.querySelector('.confirm').remove();
  row.querySelector('.share-row').hidden = false;
  row.querySelector('[data-action="delete"]').focus(); // back where you started
}

function deleteWorkout(row, workout) {
  // Like Finish: build the new list on the side, keep it only once it's saved.
  const workouts = state.workouts.filter((w) => w.id !== workout.id);
  if (!saveWorkouts(workouts)) {
    row.querySelector('.confirm .form-message').textContent = 'Could not save on this browser (storage is full or blocked). Nothing was deleted.';
    return;
  }
  const ids = sortNewestFirst(state.workouts).map((w) => w.id); // the order on screen
  state.workouts = workouts;
  $('record-card').hidden = true; // its records may come from the workout that just left
  const form = $('history-list').querySelector('.fix-form');
  if (form) form.remove(); // or renderHistory would wait for it
  renderLog(); // history, chart, muscle map and "last time" all change
  announce('Deleted "' + workout.routineName + '".');
  // Land on the workout that took its place, or the heading if none are left.
  const next = $('history-list').querySelector(attributeSelector([['data-workout', neighbourAfterRemoval(ids, workout.id)]]) + ' summary');
  if (next) next.focus();
  else focusHeading($('history-title'));
}

$('history-list').addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const row = button.closest('[data-workout]');
  const workout = state.workouts.find((w) => w.id === row.getAttribute('data-workout'));
  const action = button.getAttribute('data-action');
  if (action === 'cancel-edit') closeWorkoutForm(row); // works even if another tab deleted the workout
  if (!workout) return;
  if (action === 'edit') openWorkoutForm(row, workout);
  if (action === 'delete') askDeleteWorkout(row, workout);
  if (action === 'keep') keepWorkout(row);
  if (action === 'confirm-delete') deleteWorkout(row, workout);
});
$('history-list').addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && event.target.closest('div.confirm')) keepWorkout(event.target.closest('[data-workout]'));
});

// ---------- Fix a workout in History ----------
// "I typed 80 instead of 60": the row's text turns into boxes, one line per
// set you did. logic.js (fixWorkout) checks them and builds the new workout.

function openWorkoutForm(row, workout) {
  // One at a time: two open forms would share the same message id.
  const open = $('history-list').querySelector('.fix-form');
  if (open) {
    closeWorkoutForm(open.closest('[data-workout]'));
    row = historyRow(workout.id); // the list may have been redrawn: take the new row
    if (!row) return;
    row.querySelector('details').open = true;
  }
  const lines = [];
  workout.exercises.forEach((ex, exercise) => ex.sets.forEach((set, index) => {
    if (!set.done) return;
    const label = ex.name + ' set ' + (index + 1);
    lines.push(el('li', { class: 'fix-row', 'data-exercise': exercise, 'data-set': index }, [
      el('span', {}, label),
      el('input', { type: 'text', inputmode: 'decimal', 'data-field': 'weight', value: weightText(set.weightKg), placeholder: '0', 'aria-label': label + ' weight in ' + unit() }),
      el('input', { type: 'text', inputmode: 'numeric', 'data-field': 'reps', value: set.reps, 'aria-label': label + (isTimed(ex.name) ? ' seconds' : ' reps') }),
    ]));
  }));
  row.querySelector('.share-row').hidden = true;
  row.querySelector('.history-sets').hidden = true;
  row.querySelector('.history-item').append(el('form', { class: 'confirm fix-form', novalidate: true, 'data-unit': unit() }, [
    el('label', { class: 'field' }, [
      el('span', {}, 'Date'),
      el('input', { type: 'date', name: 'date', value: workout.date, max: todayString() }),
    ]),
    el('div', { class: 'fix-row fix-head', 'aria-hidden': 'true' }, [el('span', {}, 'Set'), el('span', {}, unit()), el('span', {}, 'Reps')]),
    el('ul', { class: 'stack' }, lines),
    el('p', { class: 'muted small' }, 'Empty the reps to remove a set.'),
    el('p', { id: 'fix-message', class: 'form-message', role: 'status' }),
    el('div', { class: 'button-row' }, [
      el('button', { type: 'submit', class: 'primary' }, 'Save'),
      el('button', { type: 'button', class: 'secondary', 'data-action': 'cancel-edit' }, 'Cancel'),
    ]),
  ]));
  row.querySelector('.fix-form input').focus();
}

function closeWorkoutForm(row) {
  row.querySelector('.fix-form').remove();
  row.querySelector('.share-row').hidden = false;
  row.querySelector('.history-sets').hidden = false;
  if (historyIsStale) {
    const id = row.dataset.workout;
    renderHistory();
    row = historyRow(id);
    if (!row) return focusHeading($('history-title')); // deleted in another tab
    row.querySelector('details').open = true;
  }
  row.querySelector('[data-action="edit"]').focus();
}

function historyRow(id) {
  return $('history-list').querySelector(attributeSelector([['data-workout', id]]));
}

$('history-list').addEventListener('submit', (event) => {
  event.preventDefault();
  const form = event.target;
  const id = form.closest('[data-workout]').dataset.workout;
  const lines = [...form.querySelectorAll('li.fix-row')];
  const message = form.querySelector('#fix-message');
  const rows = lines.map((line) => ({
    exercise: Number(line.dataset.exercise),
    set: Number(line.dataset.set),
    weight: line.querySelector('[data-field="weight"]').value,
    reps: line.querySelector('[data-field="reps"]').value,
  }));
  const workout = state.workouts.find((w) => w.id === id);
  if (!workout) {
    message.textContent = 'This workout was deleted in another tab.';
    return;
  }
  // data-unit: the unit the boxes were filled in, even if you switched kg/lb since.
  const result = fixWorkout(workout, rows, form.elements.date.value, form.dataset.unit, todayString());
  if (!result.workout) {
    message.textContent = result.message;
    const line = lines[result.row];
    const field = result.message.startsWith('Weight') ? 'weight' : 'reps';
    markInvalid(line ? line.querySelector('[data-field="' + field + '"]') : form.elements.date, message);
    return;
  }
  const workouts = upsertById(state.workouts, result.workout);
  if (!saveWorkouts(workouts)) {
    message.textContent = 'Could not save on this browser (storage is full or blocked). Nothing changed.';
    return;
  }
  state.workouts = workouts;
  $('record-card').hidden = true; // its records may not be true any more
  form.remove(); // or renderHistory would wait for it
  renderLog();
  announce('Workout saved.');
  const row = historyRow(id);
  row.querySelector('details').open = true; // redrawn closed: open it again to show the result
  row.querySelector('summary').focus();
});

// ---------- Share card ----------
// A picture of one workout you can send to a friend or post. Drawn on a
// <canvas> (a box you paint on with code), then shared or downloaded as a PNG.
// It is made on this device only: nothing is uploaded.

function shareRow(workout) {
  const message = el('p', { class: 'form-message share-message', role: 'status' });
  const button = el('button', { type: 'button', class: 'secondary share-button' }, 'Share card');
  button.addEventListener('click', async () => {
    button.disabled = true;
    message.textContent = 'Making the picture...';
    try {
      message.textContent = await shareWorkout(workout);
    } catch (error) {
      message.textContent = 'Could not make the picture on this browser.';
    }
    button.disabled = false;
  });
  const remove = el('button', { type: 'button', class: 'quiet', 'data-action': 'delete' }, 'Delete');
  const edit = el('button', { type: 'button', class: 'quiet', 'data-action': 'edit' }, 'Edit');
  return el('div', { class: 'share-row' }, [button, edit, remove, message]);
}

// Only workouts BEFORE this one count when deciding what was a record.
function workoutsBefore(workout) {
  const key = (w) => w.date + (w.startedAt || '');
  return state.workouts.filter((w) => w.id !== workout.id && key(w) < key(workout));
}

async function shareWorkout(workout) {
  const data = shareCardData(workout, workoutsBefore(workout), unit());
  const canvas = await drawShareCard(data);
  // toBlob doesn't return a Promise; it calls a function when the PNG is ready.
  // Wrapping it in "new Promise" lets us simply "await" the picture instead.
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('no image');
  const fileName = 'rep-book-' + workout.date + '.png';
  const file = new File([blob], fileName, { type: 'image/png' });
  // Phones: the share sheet (Messages, Instagram...). It throws AbortError if
  // you close the sheet; that's a choice, not a failure.
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: data.title });
      return 'Shared.';
    } catch (error) {
      if (error.name === 'AbortError') return '';
    }
  }
  // Computers: download it, like the backup file.
  // createObjectURL gives the picture a temporary address inside this page, so
  // a hidden <a download> link can "download" it. revokeObjectURL frees that
  // memory a second later, once the click has started the download.
  const url = URL.createObjectURL(blob);
  const link = el('a', { href: url, download: fileName });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'Saved as ' + fileName + ' in your downloads.';
}

// Cuts text with "..." until it fits `maxWidth` pixels.
function fitText(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let cut = text;
  while (cut.length > 1 && ctx.measureText(cut + '...').width > maxWidth) cut = cut.slice(0, -1);
  return cut.trimEnd() + '...';
}

// The look: the iron floor of the app's dark mode, chalk text, and the yellow
// of a 15 kg plate. A big plate peeks in from the top right corner.
async function drawShareCard(data) {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const condensed = getComputedStyle(document.documentElement).getPropertyValue('--condensed').trim() || 'sans-serif';
  // Wait for the web fonts: a canvas draws text right away, and a font that is
  // still loading would be replaced by a plain one in the picture for good.
  if (document.fonts && document.fonts.ready) await document.fonts.ready;

  const IRON = '#111213';
  const CHALK = '#f1f0ec';
  const DUST = '#8e8d88';
  const PLATE = '#f2b705';
  const PAD = 90;

  ctx.fillStyle = IRON;
  ctx.fillRect(0, 0, W, H);

  // The plate: two rings and a hole, mostly off the canvas.
  ctx.strokeStyle = PLATE;
  ctx.lineWidth = 34;
  ctx.beginPath(); ctx.arc(W - 60, 80, 250, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(W - 60, 80, 170, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = PLATE;
  ctx.beginPath(); ctx.arc(W - 60, 80, 48, 0, Math.PI * 2); ctx.fill();

  // A strip of chalk tick marks down the left edge, like a tally.
  ctx.fillStyle = 'rgba(241, 240, 236, 0.12)';
  for (let y = 120; y < H - 120; y += 26) ctx.fillRect(34, y, 22, 5);

  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = DUST;
  ctx.font = '600 34px ' + condensed;
  ctx.fillText('REP BOOK', PAD, 150);
  ctx.font = '32px system-ui, sans-serif';
  ctx.fillText(data.date, PAD, 200);

  ctx.fillStyle = CHALK;
  ctx.font = '700 128px ' + condensed;
  ctx.fillText(fitText(ctx, data.title.toUpperCase(), W - PAD * 2 - 140), PAD, 340);

  // Stats: big yellow numbers with small labels above, side by side.
  const statTop = 430;
  const statWidth = (W - PAD * 2) / Math.max(data.stats.length, 1);
  data.stats.forEach((stat, i) => {
    const x = PAD + i * statWidth;
    ctx.fillStyle = DUST;
    ctx.font = '600 30px ' + condensed;
    ctx.fillText(stat.label.toUpperCase(), x, statTop);
    ctx.fillStyle = PLATE;
    ctx.font = '700 92px ' + condensed;
    ctx.fillText(fitText(ctx, stat.value, statWidth - 24), x, statTop + 92);
  });

  // The exercises, each on a line with its best set on the right.
  let y = 650;
  ctx.strokeStyle = 'rgba(241, 240, 236, 0.18)';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 10]);
  data.lines.forEach((line) => {
    ctx.beginPath(); ctx.moveTo(PAD, y - 58); ctx.lineTo(W - PAD, y - 58); ctx.stroke();
    ctx.font = '600 44px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = CHALK;
    ctx.fillText(line.best, W - PAD, y);
    const bestWidth = ctx.measureText(line.best).width;
    ctx.textAlign = 'left';
    ctx.font = '44px system-ui, sans-serif';
    ctx.fillStyle = line.record ? PLATE : CHALK;
    const name = (line.record ? '★ ' : '') + line.name;
    ctx.fillText(fitText(ctx, name, W - PAD * 2 - bestWidth - 40), PAD, y);
    y += 104;
  });
  ctx.setLineDash([]);
  if (data.more > 0) {
    ctx.fillStyle = DUST;
    ctx.font = '36px system-ui, sans-serif';
    ctx.fillText('+ ' + plural(data.more, 'more exercise'), PAD, y - 20);
  }

  // A stamp for records, tilted a little like the one in the app.
  if (data.recordCount > 0) {
    const label = data.recordCount === 1 ? 'NEW RECORD' : data.recordCount + ' NEW RECORDS';
    ctx.save();
    ctx.translate(W - PAD - 10, H - 150);
    ctx.rotate(-0.08);
    ctx.font = '700 64px ' + condensed;
    const w = ctx.measureText(label).width + 56;
    ctx.strokeStyle = PLATE;
    ctx.lineWidth = 6;
    ctx.strokeRect(-w, -66, w, 96);
    ctx.fillStyle = PLATE;
    ctx.textAlign = 'right';
    ctx.fillText(label, -28, 4);
    ctx.restore();
  }
  return canvas;
}

// ---------- Muscle map ----------

// SVG elements need createElementNS: plain createElement('ellipse') would
// make an HTML element the browser doesn't know how to draw.
const SVG_NS = 'http://www.w3.org/2000/svg';

function svgShape(shape) {
  const [kind, ...v] = shape;
  let node;
  if (kind === 'ellipse') {
    node = document.createElementNS(SVG_NS, 'ellipse');
    [['cx', v[0]], ['cy', v[1]], ['rx', v[2]], ['ry', v[3]]].forEach(([k, n]) => node.setAttribute(k, n));
  } else if (kind === 'rect') {
    node = document.createElementNS(SVG_NS, 'rect');
    [['x', v[0]], ['y', v[1]], ['width', v[2]], ['height', v[3]], ['rx', v[4]]].forEach(([k, n]) => node.setAttribute(k, n));
  } else {
    node = document.createElementNS(SVG_NS, 'polygon');
    node.setAttribute('points', v[0]);
  }
  return node;
}

// One view (front or back): the grey body, then each muscle on top, filled
// with the accent colour at an opacity from 0 to 1 (shades[muscle]).
function bodyView(title, shapes, shades) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 120 240');
  svg.setAttribute('aria-hidden', 'true'); // the list below says the same in words
  BODY_OUTLINE.forEach((shape) => {
    const node = svgShape(shape);
    node.setAttribute('class', 'body-base');
    svg.append(node);
  });
  shapes.forEach(([muscle, shape]) => {
    const node = svgShape(shape);
    node.setAttribute('class', 'body-muscle');
    // A floor of 0.12 for any work at all, so one set is still visible.
    const shade = shades[muscle] || 0;
    node.setAttribute('fill-opacity', shade > 0 ? Math.max(shade, 0.12).toFixed(2) : '0');
    svg.append(node);
  });
  return el('figure', {}, [svg, el('figcaption', {}, title)]);
}

// 'sets' (how much this week) or 'recent' (how lately).
let muscleView = 'sets';

const MUSCLE_NOTES = {
  sets: 'Sets in the last 7 days. The line marks about 10, a common starting guide.',
  recent: 'Darker = worked more recently, fading over about a week. An estimate from your log, not a measure of recovery.',
};

function renderMuscleMap() {
  $('muscle-view-sets').setAttribute('aria-pressed', String(muscleView === 'sets'));
  $('muscle-view-recent').setAttribute('aria-pressed', String(muscleView === 'recent'));
  $('muscle-note').textContent = MUSCLE_NOTES[muscleView];
  const sets = weeklyMuscleSets(state.workouts, EXERCISES, todayString());
  const recent = recentMuscles(state.workouts, EXERCISES, todayString());
  const shades = {};
  MUSCLES.forEach((m) => {
    shades[m.id] = muscleView === 'sets' ? muscleShade(sets[m.id] || 0) : (recent[m.id] ? recent[m.id].shade : 0);
  });
  $('muscle-map').replaceChildren(
    bodyView('Front', BODY_SHAPES.front, shades),
    bodyView('Back', BODY_SHAPES.back, shades),
  );
  if (muscleView === 'recent') {
    // The list: when each muscle was last worked, or a dash if not this week.
    $('muscle-list').replaceChildren(...MUSCLES.map((m) => el('li', { class: 'recent-row' }, [
      el('span', {}, m.name),
      el('span', { class: 'muscle-count' }, recent[m.id] ? daysAgoText(recent[m.id].daysAgo) : '\u2013'),
    ])));
    return;
  }
  // The list: every muscle, its sets, and a bar with the guide line at 10.
  // The bar goes up to 15 sets so the line sits two thirds of the way.
  const scale = MUSCLE_GUIDE_SETS * 1.5;
  $('muscle-list').replaceChildren(...MUSCLES.map((m) => {
    const count = sets[m.id] || 0;
    // Widths are set with .style in JavaScript, not a style="" attribute:
    // the page's security rule (style-src 'self') blocks style attributes.
    const fill = el('span', { class: 'muscle-fill' });
    fill.style.width = Math.min(count / scale, 1) * 100 + '%';
    const guide = el('span', { class: 'muscle-guide' });
    guide.style.left = (MUSCLE_GUIDE_SETS / scale) * 100 + '%';
    const bar = el('span', { class: 'muscle-bar' }, [fill, guide]);
    return el('li', {}, [el('span', {}, m.name), bar, el('span', { class: 'muscle-count' }, setsText(count))]);
  }));
}

$('muscle-view-sets').addEventListener('click', () => { muscleView = 'sets'; renderMuscleMap(); });
$('muscle-view-recent').addEventListener('click', () => { muscleView = 'recent'; renderMuscleMap(); });

let chart = null; // the Chart.js chart, so we can destroy it before redrawing
// The exercise you picked in the Progress list, or null while the app is
// still choosing for you.
let progressChoice = null;

function renderProgress() {
  const exercises = loggedExercises(state.workouts);
  $('progress-empty').hidden = exercises.length > 0;
  $('progress-body').hidden = exercises.length === 0;
  if (exercises.length === 0) return;

  const select = $('progress-exercise');
  select.replaceChildren(...exercises.map((ex) => el('option', { value: ex.exerciseId }, ex.name)));
  if (exercises.some((ex) => ex.exerciseId === progressChoice)) {
    select.value = progressChoice; // what you picked stays picked
  } else {
    // Nothing picked yet: the list is in A to Z order, and its first name is
    // often a bodyweight exercise ("Dead bug"), which has no weight to chart.
    // Open on the first exercise that has a chart to show instead. This is
    // worked out again on every redraw, so it follows your workouts until
    // you choose one yourself.
    const withChart = exercises.find((ex) => bestWeightHistory(state.workouts, ex.exerciseId).length > 0);
    if (withChart) select.value = withChart.exerciseId;
  }

  const points = bestWeightHistory(state.workouts, select.value);
  const today = todayString();
  renderGoal(select.value, today);

  // The list is always there: it has the exact numbers, and it's what you
  // see offline when Chart.js couldn't load.
  const list = $('progress-list');
  list.replaceChildren();
  if (points.length === 0) {
    list.append(el('li', { class: 'empty-note' }, 'Only bodyweight sets so far, so there is no weight to chart.'));
  }
  points.slice().reverse().slice(0, 5).forEach((point) => {
    list.append(el('li', {}, [
      el('span', {}, friendlyDate(point.date, today)),
      el('strong', {}, formatWeight(point.weightKg, unit())),
    ]));
  });

  if (chart) {
    chart.destroy();
    chart = null;
  }
  const canChart = typeof Chart !== 'undefined' && points.length > 0;
  document.querySelector('.chart-box').hidden = !canChart;
  if (!canChart) return;

  // Read our CSS colours so the chart matches light and dark mode.
  const css = getComputedStyle(document.documentElement);
  const ink = css.getPropertyValue('--ink').trim();
  const accent = css.getPropertyValue('--accent').trim();
  const line = css.getPropertyValue('--line').trim();
  const muted = css.getPropertyValue('--muted').trim();
  chart = new Chart($('progress-chart'), {
    type: 'line',
    data: {
      labels: points.map((p) => friendlyDate(p.date, today)),
      datasets: [{
        label: 'Best set (' + unit() + ')',
        data: points.map((p) => Math.round(kgToUnit(p.weightKg, unit()) * 10) / 10),
        borderColor: accent,
        backgroundColor: accent,
        pointRadius: 4,
        tension: 0.2,
      }],
    },
    options: {
      maintainAspectRatio: false,
      animation: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { ticks: { color: muted }, grid: { color: line } },
        y: { ticks: { color: muted }, grid: { color: line }, title: { display: true, text: unit(), color: ink } },
      },
    },
  });
}

// Only a change YOU make in the list counts as a choice (see renderProgress).
$('progress-exercise').addEventListener('change', () => {
  progressChoice = $('progress-exercise').value;
  renderProgress();
});

// ---------- Road to a goal lift ----------
// The goal is typed in your unit and stored in kg, like every weight.

function renderGoal(exerciseId, today) {
  const goals = loadGoals();
  const goalKg = goals[exerciseId];
  $('goal-unit').textContent = unit();
  $('goal-input').value = goalKg ? String(roundForDisplay(kgToUnit(goalKg, unit()))) : '';
  $('goal-text').textContent = goalKg
    ? goalText(goalProjection(state.workouts, exerciseId, goalKg, today), goalKg, unit())
    // The example follows your unit setting: 100 kg is about 225 lb.
    : 'Set a goal, like a ' + (unit() === 'lb' ? '225 lb' : '100 kg') + ' bench, to see a rough date.';
}

$('goal-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const exerciseId = $('progress-exercise').value;
  const typed = $('goal-input').value.trim();
  const goals = loadGoals();
  if (typed === '') {
    delete goals[exerciseId]; // an empty box clears the goal
  } else {
    const value = parseWeight(typed);
    if (value === null || value <= 0) {
      $('goal-text').textContent = 'Type a weight, like 100 or 102.5.';
      markInvalid($('goal-input'), $('goal-text'));
      return;
    }
    goals[exerciseId] = typedWeightToKg(value, goals[exerciseId], unit());
  }
  if (!saveGoals(goals)) {
    $('goal-text').textContent = SAVE_FAILED;
    return;
  }
  renderGoal(exerciseId, todayString());
});

// ---------- Settings and backup ----------

function renderSettings() {
  document.querySelectorAll('input[name="unit"]').forEach((radio) => {
    radio.checked = radio.value === unit();
  });
  $('protein-guide').value = state.settings.proteinGuide || '';
  $('protein-guide').removeAttribute('aria-invalid'); // the box is back to a good number
  $('settings-message').textContent = '';
}

// "change" fires when you leave the box, so it isn't saved on every digit.
$('protein-guide').addEventListener('change', () => {
  const grams = parseAmount($('protein-guide').value);
  if (grams !== null && !isProteinGuide(grams)) {
    $('settings-message').textContent = 'Type whole grams from 10 to 400, or leave it empty for 56.';
    markInvalid($('protein-guide'), $('settings-message'));
    return;
  }
  // An empty box gives null, which cleanSettings drops: back to our default.
  state.settings = cleanSettings({ ...state.settings, proteinGuide: grams });
  $('settings-message').textContent = saveSettings(state.settings)
    ? 'Saved.' : SAVE_FAILED;
  renderFoodDay(); // food.js
});

document.querySelectorAll('input[name="unit"]').forEach((radio) => {
  radio.addEventListener('change', () => {
    // Anything typed but not ticked yet is read in the OLD unit first.
    if (state.active) document.querySelectorAll('#active-exercises .set-row').forEach(readSetRow);
    state.settings = cleanSettings({ ...state.settings, unit: radio.value });
    const saved = saveSettings(state.settings);
    if (state.active) keepActive();
    renderLog();
    if (!saved) $('settings-message').textContent = SAVE_FAILED;
  });
});

// Downloading a file from a web page: put the text in a "Blob" (a file in
// memory), make a temporary link to it, click the link, then clean up.
$('export-button').addEventListener('click', () => {
  const backup = makeBackup({ routines: state.routines, workouts: state.workouts, settings: state.settings, food }, new Date().toISOString());
  const blob = new Blob([JSON.stringify(backup)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = el('a', { href: url, download: 'rep-book-backup-' + todayString() + '.json' });
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  $('backup-message').textContent = 'Backup downloaded: ' + plural(state.routines.length, 'routine') + ', ' + plural(state.workouts.length, 'workout') +
    (food.entries.length ? ', ' + plural(food.entries.length, 'food diary line') : '') + '.';
});

$('import-file').addEventListener('change', async (event) => {
  const file = event.target.files[0];
  event.target.value = ''; // so picking the same file again still fires "change"
  if (!file) return;
  if (file.size > 20 * 1024 * 1024) { // years of diary fit; a video doesn't
    $('backup-message').textContent = 'That file is too big to be a backup.';
    return;
  }
  const result = readBackup(await file.text());
  if (!result.ok) {
    $('backup-message').textContent = result.message + ' Nothing changed.';
    return;
  }
  const routines = mergeById(state.routines, result.routines);
  const workouts = mergeById(state.workouts, result.workouts);
  state.routines = routines.list;
  state.workouts = workouts.list;
  const foodAdded = importFood(result.food); // food.js
  // A browser where you never chose settings takes the file's. Yours win otherwise.
  if (!hasSettings()) state.settings = result.settings;
  // Each one tried, even if the one before failed: save as much as fits.
  const saved = [saveRoutines(state.routines), saveWorkouts(state.workouts), keepFood(), hasSettings() || saveSettings(state.settings)];
  renderRoutines();
  renderLog();
  renderFoodDay(); // the protein guide may be new
  if (saved.includes(false)) {
    $('backup-message').textContent = SAVE_FAILED + ' What you loaded will be gone when you close this page.';
    return;
  }
  $('backup-message').textContent = 'Loaded ' + plural(routines.added, 'new routine') + ' and ' +
    plural(workouts.added, 'new workout') + (foodAdded ? ', plus ' + plural(foodAdded, 'food diary item') : '') + '.' +
    (result.skipped ? ' ' + plural(result.skipped, 'broken item') + ' left out.' : '') +
    (routines.added + workouts.added + foodAdded === 0 ? ' (Everything in it was already here.)' : '');
});

// ---------- Starter splits ----------

function renderSplits() {
  const list = $('split-list');
  list.replaceChildren(...STARTER_SPLITS.map((split) => el('li', { class: 'card split-card', 'data-split': split.id }, [
    el('h3', {}, split.name),
    el('div', { class: 'chips' }, [
      el('span', { class: 'chip' }, split.daysPerWeek + ' a week'),
      el('span', { class: 'chip' }, split.sessionLength),
      el('span', { class: 'chip' }, split.equipment === 'None' ? 'No equipment' : split.equipment),
    ]),
    // The "why this split" card. Only "who it's for" shows; the rest opens
    // on a tap, so the list stays easy to scan.
    el('p', { class: 'muted' }, split.card.who),
    el('details', { class: 'split-days' }, [
      el('summary', {}, 'How it works'),
      el('dl', { class: 'why' }, [
        el('dt', {}, 'The week'), el('dd', {}, split.card.week),
        el('dt', {}, 'How to progress'), el('dd', {}, split.card.progress),
      ]),
    ]),
    el('details', { class: 'split-days' }, [
      el('summary', {}, 'What\'s inside (' + plural(split.days.length, 'day') + ')'),
      ...split.days.map((day) => el('div', { class: 'split-day' }, [
        el('strong', {}, day.name),
        el('ul', {}, day.exercises.map(([exerciseId, sets, reps]) => {
          const exercise = EXERCISES.find((e) => e.id === exerciseId);
          return el('li', {}, exercise.name + ' · ' + sets + ' × ' + reps);
        })),
      ])),
    ]),
    el('button', { type: 'button', class: 'secondary wide', 'data-copy-split': split.id }, 'Copy to my routines'),
  ])));
}

$('split-list').addEventListener('click', (event) => {
  const button = event.target.closest('[data-copy-split]');
  if (!button) return;
  const split = STARTER_SPLITS.find((sp) => sp.id === button.getAttribute('data-copy-split'));
  const ids = split.days.map(() => makeId('r'));
  const routines = copySplit(split, EXERCISES, ids, new Date().toISOString());
  state.routines = state.routines.concat(routines);
  const saved = saveAllRoutines();
  renderRoutines();
  $('splits-message').textContent = !saved ? SAVE_FAILED : 'Added ' + routines.map((r) => r.name).join(', ') + ' to My routines.';
  // Scroll up so you can see the new routines appear.
  $('routine-list').lastElementChild.scrollIntoView({ behavior: scrollMotion(), block: 'center' });
});

// ---------- Progression hints ----------
// Fills the small hint box on each exercise of the workout in progress, with
// a button that puts the suggested weight in every set not ticked yet.

function renderHints() {
  if (!state.active) return;
  state.active.exercises.forEach((ex, exIndex) => {
    const box = document.querySelector('[data-hint="' + exIndex + '"]');
    if (!box) return;
    const hint = progressionHint(state.workouts, ex.exerciseId, unit());
    box.replaceChildren();
    if (!hint) return;
    box.append(progressionText(hint, unit(), ex.name));
    if (hint.kind === 'weight') {
      box.append(' ', el('button', { type: 'button', class: 'link-button', 'data-use-weight': hint.toKg }, 'Use ' + formatWeight(hint.toKg, unit())));
    }
  });
}

$('active-exercises').addEventListener('click', (event) => {
  const button = event.target.closest('[data-use-weight]');
  if (!button) return;
  const exIndex = Number(button.closest('[data-ex]').getAttribute('data-ex'));
  const weightKg = Number(button.getAttribute('data-use-weight'));
  changeActive((exercises) => exercises[exIndex].sets.forEach((set) => {
    if (!set.done) set.weightKg = weightKg;
  }));
});

// ---------- Redraw the whole Log tab ----------

function renderLog() {
  renderFirstSteps(); // a finished workout can tick a step
  renderStartCard();
  renderActive();
  renderPlates(); // the unit may have changed in Settings
  renderHistory();
  renderMuscleMap();
  renderProgress();
  renderSettings();
}

// ---------- Account ----------
// Three looks for one card: accounts off, logged out (form), logged in.

function renderAccount() {
  const session = loadSession();
  $('account-off').hidden = cloudIsOn();
  $('account-form').hidden = !cloudIsOn() || Boolean(session);
  $('account-in').hidden = !session;
  $('account-who').textContent = session ? session.user.email : '';
  $('storage-note').textContent = session
    ? 'Synced to your account. Works offline too.'
    : 'Your data stays in this browser.';
  renderUploadOffer();
}

// Logging in or out switches which data storage.js hands us (your account's
// copy or this device's), so reload everything and redraw.
// switchedAccount: also close the routine editor, since the routine being
// edited belongs to the other account's data.
function reloadData(switchedAccount) {
  state.routines = loadRoutines();
  state.workouts = loadWorkouts();
  state.confirmDeleteId = null;
  if (switchedAccount) {
    closeEditor();
    const form = $('history-list').querySelector('.fix-form');
    if (form) form.remove(); // it belongs to the other account's workout
  }
  renderRoutines();
  renderLog();
  renderAccount();
}

// storage.js calls this while it syncs.
onSyncChange((status, message) => {
  $('sync-status').textContent =
    status === 'saving' ? 'Saving online...' :
    status === 'saved' ? 'Everything is saved online.' :
    message + ' Your changes are safe in this browser and will be sent later.';
});

// Get the account's data, then show it.
// pulledOnce: the upload offer waits for this, so it compares with the
// account's real data and not an empty copy.
let pulledOnce = false;
async function syncAndShow() {
  const result = await pullFromCloud();
  if (result.ok) {
    pulledOnce = true;
    reloadData(false);
  }
  return result;
}

function renderUploadOffer() {
  const offer = loadSession() && pulledOnce ? uploadOffer() : null;
  $('upload-offer').hidden = !offer;
  if (offer) {
    $('upload-text').textContent = 'This browser has ' + plural(offer.routines.length, 'routine') + ' and ' +
      plural(offer.workouts.length, 'workout') + ' from before you logged in. Add them to your account?';
  }
}

function answerOffer(yes) {
  const added = answerUploadOffer(yes);
  reloadData(false);
  $('account-message').textContent = yes
    ? 'Added ' + plural(added.routines, 'routine') + ' and ' + plural(added.workouts, 'workout') + ' to your account.'
    : 'OK. They stay in this browser for when you are logged out.';
}
$('upload-yes').addEventListener('click', () => answerOffer(true));
$('upload-no').addEventListener('click', () => answerOffer(false));

// Both buttons read the same two boxes. isNew picks the password rule and
// which cloud call to make.
async function submitAccount(isNew) {
  const email = $('account-email').value;
  const password = $('account-password').value;
  const problem = credentialsProblem(email, password, isNew);
  if (problem) {
    $('account-message').textContent = problem;
    // credentialsProblemField (cloud.js) says which of the two boxes to fix.
    const field = credentialsProblemField(email, password, isNew);
    markInvalid(field === 'email' ? $('account-email') : $('account-password'), $('account-message'));
    return;
  }
  // Disable the buttons while waiting so a double click doesn't send twice.
  $('login-button').disabled = true;
  $('signup-button').disabled = true;
  $('account-message').textContent = isNew ? 'Creating your account...' : 'Logging in...';
  const result = isNew ? await signUp(email, password) : await logIn(email, password);
  $('login-button').disabled = false;
  $('signup-button').disabled = false;
  if (!result.ok) {
    $('account-message').textContent = result.message;
    return;
  }
  $('account-password').value = ''; // don't leave the password sitting in the page
  $('account-message').textContent = result.needsConfirm
    ? 'Almost done: open the email Supabase sent you, click the link, then come back and log in.'
    : 'Logged in.';
  if (result.session) {
    pulledOnce = false;
    reloadData(true); // switch to the account's copy right away
    // The login form (and the button you pressed) just hid: land on the card's title.
    focusHeading($('account-title'));
    await syncAndShow();
  }
}

$('account-form').addEventListener('submit', (event) => {
  event.preventDefault(); // stay on the page instead of sending the form away
  submitAccount(false);
});
$('signup-button').addEventListener('click', () => submitAccount(true));
$('sync-button').addEventListener('click', syncAndShow);

async function doLogOut(force) {
  $('logout-button').disabled = true;
  const result = await logOut(force);
  $('logout-button').disabled = false;
  $('logout-anyway').hidden = result.ok;
  if (!result.ok) {
    $('account-message').textContent = 'Your last changes are not online yet (' + result.message +
      ') Connect to the internet and try again, or log out anyway: they will be sent next time you log in here.';
    return;
  }
  $('account-message').textContent = 'Logged out. You are back to the data saved in this browser.';
  pulledOnce = false;
  reloadData(true);
  focusHeading($('account-title')); // the Log out button is hidden now
}
$('logout-button').addEventListener('click', () => doLogOut(false));

// Delete account: the button wakes up only when the box says DELETE.
const DELETE_WORD = 'DELETE';
$('delete-confirm').addEventListener('input', () => {
  $('delete-account').disabled = $('delete-confirm').value.trim().toUpperCase() !== DELETE_WORD;
});
$('delete-account').addEventListener('click', async () => {
  $('delete-account').disabled = true;
  const result = await deleteAccount();
  if (!result.ok) {
    $('account-message').textContent = 'Nothing was deleted: ' + result.message;
    $('delete-account').disabled = false;
    return;
  }
  $('delete-confirm').value = '';
  document.querySelector('.delete-account').open = false;
  $('account-message').textContent = 'Your account and its data are deleted. You are back to the data saved in this browser.';
  pulledOnce = false;
  reloadData(true);
  focusHeading($('account-title'));
});
$('logout-anyway').addEventListener('click', () => doLogOut(true));

// On page load: if logged in, fetch the latest from the account (another
// device may have changed things). If that fails, the saved copy is shown.
if (loadSession()) syncAndShow().then(renderAccount);

// ---------- Community ----------
// The posts are other people's: they're only kept in memory while the page
// is open, never in localStorage. Text goes in with el() (textContent), so a
// post titled "<script>" just shows those characters.
const community = {
  posts: [],
  me: null,              // your user id, to mark your own posts
  sharing: null,         // the routine in the Share form, or null
  confirmUnshareId: null, // which post shows "Unshare? Keep / Unshare"
  savedIds: [],          // posts you saved a copy of during this visit
  sort: 'top',           // 'top' or 'new'
  filter: null,          // null (all posts), or { forksOf, title } / { id, title }
  voting: [],            // posts whose vote is on its way (ignore extra clicks)
  // One post's comments are open at a time.
  openComments: null,    // the post id, or null
  comments: [],
  commentsStatus: '',
  commentDraft: { body: '', author: '' }, // kept here so a redraw doesn't erase what you typed
  member: false,
  admin: false,
  reporting: null,       // { kind: 'post' | 'comment', id } while a report form is open
  reportDraft: { reason: '', note: '' },
  reportedIds: [],       // what you reported during this visit
  showReports: false,    // admins: the reports view instead of the posts
  reports: [],
};

function communityStatus(text) {
  $('community-status').textContent = text;
}

// Top, New, a fork filter, Back and the tab can each start a load before the
// last one has answered. Only the newest answer may draw the list (see
// makeLatestTracker in logic.js). communityLoading is the newest load, so an
// older one can wait for it: "await refreshCommunity()" then always ends
// with the list on screen matching the buttons.
const communityLoads = makeLatestTracker();
let communityLoading = Promise.resolve();

function refreshCommunity() {
  communityLoading = loadAndShowCommunity(communityLoads.start());
  return communityLoading;
}

async function loadAndShowCommunity(ticket) {
  communityStatus('Loading...');
  $('community-refresh').disabled = true;
  // Accounts off (config.js is empty): there is nothing to refresh or sort,
  // so those buttons go and only the sentence that says why stays.
  const off = !cloudIsOn();
  $('community-refresh').hidden = off;
  // A bar says what you're looking at, and the sort hides.
  $('community-filter').hidden = !community.filter;
  $('community-filter-title').textContent = community.filter ? community.filter.title : '';
  document.querySelector('.sort-toggle').hidden = off || Boolean(community.filter);
  const result = await loadCommunity(community.sort, community.filter);
  // A newer load started while we waited: this answer is old, drop it.
  if (!communityLoads.isLatest(ticket)) return communityLoading;
  $('community-refresh').disabled = false;
  if (!result.ok) {
    community.posts = [];
    communityStatus(result.message);
  } else {
    community.posts = result.posts;
    community.me = result.me;
    community.member = result.member;
    community.admin = result.admin;
    communityStatus(!result.member ? ''
      : result.posts.length === 0 ? 'Nothing shared yet. Be the first: press Share on one of your routines.'
      : '');
  }
  // Not joined yet, the join card replaces the list.
  const joining = result.ok && !result.member;
  $('community-join').hidden = !joining;
  document.querySelector('.sort-toggle').hidden = off || joining || Boolean(community.filter);
  $('reports-button').hidden = !community.admin;
  renderCommunity();
}

function renderCommunity() {
  const list = $('community-list');
  // Every click here redraws the list; remember which button had focus so the
  // keyboard stays on "the same" button afterwards (see rememberFocus).
  const focusSelector = rememberFocus(list);
  list.replaceChildren();
  const today = todayString();
  community.posts.forEach((post) => {
    const mine = post.userId === community.me;
    const confirming = community.confirmUnshareId === post.id;
    const saved = community.savedIds.includes(post.id);
    list.append(el('li', { class: 'card', 'data-post': post.id }, [
      el('h3', {}, [post.title, mine ? el('span', { class: 'mine-badge' }, 'You') : null]),
      el('p', { class: 'post-meta' }, 'by ' + post.author + ' · ' + friendlyDate(localDateString(new Date(post.createdAt)), today)),
      // Only the author and admins ever receive a hidden post.
      post.hidden ? el('p', { class: 'hidden-badge' }, mine ? 'Hidden by a moderator: only you can see it' : 'Hidden') : null,
      // Where it came from, and how many shared posts came from it.
      (post.parent || post.forkCount > 0) ? el('p', { class: 'post-lineage' }, [
        post.parent ? el('button', { type: 'button', class: 'link-button', 'data-action': 'show-parent' }, '⑂ Forked from ' + post.parent.title) : null,
        post.forkCount > 0 ? el('button', { type: 'button', class: 'link-button', 'data-action': 'show-forks' }, forkCountText(post.forkCount)) : null,
      ]) : null,
      post.description ? el('p', { class: 'post-description' }, post.description) : null,
      el('p', { class: 'muted' }, routineSummary(post.routine)),
      el('p', { class: 'exercise-names' }, post.routine.exercises.map((ex) => ex.name).join(', ')),
      el('div', { class: 'button-row', hidden: confirming }, [
        // One button that switches on and off, like the set ticks.
        el('button', {
          type: 'button',
          class: 'vote-button',
          'data-action': 'vote',
          'aria-pressed': String(post.voted),
          'aria-label': (post.voted ? 'Remove your upvote' : 'Upvote') + ' (' + plural(post.votes, 'upvote') + ')',
        }, '▲ ' + post.votes),
        // aria-disabled (not disabled) once saved: a disabled button would drop
        // the keyboard focus you just pressed it with.
        el('button', { type: 'button', class: 'primary', 'data-action': 'save-copy', 'aria-disabled': saved ? 'true' : null }, saved ? 'Saved to your routines' : 'Save a copy'),
        el('button', {
          type: 'button',
          class: 'secondary',
          'data-action': 'comments',
          'aria-expanded': String(community.openComments === post.id),
        }, 'Comments (' + post.commentCount + ')'),
        mine ? el('button', { type: 'button', class: 'quiet', 'data-action': 'unshare' }, 'Unshare') : null,
        !mine ? reportButton('post', post.id) : null,
      ]),
      isReporting('post', post.id) ? renderReportForm() : null,
      community.openComments === post.id ? renderComments() : null,
      confirming ? el('div', { class: 'confirm', role: 'group', 'aria-label': 'Confirm unshare' }, [
        el('p', {}, 'Stop sharing "' + post.title + '"? Your own routine stays as it is.'),
        el('div', { class: 'button-row' }, [
          el('button', { type: 'button', class: 'secondary', 'data-action': 'keep-shared' }, 'Keep sharing'),
          el('button', { type: 'button', class: 'danger', 'data-action': 'confirm-unshare' }, 'Unshare'),
        ]),
      ]) : null,
    ]));
  });
  if (community.confirmUnshareId) {
    const keep = list.querySelector('[data-action="keep-shared"]');
    if (keep) keep.focus();
  } else {
    restoreFocus(list, focusSelector);
  }
}

// Focus one button of one post card (after a redraw).
function focusPostButton(postId, ownPairs, inside) {
  const selector = attributeSelector([['data-post', postId]]) + ' ' + (inside ? inside + ' ' : '') + attributeSelector(ownPairs);
  const button = $('community-list').querySelector(selector);
  if (button) button.focus();
  return Boolean(button);
}

$('community-list').addEventListener('click', async (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const post = community.posts.find((p) => p.id === button.closest('[data-post]').getAttribute('data-post'));
  if (!post) return;
  const action = button.getAttribute('data-action');

  if (action === 'save-copy') {
    if (community.savedIds.includes(post.id)) return; // already saved (the button only looks disabled)
    state.routines.push(routineFromPost(post, makeId('r'), new Date().toISOString()));
    saveAllRoutines();
    renderRoutines();
    community.savedIds.push(post.id);
    renderCommunity();
    announce('Saved a copy of "' + post.title + '" to your routines.');
  }
  if (action === 'vote') {
    // "Optimistic": show the new count right away, then tell the database.
    // If that fails, put the old post back and say why.
    // A second click while the first is still travelling is ignored, so an
    // "unvote" can never arrive before its "vote".
    if (community.voting.includes(post.id)) return;
    community.voting.push(post.id);
    const before = post;
    const after = withVote(post, !post.voted);
    replacePost(after);
    renderCommunity();
    const result = await setVote(post.id, after.voted);
    community.voting = community.voting.filter((id) => id !== post.id);
    if (!result.ok) {
      replacePost(before);
      communityStatus(result.message);
      renderCommunity();
    }
    return;
  }
  if (action === 'show-forks') {
    await showFiltered({ forksOf: post.id, title: 'Forks of "' + post.title + '"' });
    $('community-back').focus(); // the list was replaced: start at the bar that says what this is
    return;
  }
  if (action === 'show-parent' && post.parent) {
    await showFiltered({ id: post.parent.id, title: 'The original of "' + post.title + '"' });
    $('community-back').focus();
    return;
  }
  if (action === 'report' || action === 'report-cancel') {
    const kind = button.getAttribute('data-kind');
    const id = button.getAttribute('data-id');
    if (action === 'report' && community.reportedIds.includes(id)) return; // already reported
    community.reporting = action === 'report' ? { kind, id } : null;
    community.reportDraft = { reason: '', note: '' };
    renderCommunity();
    // Opening: straight to the first question. Cancel: back to Report.
    if (action === 'report') $('community-list').querySelector('[name="report-reason"]')?.focus();
    else focusPostButton(post.id, [['data-action', 'report'], ['data-id', id]]);
    return;
  }
  if (action === 'report-send') {
    submitReport(button);
    return;
  }
  if (action === 'comments') {
    toggleComments(post);
    return;
  }
  if (action === 'delete-comment') {
    deleteOneComment(post, button.closest('[data-comment]').getAttribute('data-comment'));
    return;
  }
  if (action === 'unshare') community.confirmUnshareId = post.id;
  if (action === 'keep-shared') {
    community.confirmUnshareId = null;
    renderCommunity();
    focusPostButton(post.id, [['data-action', 'unshare']]); // back where you started
    return;
  }
  if (action === 'confirm-unshare') {
    community.confirmUnshareId = null;
    const result = await unshareRoutine(post.id);
    if (!result.ok) {
      communityStatus(result.message);
      renderCommunity();
      focusPostButton(post.id, [['data-action', 'unshare']]);
      return;
    }
    await refreshCommunity();
    announce('Stopped sharing "' + post.title + '".');
    focusHeading($('community-title')); // the post is gone from the list
    return;
  }
  renderCommunity();
});

// Escape in "Stop sharing?" or in a report form backs out, like its Keep/Cancel button.
$('community-list').addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  // Only when Escape is pressed INSIDE that question or form: Escape in a
  // comment box elsewhere in the list must not throw away a report draft.
  let back = null;
  if (community.confirmUnshareId && event.target.closest('.confirm')) {
    back = $('community-list').querySelector('[data-action="keep-shared"]');
  } else if (community.reporting && event.target.closest('.report-form')) {
    back = $('community-list').querySelector('[data-action="report-cancel"]');
  }
  if (back) back.click();
});

// ---------- Comments ----------
// Drawn inside the open post's card.
function renderComments() {
  return el('div', { class: 'comments' }, [
    // Only one post's comments are open at a time, so this id is unique. The
    // comment boxes point at it with aria-describedby when something's wrong.
    el('p', { class: 'form-message', role: 'status', id: 'comments-status' }, community.commentsStatus),
    el('ul', { class: 'comment-list' }, community.comments.map((comment) =>
      el('li', { 'data-comment': comment.id }, [
        el('p', { class: 'post-meta' }, comment.author + ' · ' + friendlyDate(localDateString(new Date(comment.createdAt)), todayString())),
        el('p', { class: 'post-description' }, comment.body),
        comment.hidden ? el('p', { class: 'hidden-badge' }, comment.userId === community.me ? 'Hidden by a moderator: only you can see it' : 'Hidden') : null,
        comment.userId === community.me
          ? el('button', { type: 'button', class: 'quiet small', 'data-action': 'delete-comment' }, 'Delete')
          : reportButton('comment', comment.id),
        isReporting('comment', comment.id) ? renderReportForm() : null,
      ]))),
    el('form', { class: 'comment-form', novalidate: true }, [
      el('label', { class: 'field' }, [
        el('span', {}, 'Your comment'),
        (() => {
          const box = el('textarea', { name: 'comment-body', rows: 2, maxlength: COMMENT_LENGTH });
          box.value = community.commentDraft.body;
          return box;
        })(),
      ]),
      el('label', { class: 'field' }, [
        el('span', {}, 'Name shown'),
        el('input', { type: 'text', name: 'comment-author', maxlength: COMMUNITY.authorLength, value: community.commentDraft.author, autocomplete: 'nickname' }),
      ]),
      el('button', { type: 'submit', class: 'primary' }, 'Post comment'),
    ]),
  ]);
}

async function loadOpenComments(postId) {
  const result = await loadComments(postId);
  if (community.openComments !== postId) return; // closed or switched while loading
  community.comments = result.ok ? result.comments : [];
  community.commentsStatus = !result.ok ? result.message
    : result.comments.length === 0 ? 'No comments yet. Say something kind or useful.' : '';
  renderCommunity();
}

async function toggleComments(post) {
  if (community.openComments === post.id) {
    community.openComments = null;
    renderCommunity();
    return;
  }
  community.openComments = post.id;
  community.comments = [];
  community.commentsStatus = 'Loading comments...';
  community.commentDraft = { body: '', author: community.commentDraft.author || loadPublishName() };
  renderCommunity();
  await loadOpenComments(post.id);
}

// Typing is saved in the state, so a redraw (say, an upvote) keeps it.
$('community-list').addEventListener('input', (event) => {
  if (event.target.name === 'comment-body') community.commentDraft.body = event.target.value;
  if (event.target.name === 'comment-author') community.commentDraft.author = event.target.value;
});

$('community-list').addEventListener('submit', async (event) => {
  event.preventDefault();
  const post = community.posts.find((p) => p.id === community.openComments);
  if (!post) return;
  const button = event.target.querySelector('button[type="submit"]');
  const check = commentCheck(community.commentDraft);
  if (check.message) {
    community.commentsStatus = check.message;
    renderCommunity();
    // The status line was just redrawn (new elements aren't always read out),
    // so say it through the announcer too, and put the cursor in the box to fix.
    announce(check.message);
    const box = $('community-list').querySelector('[name="' + (check.field === 'body' ? 'comment-body' : 'comment-author') + '"]');
    if (box) markInvalid(box, $('comments-status'));
    return;
  }
  button.disabled = true; // no double comments from a double click
  const result = await postComment(post.id, community.commentDraft);
  if (!result.ok) {
    button.disabled = false;
    community.commentsStatus = result.message;
    renderCommunity();
    return;
  }
  community.commentDraft.body = '';
  replacePost({ ...post, commentCount: post.commentCount + 1 });
  await loadOpenComments(post.id);
  announce('Comment posted.');
  // Ready for another comment (the Post button was disabled while sending).
  $('community-list').querySelector('[name="comment-body"]')?.focus();
});

async function deleteOneComment(post, commentId) {
  const result = await removeComment(commentId);
  if (!result.ok) {
    community.commentsStatus = result.message;
    renderCommunity();
    return;
  }
  replacePost({ ...post, commentCount: Math.max(0, post.commentCount - 1) });
  await loadOpenComments(post.id);
  announce('Comment deleted.');
  // Its Delete button is gone: go back to the post's Comments button.
  focusPostButton(post.id, [['data-action', 'comments']]);
}

// ---------- Moderation ----------

function isReporting(kind, id) {
  return Boolean(community.reporting && community.reporting.kind === kind && community.reporting.id === id);
}

function reportButton(kind, id) {
  const done = community.reportedIds.includes(id);
  return el('button', {
    type: 'button',
    class: 'quiet small',
    'data-action': 'report',
    'data-kind': kind,
    'data-id': id,
    // aria-disabled keeps the focus on it once it says "Reported".
    'aria-disabled': done ? 'true' : null,
  }, done ? 'Reported' : 'Report');
}

// A small form inside the card: a reason (required) and a note (optional).
function renderReportForm() {
  const { kind, id } = community.reporting;
  const reason = el('select', { name: 'report-reason', 'aria-label': 'Why are you reporting this?' }, [
    el('option', { value: '' }, 'Pick a reason'),
    ...REPORT_REASONS.map((r) => el('option', { value: r.value }, r.label)),
  ]);
  reason.value = community.reportDraft.reason;
  const note = el('input', { type: 'text', name: 'report-note', maxlength: REPORT_NOTE_LENGTH, placeholder: 'Anything to add? (optional)', 'aria-label': 'Note for the admin' });
  note.value = community.reportDraft.note;
  return el('div', { class: 'report-form', role: 'group', 'aria-label': 'Report' }, [
    el('p', { class: 'small' }, 'Only an admin sees reports. The person is not told who reported.'),
    el('label', { class: 'field' }, [el('span', {}, 'Reason'), reason]),
    el('label', { class: 'field' }, [el('span', {}, 'Note'), note]),
    el('div', { class: 'button-row' }, [
      el('button', { type: 'button', class: 'primary', 'data-action': 'report-send', 'data-kind': kind, 'data-id': id }, 'Send report'),
      el('button', { type: 'button', class: 'secondary', 'data-action': 'report-cancel', 'data-kind': kind, 'data-id': id }, 'Cancel'),
    ]),
  ]);
}

$('community-list').addEventListener('change', (event) => {
  if (event.target.name === 'report-reason') community.reportDraft.reason = event.target.value;
});
$('community-list').addEventListener('input', (event) => {
  if (event.target.name === 'report-note') community.reportDraft.note = event.target.value;
});

async function submitReport(button) {
  const { kind, id } = community.reporting;
  const problem = reportProblem(community.reportDraft);
  if (problem) {
    communityStatus(problem);
    // Both report problems are fixed in this card: the reason (most often) or the note.
    const reasonBox = $('community-list').querySelector('[name="report-reason"]');
    const noteBox = $('community-list').querySelector('[name="report-note"]');
    markInvalid(reasonBox && !reasonBox.value ? reasonBox : noteBox, $('community-status'));
    return;
  }
  button.disabled = true;
  const target = kind === 'comment' ? { commentId: id } : { postId: id };
  const result = await sendReport(target, community.reportDraft);
  button.disabled = false;
  if (!result.ok) {
    communityStatus(result.message);
    return;
  }
  community.reporting = null;
  community.reportedIds.push(id);
  communityStatus(result.already ? 'You had already reported this. Thanks.' : 'Thanks. An admin will look at it.');
  renderCommunity();
  // The form closed: back to its Report button (it now says "Reported").
  $('community-list').querySelector(attributeSelector([['data-action', 'report'], ['data-id', id]]))?.focus();
}

$('join-button').addEventListener('click', async () => {
  if (!$('join-adult').checked) {
    $('join-message').textContent = 'Tick the box to confirm you are 18 or older.';
    markInvalid($('join-adult'), $('join-message'));
    return;
  }
  $('join-button').disabled = true;
  const result = await joinCommunity();
  $('join-button').disabled = false;
  $('join-message').textContent = result.ok ? '' : result.message;
  if (result.ok) {
    await refreshCommunity();
    announce('You joined the community.');
    focusHeading($('community-title')); // the join card just hid
  }
});
// A checkbox sends "change", not "input": take its wrong mark off when ticked.
$('join-adult').addEventListener('change', () => {
  $('join-adult').removeAttribute('aria-invalid');
  $('join-adult').removeAttribute('aria-describedby');
});

// Admins: the list of reports, instead of the posts.
async function showReports(on) {
  community.showReports = on;
  $('admin-reports').hidden = !on;
  $('community-list').hidden = on;
  document.querySelector('.sort-toggle').hidden = on || Boolean(community.filter);
  if (!on) return refreshCommunity();
  $('reports-status').textContent = 'Loading...';
  const result = await loadReports();
  community.reports = result.ok ? result.reports : [];
  $('reports-status').textContent = !result.ok ? result.message
    : result.reports.length === 0 ? 'No reports. All calm.' : '';
  renderReports();
}

function renderReports() {
  const list = $('report-list');
  list.replaceChildren();
  community.reports.forEach((report) => {
    list.append(el('li', { class: 'card', 'data-report': report.id }, [
      el('p', { class: 'post-meta' }, (report.kind === 'post' ? 'Post' : 'Comment') + ' by ' + report.about.author + ' · ' + reportReasonLabel(report.reason)),
      el('p', { class: 'report-quote' }, report.about.text),
      report.note ? el('p', { class: 'small' }, 'Note: ' + report.note) : null,
      report.about.hidden ? el('p', { class: 'hidden-badge' }, 'Hidden') : null,
      el('div', { class: 'button-row' }, [
        el('button', { type: 'button', class: 'primary', 'data-action': report.about.hidden ? 'unhide' : 'hide' }, report.about.hidden ? 'Show it again' : 'Hide it'),
        el('button', { type: 'button', class: 'secondary', 'data-action': 'dismiss' }, 'Dismiss report'),
      ]),
    ]));
  });
}

$('report-list').addEventListener('click', async (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const report = community.reports.find((r) => r.id === button.closest('[data-report]').getAttribute('data-report'));
  if (!report) return;
  const action = button.getAttribute('data-action');
  button.disabled = true;
  const result = action === 'dismiss'
    ? await dismissOneReport(report.id)
    : await hideThing(report.kind, report.targetId, action === 'hide');
  if (!result.ok) {
    button.disabled = false;
    button.focus();
    $('reports-status').textContent = result.message;
    return;
  }
  const ids = community.reports.map((r) => r.id);
  await showReports(true);
  announce(action === 'dismiss' ? 'Report dismissed.' : action === 'hide' ? 'Hidden.' : 'Shown again.');
  // The same report's next button if it's still there, else the next report, else Back.
  const list = $('report-list');
  const same = list.querySelector(attributeSelector([['data-report', report.id]]) + ' button');
  const nextId = neighbourAfterRemoval(ids, report.id);
  const next = nextId && list.querySelector(attributeSelector([['data-report', nextId]]) + ' button');
  (same || next || $('reports-back')).focus();
});

$('reports-button').addEventListener('click', async () => {
  await showReports(true);
  (document.querySelector('#report-list button') || $('reports-back')).focus();
});
$('reports-back').addEventListener('click', async () => {
  await showReports(false);
  $('reports-button').focus(); // the Back button hid with the reports
});

// Show only some posts (forks of one, or one original).
function showFiltered(filter) {
  community.filter = filter;
  community.openComments = null;
  const loading = refreshCommunity();
  window.scrollTo(0, 0);
  return loading;
}
$('community-back').addEventListener('click', () => {
  showFiltered(null);
  focusHeading($('community-title')); // the bar with this button just hid
});

function replacePost(post) {
  community.posts = community.posts.map((p) => (p.id === post.id ? post : p));
}

// Top / New. The list is fetched again in the new order.
function setSort(sort) {
  community.sort = sort;
  $('sort-top').setAttribute('aria-pressed', String(sort === 'top'));
  $('sort-new').setAttribute('aria-pressed', String(sort === 'new'));
  refreshCommunity();
}
$('sort-top').addEventListener('click', () => setSort('top'));
$('sort-new').addEventListener('click', () => setSort('new'));

// Opens the Share form for one of your routines, filled with what you shared
// last time if you already shared it (sharing again updates the same post).
async function openShareForm(routine) {
  showTab($('tab-community'));
  community.sharing = routine;
  $('publish-message').textContent = '';
  $('publish-form').hidden = false;
  $('publish-title').focus();
  await refreshCommunity();
  // Join first (the join card is showing), then press Share again.
  if (!community.member) {
    closeShareForm();
    focusHeading($('join-title'));
    return;
  }
  const existing = myPostFor(community.posts, community.me, routine.id);
  $('publish-heading').textContent = existing ? 'Update what you shared' : 'Share "' + routine.name + '"';
  $('publish-submit').textContent = existing ? 'Update' : 'Share';
  $('publish-title').value = existing ? existing.title : routine.name;
  $('publish-description').value = existing ? existing.description : '';
  $('publish-author').value = existing ? existing.author : loadPublishName();
}

function closeShareForm() {
  community.sharing = null;
  $('publish-form').hidden = true;
}

$('publish-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!community.sharing) return;
  const form = {
    title: $('publish-title').value,
    description: $('publish-description').value,
    author: $('publish-author').value,
  };
  const check = publishCheck(form);
  if (check.message) {
    $('publish-message').textContent = check.message;
    markInvalid($('publish-' + check.field), $('publish-message'));
    return;
  }
  $('publish-submit').disabled = true; // no double posts from a double click
  $('publish-message').textContent = 'Sharing...';
  const result = await shareRoutine(community.sharing, form);
  $('publish-submit').disabled = false;
  if (!result.ok) {
    $('publish-message').textContent = result.message;
    return;
  }
  closeShareForm();
  await refreshCommunity();
  announce('Shared.');
  focusHeading($('community-title')); // the form just closed
});
$('publish-cancel').addEventListener('click', () => {
  closeShareForm();
  focusHeading($('community-title'));
});
$('community-refresh').addEventListener('click', refreshCommunity);
// Opening the tab always shows the latest posts.
$('tab-community').addEventListener('click', refreshCommunity);

// ---------- Card of the day ----------
// One card from data/reading-cards.js, the same all day (logic.js cardForDay).
// textContent, not innerHTML: card text is shown as text, never run as code.
const TOPIC_LABELS = { training: 'Training', sleep: 'Sleep', food: 'Food' };

function renderDailyCard() {
  const card = cardForDay(READING_CARDS, todayString());
  if (!card) return;
  $('daily-card-topic').textContent = TOPIC_LABELS[card.topic];
  $('daily-card-title').textContent = card.title;
  $('daily-card-text').textContent = card.text;
  $('daily-card-link').textContent = card.source.label;
  $('daily-card-link').href = card.source.url;
  $('daily-card').hidden = false;
}
// Opening the tab picks the card again, so a page left open overnight shows the new day's card.
$('tab-learn').addEventListener('click', renderDailyCard);

// ---------- A new day while the page is open ----------
// A phone can keep this tab open for days, and nothing redrew the parts that
// depend on the date: the muscle map kept counting a workout from 7 days ago
// as "this week", and History still said "Today" about yesterday. Check once
// a minute, and when you come back to the tab, and redraw those parts only
// when the date really changed. (Not the workout in progress: redrawing it
// could wipe a weight you are typing at midnight.)
let drawnDay = todayString();
function redrawIfNewDay() {
  if (todayString() === drawnDay) return;
  foodNewDay(drawnDay); // food.js
  drawnDay = todayString();
  renderHistory();
  renderMuscleMap();
  renderDailyCard();
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') redrawIfNewDay();
});
setInterval(redrawIfNewDay, 60 * 1000);

// ---------- Another tab of the app saved something ----------
// Take its version, so this tab's next save doesn't erase it (storage.js).
onOtherTab((name) => {
  if (name === 'routines') {
    state.routines = loadRoutines();
    renderRoutines();
    renderStartCard();
  }
  if (name === 'workouts') {
    state.workouts = loadWorkouts();
    renderFirstSteps();
    renderHistory();
    renderMuscleMap();
    renderProgress();
  }
  if (name === 'active') {
    state.active = loadActiveWorkout();
    if (!state.active) { // finished or discarded over there
      stopRestTimer();
      hideDiscardQuestion();
    }
    renderStartCard();
    renderActive();
  }
  if (name === 'settings') {
    state.settings = loadSettings();
    renderLog();
    renderFoodDay();
  }
  if (name === 'food') reloadFood(); // food.js
});

// ---------- Start ----------

renderDailyCard();
renderRoutines();
renderSplits();
renderLog();
renderAccount();
// If a workout was going when the page was closed, open straight on it.
if (state.active) showTab($('tab-log'));
checkRoutineLink(); // opened from a friend's "#routine=..." link?
