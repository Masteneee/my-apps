// The mastery map and the mistake notebook ("carnet d'erreurs").
// Pure functions, like progress.ts: give them cards and reviews, get answers.
//
// Each card gets one of four states, the colours of the map:
// - "nouvelle": never answered.
// - "fragile": your LAST answer was "À revoir" or "Difficile". It's shaky right now.
// - "en-cours": your last answer was good, but not on two different days yet.
// - "acquise": answered well twice in a row, on two different days
//   (same rule as the progress ring).

import { localDate } from "./sm2";
import type { Card, Review } from "./types";

export const LEARNED_AFTER = 2; // good answers in a row

/**
 * Do two good answers on the SAME day count as two? No: getting a card right
 * again ten minutes later doesn't show it will still be there tomorrow.
 * Set this to true to go back to the old rule (any two good answers in a row).
 */
export const SAME_DAY_COUNTS = false;

export type Mastery = "nouvelle" | "fragile" | "en-cours" | "acquise";
export const MASTERY_ORDER: Mastery[] = ["fragile", "en-cours", "acquise", "nouvelle"];
export const MASTERY_LABELS: Record<Mastery, string> = {
  nouvelle: "Jamais vue",
  fragile: "Fragile",
  "en-cours": "En cours",
  acquise: "Acquise",
};

/** Groups reviews by card, each list oldest first. */
function byCard(reviews: Review[]): Map<string, Review[]> {
  const map = new Map<string, Review[]>();
  for (const r of reviews) map.set(r.cardId, [...(map.get(r.cardId) ?? []), r]);
  for (const list of map.values()) list.sort((a, b) => a.reviewedAt.localeCompare(b.reviewedAt));
  return map;
}

/** One card's state, from its own reviews (any order). */
export function cardMastery(reviews: Review[]): Mastery {
  if (reviews.length === 0) return "nouvelle";
  const last = reviews.reduce((a, b) => (b.reviewedAt > a.reviewedAt ? b : a));
  if (last.grade <= 2) return "fragile";
  // The days of the good answers since the last "À revoir" (newest first).
  const days: string[] = [];
  for (const r of [...reviews].sort((a, b) => b.reviewedAt.localeCompare(a.reviewedAt))) {
    if (r.grade === 1) break;
    days.push(localDate(r.reviewedAt));
  }
  // A Set keeps each day only once.
  const good = SAME_DAY_COUNTS ? days.length : new Set(days).size;
  return good >= LEARNED_AFTER ? "acquise" : "en-cours";
}

export type DeckMastery = {
  /** Each card's state, in the deck's own order (the squares of the map). */
  cards: { id: string; state: Mastery }[];
  counts: Record<Mastery, number>;
};

/** The squares for one deck. */
export function deckMastery(cards: Card[], reviews: Review[]): DeckMastery {
  const grouped = byCard(reviews);
  const counts: Record<Mastery, number> = { nouvelle: 0, fragile: 0, "en-cours": 0, acquise: 0 };
  const states = cards.map((card) => {
    const state = cardMastery(grouped.get(card.id) ?? []);
    counts[state] += 1;
    return { id: card.id, state };
  });
  return { cards: states, counts };
}

/** "3 fragiles, 5 en cours, 12 acquises, 4 jamais vues": the words a screen reader reads for a row. */
export function describeMastery(counts: Record<Mastery, number>): string {
  const parts = MASTERY_ORDER.filter((m) => counts[m] > 0).map((m) => {
    const n = counts[m];
    const word = MASTERY_LABELS[m].toLowerCase();
    // "jamais vue" -> "jamais vues", "fragile" -> "fragiles", "en cours" stays.
    const plural = n > 1 && m !== "en-cours" ? word.replace(/(\w)$/, "$1s") : word;
    return `${n} ${plural}`;
  });
  return parts.length ? parts.join(", ") : "Aucune carte";
}

export type Mistake = {
  card: Card;
  deckId: string;
  /** How many times you answered "À revoir" (1). */
  misses: number;
  /** How many times you answered "Difficile" (2). */
  hard: number;
  /** The day of the last "À revoir" or "Difficile", ISO date-time. */
  lastMiss: string;
  /** Still shaky today (last answer 1 or 2), or already fixed since. */
  state: Mastery;
};

/**
 * The mistake notebook: every card you got wrong at least once and haven't
 * learned since. A card you missed but then answered well on two different days
 * ("acquise") leaves the notebook: that mistake is fixed.
 * Order: still shaky first, then the most missed, then the most recent miss.
 */
export function mistakeNotebook(decks: { deckId: string; cards: Card[]; reviews: Review[] }[]): Mistake[] {
  const out: Mistake[] = [];
  for (const deck of decks) {
    const grouped = byCard(deck.reviews);
    for (const card of deck.cards) {
      const mine = grouped.get(card.id) ?? [];
      const wrong = mine.filter((r) => r.grade <= 2);
      if (wrong.length === 0) continue;
      const state = cardMastery(mine);
      if (state === "acquise") continue;
      out.push({
        card,
        deckId: deck.deckId,
        misses: wrong.filter((r) => r.grade === 1).length,
        hard: wrong.filter((r) => r.grade === 2).length,
        lastMiss: wrong[wrong.length - 1].reviewedAt,
        state,
      });
    }
  }
  const shaky = (m: Mistake) => (m.state === "fragile" ? 0 : 1);
  return out.sort(
    (a, b) => shaky(a) - shaky(b) || b.misses * 2 + b.hard - (a.misses * 2 + a.hard) || b.lastMiss.localeCompare(a.lastMiss),
  );
}
