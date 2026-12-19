// app.js: the page. One device pretends to be a whole friend group.
// The rule of this file: a person's screen is drawn ONLY from viewFor(...).
// Later a real phone will receive just that object from the server, so if a
// name isn't in the view, this page has no business showing it.

const HOST_ID = 'sam';
const PEOPLE = [
  { id: 'sam', name: 'Sam' },
  { id: 'lina', name: 'Lina' },
  { id: 'omar', name: 'Omar' },
  { id: 'jade', name: 'Jade' },
  { id: 'theo', name: 'Theo' },
];
const SAVE_KEY = 'threshold-plans-prototype';
const HOUR = 60 * 60 * 1000; // in milliseconds

// Word printed on the ticket's rubber stamp for each status from logic.js.
const STAMP_WORDS = { open: 'waiting', on: 'on', cancelled: 'cancelled', expired: 'expired' };

function freshState() {
  // offsetMs: how far "Pretend it's later" has pushed the clock forward.
  return { plan: null, me: HOST_ID, offsetMs: 0, notified: [] };
}

// localStorage keeps text in the browser between visits. It can throw
// (private mode, storage full, broken saved text), so we never let it crash the page.
function load() {
  try {
    return cleanSaved(JSON.parse(localStorage.getItem(SAVE_KEY)));
  } catch {
    return freshState();
  }
}

// Saved text can be from an older version of this page or edited by hand.
// Before, it was used as is: a plan without "answers", or "notified" that
// wasn't a list, made render() throw on the first line it touched, and the
// page stayed blank. Now each part is kept only if it's usable, and a broken
// part falls back to its fresh value (the rest is kept).
function cleanSaved(saved) {
  const fresh = freshState();
  if (typeof saved !== 'object' || saved === null) return fresh;
  return {
    plan: isUsablePlan(saved.plan) ? saved.plan : null, // isUsablePlan is in logic.js (tested)
    me: PEOPLE.some((p) => p.id === saved.me) ? saved.me : fresh.me,
    // A whole, non-negative number of ms, and not absurdly big: a huge one
    // makes new Date(...) invalid, and toISOString() then throws.
    offsetMs: Number.isInteger(saved.offsetMs) && saved.offsetMs >= 0 && saved.offsetMs <= 1000 * 24 * HOUR
      ? saved.offsetMs : fresh.offsetMs,
    notified: Array.isArray(saved.notified) ? saved.notified.filter((id) => typeof id === 'string') : fresh.notified,
  };
}

function save() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    // Can't save: the page still works, it just forgets on reload.
  }
}

let state = load();

function $(id) {
  return document.getElementById(id);
}

function nameOf(id) {
  const person = PEOPLE.find((p) => p.id === id);
  return person ? person.name : id;
}

// The page's clock: real time plus the pretend offset. The logic functions
// never read the clock themselves; we hand them this.
function now() {
  return new Date(Date.now() + state.offsetMs).toISOString();
}

