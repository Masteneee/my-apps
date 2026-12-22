// tests.js: checks the rules in logic.js. Run it with: node tests.js
// Node's built-in "assert" throws an error when something isn't what we expected.
const assert = require('assert');
const logic = require('./logic.js');
const { createPlan, respond, cancel, status, viewFor, whoToNotify } = logic;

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

// Fixed times, so every test sees the same "now".
const BEFORE_CLOSE = '2026-12-12T18:00:00.000Z';
const CLOSES = '2026-12-12T19:00:00.000Z';
const AFTER_CLOSE = '2026-12-12T19:30:00.000Z';
const STARTS = '2026-12-12T20:00:00.000Z';

// A plan that needs 3 yeses, hosted by "host". The host already counts as 1.
function samplePlan(overrides) {
  return createPlan({
    id: 'p1', hostId: 'host', title: 'Bowling tonight',
    startsAt: STARTS, closesAt: CLOSES, threshold: 3, ...overrides,
  });
}

// Every id that appears anywhere in a view, turned into one string to search.
function viewText(view) {
  return JSON.stringify(view);
}

// ---------- createPlan ----------
test('a new plan is open and the host counts as a yes', () => {
  const plan = samplePlan();
  assert.strictEqual(status(plan, BEFORE_CLOSE), 'open');
  assert.deepStrictEqual(plan.answers, { host: 'yes' });
  assert.strictEqual(viewFor(plan, 'host', BEFORE_CLOSE).yesCount, 1);
});

test('the title is trimmed', () => {
  assert.strictEqual(samplePlan({ title: '  Pizza  ' }).title, 'Pizza');
});

test('bad inputs throw a clear error', () => {
  assert.throws(() => samplePlan({ title: '   ' }), /title/);
  assert.throws(() => samplePlan({ id: '' }), /id/);
  assert.throws(() => samplePlan({ hostId: '' }), /host id/);
  assert.throws(() => samplePlan({ threshold: 1 }), /2 to 50/);
  assert.throws(() => samplePlan({ threshold: 51 }), /2 to 50/);
  assert.throws(() => samplePlan({ threshold: 2.5 }), /2 to 50/);
  assert.throws(() => samplePlan({ threshold: '3' }), /2 to 50/);
  assert.throws(() => samplePlan({ startsAt: 'tomorrow' }), /start time/);
  assert.throws(() => samplePlan({ closesAt: 'soon' }), /closing time/);
  assert.throws(() => samplePlan({ closesAt: '2026-12-12T21:00:00.000Z' }), /close before/);
});

test('threshold edges 2 and 50 are allowed, and closing exactly at the start is allowed', () => {
  assert.strictEqual(samplePlan({ threshold: 2 }).threshold, 2);
  assert.strictEqual(samplePlan({ threshold: 50 }).threshold, 50);
  assert.strictEqual(samplePlan({ closesAt: STARTS }).closesAt, STARTS);
});

// ---------- respond and status ----------
test('one below the threshold stays open, reaching it exactly turns it on', () => {
  const two = respond(samplePlan(), 'ana', 'yes', BEFORE_CLOSE);
  assert.strictEqual(status(two, BEFORE_CLOSE), 'open');
  const three = respond(two, 'bob', 'yes', BEFORE_CLOSE);
  assert.strictEqual(status(three, BEFORE_CLOSE), 'on');
  assert.strictEqual(three.onAt, BEFORE_CLOSE);
});

test('a "no" does not count toward the threshold', () => {
  let plan = respond(samplePlan(), 'ana', 'yes', BEFORE_CLOSE);
  plan = respond(plan, 'bob', 'no', BEFORE_CLOSE);
  assert.strictEqual(status(plan, BEFORE_CLOSE), 'open');
});

test('people can change their answer while the plan is open', () => {
  let plan = respond(samplePlan(), 'ana', 'no', BEFORE_CLOSE);
  plan = respond(plan, 'ana', 'yes', BEFORE_CLOSE);
  assert.strictEqual(plan.answers.ana, 'yes');
  plan = respond(plan, 'ana', 'no', BEFORE_CLOSE);
  assert.strictEqual(viewFor(plan, 'ana', BEFORE_CLOSE).yesCount, 1);
});

