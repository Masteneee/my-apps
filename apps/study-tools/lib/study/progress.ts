// How far along a course is: the number behind the ring on each course card.
// Pure functions, like sm2.ts: no clock, no storage, easy to test.
//
// A card counts as "acquise" (learned) once you answered it well TWICE in a
// row. In SM-2 that's repetitions >= 2, the point where the next wait jumps
// from 1 day to 6 days: the card has stuck for a while, not just for today.
// One "À revoir" sets repetitions back to 0, so a forgotten card leaves the
// ring again. That's honest: the ring shows what you know now.

import { stateFromReviews } from "./sm2";
import type { Review } from "./types";

export const LEARNED_AFTER = 2; // good answers in a row

export type Progress = {
  learned: number; // answered well LEARNED_AFTER times in a row
  seen: number; // answered at least once (learned ones included)
  total: number; // every card
};

export const NO_PROGRESS: Progress = { learned: 0, seen: 0, total: 0 };

/** One deck's progress, from its card ids and all its reviews. */
export function deckProgress(cardIds: string[], reviews: Review[]): Progress {
  const byCard = new Map<string, Review[]>();
  for (const r of reviews) byCard.set(r.cardId, [...(byCard.get(r.cardId) ?? []), r]);
  let learned = 0;
  let seen = 0;
  for (const id of cardIds) {
    const mine = byCard.get(id) ?? [];
    if (mine.length === 0) continue;
    seen += 1;
    if (stateFromReviews(mine).repetitions >= LEARNED_AFTER) learned += 1;
  }
  return { learned, seen, total: cardIds.length };
}

/** Two decks together (a course = the sum of its decks). */
export function addProgress(a: Progress, b: Progress): Progress {
  return { learned: a.learned + b.learned, seen: a.seen + b.seen, total: a.total + b.total };
}

/** The share of the ring to fill, from 0 to 1. An empty course is 0, never "NaN". */
export function learnedShare(p: Progress): number {
  return p.total === 0 ? 0 : p.learned / p.total;
}

/** The words next to the ring, in French: "12 / 40 acquises". */
export function describeProgress(p: Progress): string {
  if (p.total === 0) return "Aucune carte";
  return `${p.learned} / ${p.total} acquise${p.learned > 1 ? "s" : ""}`;
}