function formatTime(iso) {
  return new Date(iso).toLocaleString([], {
    weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

// <input type="datetime-local"> gives local time like "2026-12-12T20:00".
// new Date() reads it as local time; toISOString() turns it into the plan's format.
// An empty box stays '' so createPlan can say "not a valid date".
// Browsers without a date picker show a plain text box, where you can type
// anything. new Date('tomorrow').toISOString() throws "Invalid time value",
// which is what the page used to show; '' gets createPlan's clear message.
function toIso(value) {
  const date = new Date(value);
  return value && !Number.isNaN(date.getTime()) ? date.toISOString() : '';
}

// Two digits, so 7 becomes "07".
function pad(n) {
  return String(n).padStart(2, '0');
}

// datetime-local wants "YYYY-MM-DDTHH:MM" in LOCAL time. toISOString() would give
// UTC (off by the time zone), so we build the text from the Date's local getters.
function localInputValue(day, hour) {
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}T${pad(hour)}:00`;
}

// Prefill empty time boxes so trying the prototype is quick: starts at 19:00,
// answers close at 17:00. Already past 17:00? Then tomorrow at the same times.
// Boxes the user already filled are left alone.
function fillDefaultTimes() {
  const day = new Date(now()); // the page's clock, so "Pretend it's later" counts
  if (day.getHours() >= 17) day.setDate(day.getDate() + 1); // setDate rolls over to next month too
  if (!$('starts').value) $('starts').value = localInputValue(day, 19);
  if (!$('closes').value) $('closes').value = localInputValue(day, 17);
}

// The form boxes an error can be about (err.field from logic.js's fieldError).
const FIELD_BOXES = { title: 'title', starts: 'starts', closes: 'closes', threshold: 'threshold' };

function showError(message, field) {
  $('error').textContent = message;
  // Take the "wrong" mark off every box, then put it on the one this error is about.
  for (const id of Object.values(FIELD_BOXES)) {
    $(id).removeAttribute('aria-invalid');
    $(id).removeAttribute('aria-describedby');
  }
  const box = field && $(FIELD_BOXES[field]);
  if (box && !box.closest('[hidden]')) {
    // aria-invalid says "invalid", aria-describedby reads the reason, focus puts you there.
    box.setAttribute('aria-invalid', 'true');
    box.setAttribute('aria-describedby', 'error');
    box.focus();
  }
}

// Says a short sentence to screen readers (the hidden #news line).
function announce(text) {
  $('news').textContent = text;
}

// Runs a change, shows its error if it throws, then saves and redraws.
function act(change) {
  try {
    change();
    showError('');
  } catch (err) {
    showError(err.message, err.field);
  }
  // save() and render() run even after an error: the screen always shows the
  // real state, and a failed change has left the state as it was (the change
  // throws before it assigns anything).
  save();
  render();
  keepFocusVisible();
}

// Many buttons hide themselves once pressed (Post it, I'm in, Cancel plan).
// A hidden button can't keep the keyboard focus: the browser drops it to the
// top of the page. So after each redraw, if the focus is on something hidden,
// move it to the next sensible place: the other answer button, else the
// ticket's title, else the page's title.
function keepFocusVisible() {
  const active = document.activeElement;
  if (!active || !active.closest('[hidden]')) return;
  const choices = [$('yes'), $('no'), $('plan-title'), $('form-title'), $('page-title')];
  const target = choices.find((element) => !element.closest('[hidden]') && (element.tagName === 'BUTTON' || element.textContent));
  if (!target) return;
  if (target.tagName !== 'BUTTON') target.setAttribute('tabindex', '-1');
  target.focus();
}

// Was the create form showing at the last redraw? Starts false so the very
// first render() counts as "the form just appeared".
let createWasShown = false;

function render() {
  $('me').value = state.me;
  $('clock').textContent = formatTime(now()) + (state.offsetMs ? ' (pretend)' : '');

  const isHost = state.me === HOST_ID;
  $('create').hidden = !(state.plan === null && isHost);
  // Fill the default times only when the form APPEARS (first load, Start over,
  // switching to the host), not on every redraw. The once-a-minute redraw
  // below used to refill a half-typed time box: the browser reads a
  // half-entered datetime-local as empty, so your typing got replaced.
  if (!createWasShown && !$('create').hidden) fillDefaultTimes();
  createWasShown = !$('create').hidden;
  $('no-plan').hidden = !(state.plan === null && !isHost);
  $('ticket').hidden = state.plan === null;
  if (state.plan) drawTicket(viewFor(state.plan, state.me, now()));

  $('notified').hidden = state.notified.length === 0;
  $('notified-list').textContent = state.notified.map(nameOf).join(', ');
}

// Everything below reads from `view`, never from state.plan.
function drawTicket(view) {
  // The stamp shows a word, not just a colour. logic.js calls a plan that is
  // still collecting answers 'open'; on the ticket "waiting" says it better.
  // The class keeps logic.js's name so style.css can pick the ink.
  $('stamp').textContent = STAMP_WORDS[view.status] || view.status;
  $('stamp').className = 'stamp ' + view.status;
  // textContent (not innerHTML) so a title like "<b>hi</b>" shows as text, never as code.
  $('plan-title').textContent = view.title;
  $('plan-starts').textContent = formatTime(view.startsAt);
  $('plan-closes').textContent = formatTime(view.closesAt);
  $('count').textContent = `${view.yesCount} of ${view.threshold} in`;
  // Math.min caps the bar at 100%: more yeses than needed must not overflow it.
  $('meter-fill').style.width = Math.min(100, (view.yesCount / view.threshold) * 100) + '%';

  if (view.isHost) $('my-answer').textContent = "You're hosting. You can't see who's in until it's on.";
  else if (view.myAnswer === 'yes') $('my-answer').textContent = "You said you're in.";
  else if (view.myAnswer === 'no') $('my-answer').textContent = 'You said not this time.';
  else $('my-answer').textContent = "You haven't answered.";

  // view.guests only exists when the plan is on AND this person said yes.
  $('guests').hidden = !view.guests;
  $('guest-list').replaceChildren(); // empty the list before refilling it
  for (const id of view.guests || []) {
    const li = document.createElement('li');
    li.textContent = nameOf(id) + (id === view.hostId ? ' (host)' : '');
    $('guest-list').append(li);
  }

  const live = view.status === 'open' || view.status === 'on';
  // canAnswer, not live: a plan can be on after answers closed, and then
  // respond() would only throw "Answers are closed".
  $('yes').hidden = !view.canAnswer || view.isHost || view.myAnswer === 'yes'; // the host is already in
  $('no').hidden = !view.canAnswer || view.isHost || view.myAnswer === 'no'; // the host cancels instead of saying no
  $('cancel').hidden = !live || !view.isHost;
}

// --- Buttons and form ---

// new Option(text, value) makes an <option>. map turns each person into one,
// and "..." spreads the list so append() gets them as separate arguments.
$('me').append(...PEOPLE.map((p) => new Option(p.id === HOST_ID ? `${p.name} (host)` : p.name, p.id)));
$('me').addEventListener('change', () => act(() => { state.me = $('me').value; }));

$('plus-hour').addEventListener('click', () => act(() => { state.offsetMs += HOUR; }));
$('plus-day').addEventListener('click', () => act(() => { state.offsetMs += 24 * HOUR; }));
$('real-time').addEventListener('click', () => act(() => { state.offsetMs = 0; }));

$('create').addEventListener('submit', (event) => {
  event.preventDefault(); // a form normally reloads the page on submit; we don't want that
  act(() => {
    const t = now();
    const plan = createPlan({
      id: 'plan-' + Date.now(),
      hostId: HOST_ID,
      title: $('title').value,
      startsAt: toIso($('starts').value),
      closesAt: toIso($('closes').value),
      threshold: Number($('threshold').value),
    });
    // createPlan can't know what time it is, so the page checks this part.
    if (Date.parse(plan.closesAt) <= Date.parse(t)) throw fieldError('closes', 'Answers have to close later than now.');
    state.plan = plan;
    state.notified = [];
    announce('Posted: ' + plan.title + '.');
  });
});

function answer(choice) {
  act(() => {
    const t = now(); // one moment for both calls, so they agree
    const after = respond(state.plan, state.me, choice, t);
    const pinged = whoToNotify(state.plan, after, t);
    // Keep the last list when nobody new is pinged, so the "Notified" box still
    // shows who got the "it's on" message after later answers.
    if (pinged.length > 0) state.notified = pinged;
    state.plan = after;
    announce(ticketNews(viewFor(after, state.me, t)));
  });
}
$('yes').addEventListener('click', () => answer('yes'));
$('no').addEventListener('click', () => answer('no'));
$('cancel').addEventListener('click', () => act(() => {
  state.plan = cancel(state.plan, state.me, now());
  announce('Plan cancelled.');
}));

// `state` is declared with let (not const) exactly so this line can replace it.
$('start-over').addEventListener('click', () => act(() => {
  state = freshState();
  announce('Started over. No plan yet.');
}));

// The clock moves even when nobody presses anything. Before, the page only
// redrew after a button, so a plan left open on screen past its closing time
// still said "waiting" and showed Yes and No (which then only said "Answers
// are closed"). Redrawing once a minute keeps the clock, the stamp and the
// buttons honest. render() only reads the state, so this changes no data.
setInterval(render, 60 * 1000);

render();