test('respond never changes the plan it was given', () => {
  const plan = samplePlan();
  const snapshot = JSON.stringify(plan);
  const next = respond(plan, 'ana', 'yes', BEFORE_CLOSE);
  assert.strictEqual(JSON.stringify(plan), snapshot);
  assert.notStrictEqual(next, plan);
  cancel(plan, 'host', BEFORE_CLOSE);
  assert.strictEqual(JSON.stringify(plan), snapshot);
});

test('bad answers and empty ids throw', () => {
  assert.throws(() => respond(samplePlan(), 'ana', 'maybe', BEFORE_CLOSE), /"yes" or "no"/);
  assert.throws(() => respond(samplePlan(), '', 'yes', BEFORE_CLOSE), /person id/);
});

test('the host cannot say no to their own plan', () => {
  assert.throws(() => respond(samplePlan(), 'host', 'no', BEFORE_CLOSE), /Cancel it instead/);
});

test('answering after closesAt throws, answering exactly at closesAt works', () => {
  assert.throws(() => respond(samplePlan(), 'ana', 'yes', AFTER_CLOSE), /closed/);
  assert.strictEqual(respond(samplePlan(), 'ana', 'yes', CLOSES).answers.ana, 'yes');
});

test('an open plan whose closesAt passed is expired', () => {
  assert.strictEqual(status(samplePlan(), CLOSES), 'open');
  assert.strictEqual(status(samplePlan(), AFTER_CLOSE), 'expired');
});

test('once on, a plan stays on after someone drops out and after answers close', () => {
  let plan = respond(samplePlan(), 'ana', 'yes', BEFORE_CLOSE);
  plan = respond(plan, 'bob', 'yes', BEFORE_CLOSE);
  plan = respond(plan, 'bob', 'no', BEFORE_CLOSE);
  assert.strictEqual(status(plan, BEFORE_CLOSE), 'on');
  assert.strictEqual(status(plan, AFTER_CLOSE), 'on');
  assert.deepStrictEqual(viewFor(plan, 'ana', BEFORE_CLOSE).guests, ['host', 'ana']);
});

// ---------- cancel ----------
test('the host can cancel; others cannot; a cancelled plan takes no answers', () => {
  assert.throws(() => cancel(samplePlan(), 'ana', BEFORE_CLOSE), /Only the host/);
  const plan = cancel(samplePlan(), 'host', BEFORE_CLOSE);
  assert.strictEqual(status(plan, BEFORE_CLOSE), 'cancelled');
  assert.throws(() => respond(plan, 'ana', 'yes', BEFORE_CLOSE), /cancelled/);
  assert.throws(() => cancel(plan, 'host', BEFORE_CLOSE), /already cancelled/);
});

test('the host can cancel a plan that is on, but not one that expired', () => {
  let plan = respond(samplePlan({ threshold: 2 }), 'ana', 'yes', BEFORE_CLOSE);
  assert.strictEqual(status(cancel(plan, 'host', BEFORE_CLOSE), BEFORE_CLOSE), 'cancelled');
  assert.throws(() => cancel(samplePlan(), 'host', AFTER_CLOSE), /expired/);
});

