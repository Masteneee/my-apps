// Spaced repetition with SM-2. Pure functions only: no dates from
// the clock, no storage. Everything takes "today" as a "YYYY-MM-DD" string,
// so the tests can travel in time. LEARNING.md walks through it step by step.
//
// The idea: each time you answer a card well, wait longer before showing it
// again (1 day, 6 days, then about 2.5x longer each time). Answer badly and
// it starts over at 1 day. Each card also has an "ease" (how easy it is for
// YOU): easy cards grow their waits faster, hard ones slower.

import type { Grade, Review } from "./types";

export type CardState = {
  repetitions: number; // good answers in a row
  intervalDays: number; // the wait after the last answer
  ease: number; // 1.3 (hard) to about 2.5+ (easy); starts at 2.5
  lastReviewed: string | null; // "YYYY-MM-DD", null = never seen (a new card)
};

export const NEW_CARD: CardState = { repetitions: 0, intervalDays: 0, ease: 2.5, lastReviewed: null };
export const MIN_EASE = 1.3;
// Not in the original SM-2: limits so nothing grows forever (and the
// database's check on ease, 1.3 to 5, always holds).
export const MAX_EASE = 5;
export const MAX_INTERVAL_DAYS = 3650;

/**
 * Do two good answers on the SAME day count as two? No: getting a card right
 * again ten minutes later doesn't show it will still be there tomorrow. So it
 * neither makes the card "acquise" (mastery.ts) nor makes the next wait longer.
 * Set this to true to go back to the old rule (every good answer counts).
 */
export const SAME_DAY_COUNTS: boolean = false;

// SM-2 grades answers from 0 to 5; our 4 buttons map onto it.
// "À revoir" is a fail (below 3); the three others are passes.
export const QUALITY: Record<Grade, number> = { 1: 1, 2: 3, 3: 4, 4: 5 };

/** "2026-12-04" + 6 -> "2026-12-10". Works in UTC so time zones can't shift the day. */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Whole days from a to b ("2026-12-04" to "2026-12-10" = 6). */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

/** The date in the person's own time zone (a review at 11 PM in Québec is still "today"). */
export function localDate(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** One answer: the SM-2 steps. Returns a NEW state. */
export function nextState(state: CardState, grade: Grade, today: string): CardState {
  const q = QUALITY[grade];
  // Already passed today, and passed again: nothing new. Without this, going
  // through a deck four times in one evening sent its cards 38 days away.
  if (!SAME_DAY_COUNTS && q >= 3 && state.repetitions > 0 && state.lastReviewed === today) return state;
  // Step 1: the ease changes after every answer (the SM-2 formula).
  // q = 5 adds 0.1, q = 4 keeps it, q = 3 removes 0.14, q = 1 removes 0.54.
  const ease = Math.min(MAX_EASE, Math.max(MIN_EASE, round2(state.ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)))));
  // Step 2: a fail starts the card over: see it again tomorrow.
  if (q < 3) return { repetitions: 0, intervalDays: 1, ease, lastReviewed: today };
  // Step 3: a pass. 1st good answer: 1 day, 2nd: 6 days, then the last wait x ease.
  const repetitions = state.repetitions + 1;
  const intervalDays = Math.min(MAX_INTERVAL_DAYS, repetitions === 1 ? 1 : repetitions === 2 ? 6 : Math.round(state.intervalDays * ease));
  return { repetitions, intervalDays, ease, lastReviewed: today };
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** A card's state today = all its answers replayed in order. */
export function stateFromReviews(reviews: Review[]): CardState {
  // slice() makes a copy first: sort() changes the array it is called on, and
  // the caller's list of reviews must stay as it was.
  return reviews
    .slice()
    .sort((a, b) => a.reviewedAt.localeCompare(b.reviewedAt))
    .reduce((state, r) => nextState(state, r.grade, localDate(r.reviewedAt)), NEW_CARD);
}

// ---------- Exam mode ----------

/** The next exam on or after today, or null. */
export function nextExam(examDates: string[], today: string): string | null {
  return examDates.filter((d) => d >= today).sort()[0] ?? null;
}

