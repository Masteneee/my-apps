// logic.js: the rules of Threshold plans, as pure functions.
// "Pure" means a function only looks at what you give it and returns a result:
// no page, no storage, no network, no clock. That's why the same file will work
// with whatever server we pick later, and why the tests can be exact.
//
// A plan is a plain object:
// { id, hostId, title, startsAt, threshold, closesAt,
//   answers: { personId: 'yes' or 'no' },   // the host starts as 'yes'
//   onAt: null or the time the threshold was reached,
//   cancelledAt: null or the time the host cancelled }
// Times are ISO strings like '2026-12-12T20:00:00.000Z'. Functions that care
// about the time take `now` as an argument instead of reading the clock, so a
// test can say "pretend it's 9pm" and always get the same answer.

const MIN_THRESHOLD = 2; // a plan for 1 person is just a plan, no need to ask
const MAX_THRESHOLD = 50;

// Turns an ISO string into milliseconds, so we compare real moments in time
// (two strings with different time zones could sort wrongly as text).
function toTime(iso) {
  return Date.parse(iso);
}

function isFilledString(value) {
  return typeof value === 'string' && value.trim() !== '';
}

// The ids of everyone whose answer is 'yes'. Object.keys gives the ids in the
// order they first answered, so the host comes first.
function yesIds(plan) {
  return Object.keys(plan.answers).filter((id) => plan.answers[id] === 'yes');
}

// An Error that also says which form box it's about ('title', 'starts',
// 'closes', 'threshold'), so the page can mark that box and put the cursor in
// it (accessibility pass 2). It's still a normal Error with a message.
function fieldError(field, message) {
  const error = new Error(message);
  error.field = field;
  return error;
}

function createPlan({ id, hostId, title, startsAt, threshold, closesAt }) {
  // We check everything here because this data comes from a person typing.
  // "throw" stops the function and hands the error to whoever called it.
  if (!isFilledString(id)) throw new Error('The plan needs an id.');
  if (!isFilledString(hostId)) throw new Error('The plan needs a host id.');
  if (!isFilledString(title)) throw fieldError('title', 'Give the plan a title.');
  if (!Number.isInteger(threshold) || threshold < MIN_THRESHOLD || threshold > MAX_THRESHOLD) {
    throw fieldError('threshold', 'The number of people needed must be a whole number from 2 to 50.');
  }
  if (Number.isNaN(toTime(startsAt))) throw fieldError('starts', 'The start time is not a valid date.');
  if (Number.isNaN(toTime(closesAt))) throw fieldError('closes', 'The closing time is not a valid date.');
  if (toTime(closesAt) > toTime(startsAt)) {
    throw fieldError('closes', 'Answers must close before (or when) the plan starts.');
  }
  return {
    id,
    hostId,
    title: title.trim(),
    startsAt,
    threshold,
    closesAt,
    answers: { [hostId]: 'yes' }, // [hostId] means "use the value of hostId as the key"
    onAt: null,
    cancelledAt: null,
  };
}

// The order of the checks matters: cancelled beats everything, and once a plan
// is on it stays on, even after answers close or someone drops out.
function status(plan, now) {
  if (plan.cancelledAt) return 'cancelled';
  if (plan.onAt) return 'on';
  if (toTime(now) > toTime(plan.closesAt)) return 'expired';
  return 'open';
}

function respond(plan, personId, answer, now) {
  if (!isFilledString(personId)) throw new Error('Who is answering? The person id is empty.');
  if (answer !== 'yes' && answer !== 'no') throw new Error('The answer must be "yes" or "no".');
  if (plan.cancelledAt) throw new Error('This plan was cancelled.');
  if (toTime(now) > toTime(plan.closesAt)) throw new Error('Answers are closed for this plan.');
  if (personId === plan.hostId && answer === 'no') {
    throw new Error('The host cannot say no to their own plan. Cancel it instead.');
  }

  // "..." (spread) copies every property into a NEW object, then we overwrite
  // one. The old plan is left untouched, so nothing else holding it gets surprised.
  const answers = { ...plan.answers, [personId]: answer };
  let onAt = plan.onAt;
  // yesIds only reads .answers, so we hand it a tiny object { answers } with
  // the NEW answers instead of building the whole new plan first.
  if (!onAt && yesIds({ answers }).length >= plan.threshold) {
    onAt = now; // remember the moment it happened, so "on" can never be undone
  }
  return { ...plan, answers, onAt };
}

function cancel(plan, hostId, now) {
  if (hostId !== plan.hostId) throw new Error('Only the host can cancel this plan.');
  const current = status(plan, now);
  if (current === 'cancelled') throw new Error('This plan is already cancelled.');
  if (current === 'expired') throw new Error('This plan already expired.');
  return { ...plan, cancelledAt: now };
}