// ---------- viewFor (privacy) ----------
test('an open plan shows a count only, never other ids, and hides the host from guests', () => {
  let plan = respond(samplePlan(), 'ana', 'yes', BEFORE_CLOSE);
  plan = respond(plan, 'bob', 'no', BEFORE_CLOSE);
  const anaView = viewFor(plan, 'ana', BEFORE_CLOSE);
  assert.strictEqual(anaView.yesCount, 2);
  assert.strictEqual(anaView.myAnswer, 'yes');
  assert.strictEqual(anaView.isHost, false);
  assert.strictEqual(anaView.guests, undefined);
  assert.ok(!viewText(anaView).includes('host"'), 'the host id leaked');
  assert.ok(!viewText(anaView).includes('bob'), 'another person leaked');
  const strangerView = viewFor(plan, 'zoe', BEFORE_CLOSE);
  assert.strictEqual(strangerView.myAnswer, null);
  assert.ok(!/host"|ana|bob/.test(viewText(strangerView)), 'an id leaked to a stranger');
});

test('the host sees that they are the host, but still no names while open', () => {
  const plan = respond(samplePlan(), 'ana', 'yes', BEFORE_CLOSE);
  const view = viewFor(plan, 'host', BEFORE_CLOSE);
  assert.strictEqual(view.isHost, true);
  assert.strictEqual(view.hostId, 'host');
  assert.ok(!viewText(view).includes('ana'), 'a guest leaked to the host');
});

test('when on, yes people see the full guest list with the host; others do not', () => {
  let plan = respond(samplePlan(), 'bob', 'no', BEFORE_CLOSE);
  plan = respond(plan, 'ana', 'yes', BEFORE_CLOSE);
  plan = respond(plan, 'cy', 'yes', BEFORE_CLOSE);
  const anaView = viewFor(plan, 'ana', BEFORE_CLOSE);
  assert.deepStrictEqual(anaView.guests, ['host', 'ana', 'cy']);
  assert.strictEqual(anaView.hostId, 'host');
  assert.deepStrictEqual(viewFor(plan, 'host', BEFORE_CLOSE).guests, ['host', 'ana', 'cy']);
  const bobView = viewFor(plan, 'bob', BEFORE_CLOSE);
  assert.strictEqual(bobView.status, 'on');
  assert.ok(!/host"|ana|cy/.test(viewText(bobView)), 'a guest leaked to someone who said no');
});

test('an expired or cancelled plan reveals nobody', () => {
  const plan = respond(samplePlan(), 'ana', 'yes', BEFORE_CLOSE);
  const expired = viewFor(plan, 'ana', AFTER_CLOSE);
  assert.strictEqual(expired.status, 'expired');
  assert.ok(!/host"|guests/.test(viewText(expired)), 'expired plan leaked');
  const cancelled = viewFor(cancel(plan, 'host', BEFORE_CLOSE), 'ana', BEFORE_CLOSE);
  assert.strictEqual(cancelled.status, 'cancelled');
  assert.ok(!/host"|guests/.test(viewText(cancelled)), 'cancelled plan leaked');
});

// ---------- whoToNotify ----------
test('everyone who said yes is notified when the plan flips to on', () => {
  let before = respond(samplePlan(), 'ana', 'yes', BEFORE_CLOSE);
  before = respond(before, 'bob', 'no', BEFORE_CLOSE);
  const after = respond(before, 'cy', 'yes', BEFORE_CLOSE);
  assert.deepStrictEqual(whoToNotify(before, after, BEFORE_CLOSE), ['host', 'ana', 'cy']);
});

test('no notifications when the plan stays open or was already on', () => {
  const plan = samplePlan();
  const two = respond(plan, 'ana', 'yes', BEFORE_CLOSE);
  assert.deepStrictEqual(whoToNotify(plan, two, BEFORE_CLOSE), []);
  const on = respond(two, 'cy', 'yes', BEFORE_CLOSE);
  const four = respond(on, 'dee', 'yes', BEFORE_CLOSE);
  assert.deepStrictEqual(whoToNotify(on, four, BEFORE_CLOSE), []);
});

test('a person id like "constructor" is just an id, not a built-in', () => {
  // Every plain object has hidden built-in names such as "constructor".
  // Someone who never answered must still get null, not a built-in function.
  const plan = samplePlan();
  assert.strictEqual(viewFor(plan, 'constructor', BEFORE_CLOSE).myAnswer, null);
});


// ---------- Bug hunt (Dec 2026) ----------

test('a plan that is on but whose answers closed shows no answer buttons (canAnswer is false)', () => {
  // respond() refuses answers after closesAt, even for a plan that is on,
  // so the view must say so; otherwise the page shows Yes/No buttons that
  // can only ever show the error "Answers are closed for this plan."
  let plan = samplePlan({ threshold: 2 });
  plan = respond(plan, 'ana', 'yes', BEFORE_CLOSE);
  assert.strictEqual(status(plan, AFTER_CLOSE), 'on');
  assert.throws(() => respond(plan, 'ben', 'yes', AFTER_CLOSE), /closed/);
  assert.strictEqual(viewFor(plan, 'ben', AFTER_CLOSE).canAnswer, false);
  assert.strictEqual(viewFor(plan, 'ben', BEFORE_CLOSE).canAnswer, true);
  assert.strictEqual(viewFor(plan, 'ben', CLOSES).canAnswer, true); // exactly at closesAt still works
});

test('canAnswer is false for a cancelled or expired plan, true for an open one', () => {
  const plan = samplePlan();
  assert.strictEqual(viewFor(plan, 'ana', BEFORE_CLOSE).canAnswer, true);
  assert.strictEqual(viewFor(plan, 'ana', AFTER_CLOSE).canAnswer, false);
  const cancelled = cancel(plan, 'host', BEFORE_CLOSE);
  assert.strictEqual(viewFor(cancelled, 'ana', BEFORE_CLOSE).canAnswer, false);
});

test('times written in different time zones are compared as real moments', () => {
  // 14:00 in Montreal in December (UTC-5) is 19:00 UTC: exactly CLOSES.
  const montreal = '2026-12-12T14:00:00-05:00';
  const plan = samplePlan({ closesAt: montreal });
  assert.strictEqual(status(plan, '2026-12-12T18:59:59.000Z'), 'open');
  assert.strictEqual(status(plan, CLOSES), 'open');
  assert.strictEqual(status(plan, '2026-12-12T19:00:00.001Z'), 'expired');
  // Starting at 15:00 Montreal time (20:00 UTC) is after closing at 19:00 UTC,
  // even though "15" < "19" if you compared the text.
  assert.doesNotThrow(() => samplePlan({ startsAt: '2026-12-12T15:00:00-05:00' }));
  assert.throws(() => samplePlan({ startsAt: '2026-12-12T13:00:00-05:00' }), /close before/);
});

test('the spring time change: 01:50 EST is only 20 minutes before 03:10 EDT', () => {
  // On March 14, 2027 Montreal clocks jump from 02:00 to 03:00, so the
  // clock-face gap (1 h 20) is not the real gap (20 minutes).
  const plan = samplePlan({ closesAt: '2027-03-14T03:10:00-04:00', startsAt: '2027-03-14T04:00:00-04:00' });
  assert.strictEqual(status(plan, '2027-03-14T01:50:00-05:00'), 'open');
  assert.strictEqual(status(plan, '2027-03-14T03:30:00-04:00'), 'expired');
});

test('createPlan refuses a missing time, and threshold 1, 51 or 2.5', () => {
  assert.throws(() => samplePlan({ startsAt: '' }), /start time/);
  assert.throws(() => samplePlan({ closesAt: undefined }), /closing time/);
  for (const threshold of [1, 51, 2.5, NaN, '3']) {
    assert.throws(() => samplePlan({ threshold }), /whole number/);
  }
});

test('whoToNotify: someone saying yes after closesAt changes nothing (it throws first)', () => {
  const plan = samplePlan({ threshold: 2 });
  assert.throws(() => respond(plan, 'ana', 'yes', AFTER_CLOSE), /closed/);
  assert.deepStrictEqual(whoToNotify(plan, plan, AFTER_CLOSE), []);
});

// ---------- Bug hunt 2: the screens ----------
// The page saves the whole prototype in localStorage and reads it back on the
// next visit. Saved text can be old (an earlier version of the page) or edited
// by hand. These checks decide whether a saved plan can be drawn at all.

test('the evidence: a saved plan with no answers makes viewFor throw (the page went blank)', () => {
  const broken = { ...samplePlan() };
  delete broken.answers;
  assert.throws(() => viewFor(broken, 'host', BEFORE_CLOSE));
});

test('isUsablePlan: every plan the rules make is usable, whatever happened to it', () => {
  const plan = samplePlan({ threshold: 2 });
  const on = respond(plan, 'ana', 'yes', BEFORE_CLOSE);
  const cancelled = cancel(plan, 'host', BEFORE_CLOSE);
  for (const p of [plan, on, cancelled, respond(plan, 'ana', 'no', BEFORE_CLOSE)]) {
    assert.strictEqual(logic.isUsablePlan(p), true);
  }
  // It survives the trip through localStorage (text and back).
  assert.strictEqual(logic.isUsablePlan(JSON.parse(JSON.stringify(on))), true);
});

test('isUsablePlan: missing, wrong or broken parts make it unusable', () => {
  const plan = samplePlan();
  const without = (name) => { const copy = { ...plan }; delete copy[name]; return copy; };
  assert.strictEqual(logic.isUsablePlan(null), false);
  assert.strictEqual(logic.isUsablePlan('plan'), false);
  assert.strictEqual(logic.isUsablePlan([]), false);
  for (const name of ['id', 'hostId', 'title', 'startsAt', 'closesAt', 'threshold', 'answers', 'onAt', 'cancelledAt']) {
    assert.strictEqual(logic.isUsablePlan(without(name)), false, 'without ' + name);
  }
  assert.strictEqual(logic.isUsablePlan({ ...plan, answers: null }), false);
  assert.strictEqual(logic.isUsablePlan({ ...plan, answers: ['yes'] }), false);
  assert.strictEqual(logic.isUsablePlan({ ...plan, answers: { host: 'maybe' } }), false);
  assert.strictEqual(logic.isUsablePlan({ ...plan, threshold: '3' }), false);
  assert.strictEqual(logic.isUsablePlan({ ...plan, threshold: 99 }), false);
  assert.strictEqual(logic.isUsablePlan({ ...plan, closesAt: 'soon' }), false);
  // A number is not a time here, even though Date.parse(2026) would accept it.
  assert.strictEqual(logic.isUsablePlan({ ...plan, startsAt: 2026 }), false);
  assert.strictEqual(logic.isUsablePlan({ ...plan, onAt: 'yesterday' }), false);
  assert.strictEqual(logic.isUsablePlan({ ...plan, cancelledAt: true }), false);
});

// ---------- Bug hunt 3: data and time ----------
test('bug hunt 3: a plan saved as text and read back is the same plan, at every stage', () => {
  // The page saves with JSON.stringify and reads with JSON.parse: nothing may change on the way.
  const open = samplePlan();
  const on = respond(respond(open, 'lina', 'yes', BEFORE_CLOSE), 'omar', 'yes', BEFORE_CLOSE);
  const cancelled = cancel(samplePlan(), 'host', BEFORE_CLOSE);
  for (const plan of [open, on, cancelled]) {
    const back = JSON.parse(JSON.stringify(plan));
    assert.deepStrictEqual(back, plan);
    assert.strictEqual(logic.isUsablePlan(back), true);
    assert.deepStrictEqual(viewFor(back, 'lina', AFTER_CLOSE), viewFor(plan, 'lina', AFTER_CLOSE));
  }
});

test('bug hunt 3: the same plan, asked again later, flips from open to expired (why the page redraws)', () => {
  // Nothing about the plan changes, only the clock: the page has to ask again
  // to see it. Before, a page left open kept showing Yes and No after closing.
  const plan = samplePlan();
  assert.strictEqual(viewFor(plan, 'lina', CLOSES).canAnswer, true); // exactly at closing: still open
  const oneMsLater = new Date(Date.parse(CLOSES) + 1).toISOString();
  assert.strictEqual(viewFor(plan, 'lina', oneMsLater).status, 'expired');
  assert.strictEqual(viewFor(plan, 'lina', oneMsLater).canAnswer, false);
});

test('bug hunt 3: a plan closing just after midnight on New Year expires on the right side of it', () => {
  const plan = samplePlan({ closesAt: '2027-01-01T00:05:00.000Z', startsAt: '2027-01-01T02:00:00.000Z' });
  assert.strictEqual(status(plan, '2026-12-31T23:59:00.000Z'), 'open');
  assert.strictEqual(status(plan, '2027-01-01T00:06:00.000Z'), 'expired');
});

// ---------- Bug hunt 4: fuzzing (Dec 2026) ----------
// "Fuzzing" = throwing thousands of random or broken inputs at a function to
// see if it crashes. mulberry32 is a tiny "seeded" random generator: the same
// seed always gives the same numbers, so a failure can be repeated exactly.
// No bug was found here; these tests keep it that way.
function mulberry32(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('bug hunt 4 (fuzz): isUsablePlan never crashes, and a usable plan never makes the rules crash', () => {
  const random = mulberry32(2026);
  const pick = (list) => list[Math.floor(random() * list.length)];
  // Odd values a hand-edited save could hold, next to good ones.
  const odd = [null, undefined, 0, -1, 2.5, NaN, '', ' ', 'x', '2026', [], {}, true, 'yes', 'no'];
  const people = ['host', 'ana', 'constructor', '__proto__', 'toString'];
  const times = [STARTS, CLOSES, BEFORE_CLOSE, '2026-12-12T20:00:00+05:00', 'not a date'];
  for (let i = 0; i < 3000; i += 1) {
    const maybe = (good) => (random() < 0.15 ? pick(odd) : good);
    const answers = {};
    for (let k = 0; k < 3; k += 1) answers[pick(people)] = maybe(pick(['yes', 'no']));
    // JSON.parse(JSON.stringify(...)) = what localStorage gives back. It also
    // makes "__proto__" a normal key, like a real saved file would.
    const plan = JSON.parse(JSON.stringify({
      id: maybe('p1'), hostId: maybe('host'), title: maybe('Bowling'), startsAt: maybe(pick(times)),
      closesAt: maybe(pick(times)), threshold: maybe(2 + Math.floor(random() * 49)), answers: maybe(answers),
      onAt: maybe(pick([null, BEFORE_CLOSE])), cancelledAt: maybe(pick([null, null, BEFORE_CLOSE])),
    }));
    const usable = logic.isUsablePlan(plan);
    assert.strictEqual(typeof usable, 'boolean');
    if (!usable) continue;
    for (const person of people) {
      const view = viewFor(plan, person, pick(times.slice(0, 4)));
      assert.ok(Number.isInteger(view.yesCount) && typeof view.canAnswer === 'boolean');
      // respond may refuse with a clear Error; when it accepts, the result is still usable.
      try {
        const after = respond(plan, person, pick(['yes', 'no']), BEFORE_CLOSE);
        assert.ok(logic.isUsablePlan(JSON.parse(JSON.stringify(after))));
      } catch (error) {
        assert.ok(error instanceof Error && error.message !== '');
      }
    }
  }
});

test('bug hunt 4: an answer from someone called "__proto__" is a normal answer', () => {
  // In a plain object, "__proto__" is special: setting it can change the object
  // itself instead of adding a key. The spread with [personId] adds a real key.
  const after = respond(samplePlan(), '__proto__', 'yes', BEFORE_CLOSE);
  assert.strictEqual(viewFor(after, '__proto__', BEFORE_CLOSE).myAnswer, 'yes');
  assert.strictEqual(viewFor(after, 'host', BEFORE_CLOSE).yesCount, 2);
  assert.ok(logic.isUsablePlan(JSON.parse(JSON.stringify(after))));
});

// ---------- accessibility pass 2 ----------

test('createPlan errors say which box is wrong', () => {
  const base = { id: 'p', hostId: 'h', title: 'Pho', startsAt: '2026-12-20T19:00:00.000Z', closesAt: '2026-12-20T17:00:00.000Z', threshold: 3 };
  const fieldOf = (changes) => {
    try { createPlan({ ...base, ...changes }); } catch (error) { return error.field; }
    return 'no error';
  };
  assert.strictEqual(fieldOf({}), 'no error');
  assert.strictEqual(fieldOf({ title: '  ' }), 'title');
  assert.strictEqual(fieldOf({ threshold: 1 }), 'threshold');
  assert.strictEqual(fieldOf({ startsAt: '' }), 'starts');
  assert.strictEqual(fieldOf({ closesAt: 'nope' }), 'closes');
  assert.strictEqual(fieldOf({ closesAt: '2026-12-20T20:00:00.000Z' }), 'closes');
  assert.ok(logic.fieldError('title', 'x') instanceof Error);
});

test('ticketNews says the state and the count in words', () => {
  assert.strictEqual(logic.ticketNews({ status: 'on', yesCount: 3, threshold: 3 }), "It's on: 3 of 3 in.");
  assert.strictEqual(logic.ticketNews({ status: 'open', yesCount: 1, threshold: 4 }), 'Waiting: 1 of 4 in.');
});

test('design pass 3: ticketNote says where you stand, and a plan that is over says so', () => {
  const base = { status: 'open', isHost: false, myAnswer: null, canAnswer: true };
  assert.strictEqual(logic.ticketNote(base), "You haven't answered.");
  // On, but answers closed (no buttons left): don't sound like they still can.
  assert.strictEqual(logic.ticketNote({ ...base, status: 'on', canAnswer: false }), "Answers are closed. You didn't answer.");
  assert.strictEqual(logic.ticketNote({ ...base, status: 'on', canAnswer: true }), "You haven't answered.");
  // Someone who did answer keeps their own sentence after closing time.
  assert.strictEqual(logic.ticketNote({ ...base, status: 'on', canAnswer: false, myAnswer: 'no' }), 'You said not this time.');
  // The same through viewFor, with a real plan: on at 11:00, closed at 18:00, read at 19:00.
  const plan = logic.respond(logic.respond(logic.createPlan({
    id: 'p', hostId: 'sam', title: 'Pho', threshold: 3,
    startsAt: '2026-12-12T20:00:00.000Z', closesAt: '2026-12-12T18:00:00.000Z',
  }), 'lina', 'yes', '2026-12-12T10:00:00.000Z'), 'omar', 'yes', '2026-12-12T11:00:00.000Z');
  assert.strictEqual(logic.ticketNote(logic.viewFor(plan, 'jade', '2026-12-12T19:00:00.000Z')), "Answers are closed. You didn't answer.");
  assert.strictEqual(logic.ticketNote({ ...base, myAnswer: 'yes' }), "You said you're in.");
  assert.strictEqual(logic.ticketNote({ ...base, myAnswer: 'no' }), 'You said not this time.');
  assert.strictEqual(logic.ticketNote({ ...base, isHost: true, myAnswer: 'yes' }), "You're hosting. You can't see who's in until it's on.");
  // On: the host sees the list now, so the "can't see" sentence would be false.
  assert.strictEqual(logic.ticketNote({ ...base, status: 'on', isHost: true, myAnswer: 'yes' }), "You're hosting, and it's on.");
  // Over: the same sentence whatever you answered, and the host reads "You".
  for (const myAnswer of [null, 'yes', 'no']) {
    assert.strictEqual(logic.ticketNote({ ...base, status: 'cancelled', myAnswer }), 'This plan was cancelled.');
    assert.strictEqual(logic.ticketNote({ ...base, status: 'expired', myAnswer }), "Answers closed before enough people were in, so it's off.");
  }
  assert.strictEqual(logic.ticketNote({ ...base, status: 'cancelled', isHost: true, myAnswer: 'yes' }), 'You cancelled this plan.');
});

test('design pass 3: ticketNote never names anyone, in any state, for any viewer', () => {
  const open = logic.respond(logic.createPlan({
    id: 'p', hostId: 'sam', title: 'Pho', threshold: 3,
    startsAt: '2026-12-12T20:00:00.000Z', closesAt: '2026-12-12T18:00:00.000Z',
  }), 'lina', 'yes', '2026-12-12T10:00:00.000Z');
  const on = logic.respond(open, 'omar', 'yes', '2026-12-12T11:00:00.000Z');
  const cancelled = logic.cancel(open, 'sam', '2026-12-12T11:00:00.000Z');
  const people = ['sam', 'lina', 'omar', 'jade'];
  // Three plans and two moments: open, on, cancelled, and (the next day) expired.
  for (const plan of [open, on, cancelled]) {
    for (const now of ['2026-12-12T12:00:00.000Z', '2026-12-13T12:00:00.000Z']) {
      for (const viewer of people) {
        const note = logic.ticketNote(logic.viewFor(plan, viewer, now)).toLowerCase();
        for (const name of people) assert.ok(!note.includes(name), viewer + ' reads: ' + note);
        // A guest is not told who posted it, so no "the host did this" either.
        if (viewer !== 'sam') assert.ok(!note.includes('host'), viewer + ' reads: ' + note);
      }
    }
  }
});

console.log(passed + ' passed, ' + failed + ' failed');
if (failed > 0) process.exit(1); // a non-zero exit code tells other tools the tests failed