/**
 * When the card should come back. Normally last review + wait.
 * With an exam coming (exam-aware spacing): never wait more than
 * HALF the days left before the eve of the exam. So the gaps shrink as the
 * exam gets close (for example 5, 2, 1, 1 days) and every card is seen a few
 * times in the last days, not only once. Never the same day you just
 * reviewed it. SM-2's own wait is not changed: after the exam, the normal
 * schedule comes back.
 */
export function dueDate(state: CardState, exam: string | null): string | null {
  if (state.lastReviewed === null) return null; // new card
  const normal = addDays(state.lastReviewed, state.intervalDays);
  if (!exam || exam <= state.lastReviewed) return normal;
  // Example: reviewed Dec 1, exam Dec 12: eve is Dec 11, 10 days away, so wait
  // at most 5 days. Math.max(1, ...) keeps it from ever being "today again".
  const daysToEve = daysBetween(state.lastReviewed, addDays(exam, -1));
  const maxWait = Math.max(1, Math.ceil(daysToEve / 2));
  const capped = addDays(state.lastReviewed, maxWait);
  return normal < capped ? normal : capped;
}

// ---------- What to review today ----------

export const NEW_PER_DAY = 20; // new cards a day, so a 300-card import doesn't land all at once

/**
 * How many new cards a deck may start today. Usually NEW_PER_DAY, but with an
 * exam coming it can be more: enough that every card has been seen before the
 * exam. `unseen` = cards never answered, counting the ones you started today
 * (so the limit doesn't shrink while you review).
 * Example: 100 new cards, exam in 3 days: 100 / 3 rounded up = 34 a day, not 20.
 */
export function newLimit(unseen: number, today: string, exam: string | null): number {
  if (!exam || exam <= today) return NEW_PER_DAY; // no exam, or it's today: nothing left to spread
  // Today counts as a day to study, the exam day doesn't (same count as readiness.ts).
  return Math.max(NEW_PER_DAY, Math.ceil(unseen / daysBetween(today, exam)));
}

export type DeckPlan = {
  dueIds: string[]; // seen before and due today (most overdue first)
  newIds: string[]; // never seen, up to the daily limit (newLimit)
  newLeft: number; // new cards waiting for later days
  learned: number; // seen and not due yet
  nextDue: string | null; // when the next card comes back (if nothing is due now)
};

export function planDeck(
  cardIds: string[],
  reviews: Review[],
  today: string,
  exam: string | null,
  newAlreadyToday = 0,
): DeckPlan {
  // Group the reviews by card: cardId -> that card's reviews. "?? []" gives an
  // empty list the first time a card shows up.
  const byCard = new Map<string, Review[]>();
  for (const r of reviews) byCard.set(r.cardId, [...(byCard.get(r.cardId) ?? []), r]);
  const due: { id: string; date: string }[] = [];
  const fresh: string[] = [];
  let learned = 0;
  let nextDue: string | null = null;
  for (const id of cardIds) {
    const date = dueDate(stateFromReviews(byCard.get(id) ?? []), exam);
    if (date === null) fresh.push(id);
    else if (date <= today) due.push({ id, date });
    else {
      learned += 1;
      if (nextDue === null || date < nextDue) nextDue = date;
    }
  }
  due.sort((a, b) => a.date.localeCompare(b.date));
  const limit = newLimit(fresh.length + newAlreadyToday, today, exam);
  const allowed = Math.max(0, limit - newAlreadyToday);
  return {
    dueIds: due.map((d) => d.id),
    newIds: fresh.slice(0, allowed),
    newLeft: Math.max(0, fresh.length - allowed),
    learned,
    nextDue,
  };
}

/** How many cards had their FIRST answer today (counts toward the daily new limit). */
export function newStartedToday(reviews: Review[], today: string): number {
  const first = new Map<string, string>();
  for (const r of reviews) {
    const old = first.get(r.cardId);
    if (!old || r.reviewedAt < old) first.set(r.cardId, r.reviewedAt);
  }
  return [...first.values()].filter((iso) => localDate(iso) === today).length;
}