// What ONE person is allowed to see. The secret rules live here, not in the
// page: the server will send each phone only this object, so names that are
// not in it can't leak, even if someone pokes around in their browser.
function viewFor(plan, viewerId, now) {
  const current = status(plan, now);
  const view = {
    status: current,
    title: plan.title,
    startsAt: plan.startsAt,
    closesAt: plan.closesAt,
    threshold: plan.threshold,
    yesCount: yesIds(plan).length, // a number only, never names
    // null means "hasn't answered". Object.hasOwn skips built-in names like
    // "constructor" that every object has, so only real answers count.
    myAnswer: Object.hasOwn(plan.answers, viewerId) ? plan.answers[viewerId] : null,
    isHost: viewerId === plan.hostId,
    // Would respond() take an answer right now? The same two checks it makes:
    // not cancelled, and not past closesAt. A plan can be "on" with answers
    // closed, so the status alone can't tell the page whether to show Yes/No.
    canAnswer: !plan.cancelledAt && toTime(now) <= toTime(plan.closesAt),
  };
  if (view.isHost) view.hostId = plan.hostId;
  // The guest list (host included) only appears once the plan is on, and only
  // for people who said yes: you see who's going by being one of them.
  if (current === 'on' && view.myAnswer === 'yes') {
    view.hostId = plan.hostId;
    view.guests = yesIds(plan);
  }
  return view;
}

// Compares the plan before and after a respond() call. Only the moment it
// flips from open to on sends notifications, so nobody gets pinged twice.
function whoToNotify(before, after, now) {
  // Same `now` for both: otherwise "before" could look expired and "after" not.
  if (status(before, now) === 'open' && status(after, now) === 'on') return yesIds(after);
  return [];
}

// True if a plan has every part the functions above read, with the right
// types. The page uses it on what it saved in localStorage last time: saved
// text can come from an older version of the page or be edited by hand, and a
// plan without "answers" made viewFor throw, which left the page blank.
// (Later, the server can use the same check on what it stores.)
function isUsablePlan(plan) {
  if (typeof plan !== 'object' || plan === null || Array.isArray(plan)) return false;
  // Only real text counts as a time: Date.parse(2026) would accept a number.
  const isTime = (value) => typeof value === 'string' && !Number.isNaN(toTime(value));
  const isTimeOrNull = (value) => value === null || isTime(value);
  const answers = plan.answers;
  const answersOk = typeof answers === 'object' && answers !== null && !Array.isArray(answers) &&
    Object.values(answers).every((answer) => answer === 'yes' || answer === 'no');
  // One long "and" chain: the first false part stops it and the plan is
  // rejected. Each line below checks one field that the functions above read.
  return isFilledString(plan.id) && isFilledString(plan.hostId) && isFilledString(plan.title) &&
    Number.isInteger(plan.threshold) && plan.threshold >= MIN_THRESHOLD && plan.threshold <= MAX_THRESHOLD &&
    isTime(plan.startsAt) && isTime(plan.closesAt) &&
    answersOk && isTimeOrNull(plan.onAt) && isTimeOrNull(plan.cancelledAt);
}

// In Node (the tests), "module" exists and we export the functions.
// In the browser it doesn't, and the functions are simply global.
// One short sentence a screen reader says after an answer or a cancel
// (accessibility pass 2): the state of the plan in words, then the count.
const NEWS_WORDS = { open: 'Waiting', on: "It's on", cancelled: 'Cancelled', expired: 'Expired' };
function ticketNews(view) {
  return (NEWS_WORDS[view.status] || view.status) + ': ' + view.yesCount + ' of ' + view.threshold + ' in.';
}

// The sentence under the count on the ticket: where YOU stand with this plan.
// It only reads the view (what viewFor lets this person see), so it can't
// give away a name: a guest's view doesn't even say who the host is.
// A plan that's over (cancelled or expired) says so first. Before, a cancelled
// ticket still told a guest "You haven't answered", as if they still could.
function ticketNote(view) {
  if (view.status === 'cancelled') return view.isHost ? 'You cancelled this plan.' : 'This plan was cancelled.';
  // The count is printed just above for everyone, so this tells nothing new.
  if (view.status === 'expired') return "Answers closed before enough people were in, so it's off.";
  if (view.isHost) {
    // Once it's on, the host sees the list like everyone who's in.
    return view.status === 'on' ? "You're hosting, and it's on." : "You're hosting. You can't see who's in until it's on.";
  }
  if (view.myAnswer === 'yes') return "You said you're in.";
  if (view.myAnswer === 'no') return 'You said not this time.';
  // A plan can be on with answers closed: "haven't answered" would sound like
  // you still can, and there are no buttons left to do it with.
  return view.canAnswer ? "You haven't answered." : "Answers are closed. You didn't answer.";
}

if (typeof module !== 'undefined') {
  module.exports = { fieldError, ticketNews, ticketNote, createPlan, respond, cancel, status, viewFor, whoToNotify, isUsablePlan };
}
