// TASTE MATCH: how close your ratings are to someone else's, shown on their
// profile. Pure functions (no database, no React), tested in taste.test.ts.
//
// How it works, in numbers you could check by hand:
// 1. For each of you, take the NEWEST rating of each title (a rewatch can
//    change your mind; the latest one is what you think now).
// 2. Keep the titles you BOTH rated.
// 3. For each one, how far apart are your stars? Ratings go from 0.5 to 5,
//    so the biggest possible gap is 4.5.
// 4. Match = 100 % minus the average gap as a share of 4.5. Same stars on
//    everything = 100 %. Opposite ends on everything = 0 %.
//
// Honesty rule: nothing is shown until you share MIN_SHARED rated titles.
// Two films in common prove nothing about taste.

import type { LogWithMedia, MediaItem } from "./types";

export const MIN_SHARED = 5;
const MAX_GAP = 4.5; // 5 stars minus half a star
/** How many "you disagree most" titles to show. */
export const SHOWN_DISAGREEMENTS = 3;

export type SharedRating = { item: MediaItem; mine: number; theirs: number; gap: number };

export type TasteMatch =
  | { status: "not-enough"; shared: number }
  | { status: "ok"; shared: number; percent: number; disagreements: SharedRating[]; agreements: number };

/** item id -> { item, newest rating }. Logs can come in any order. */
function newestRatings(logs: LogWithMedia[]): Map<string, { item: MediaItem; rating: number; at: string }> {
  const result = new Map<string, { item: MediaItem; rating: number; at: string }>();
  for (const log of logs) {
    if (log.rating === null) continue;
    const seen = result.get(log.media_item_id);
    if (!seen || log.created_at > seen.at) {
      result.set(log.media_item_id, { item: log.media, rating: log.rating, at: log.created_at });
    }
  }
  return result;
}

export function tasteMatch(myLogs: LogWithMedia[], theirLogs: LogWithMedia[]): TasteMatch {
  const mine = newestRatings(myLogs);
  const theirs = newestRatings(theirLogs);

  const shared: SharedRating[] = [];
  for (const [id, me] of mine) {
    const them = theirs.get(id);
    if (!them) continue;
    shared.push({ item: me.item, mine: me.rating, theirs: them.rating, gap: Math.abs(me.rating - them.rating) });
  }
  if (shared.length < MIN_SHARED) return { status: "not-enough", shared: shared.length };

  const averageGap = shared.reduce((sum, s) => sum + s.gap, 0) / shared.length;
  // Math.round: a whole-number percentage. More digits would look more precise than it is.
  const percent = Math.round(100 * (1 - averageGap / MAX_GAP));
  const disagreements = shared
    .filter((s) => s.gap >= 1.5) // a half or one star apart is just a nuance, not a disagreement
    .sort((a, b) => b.gap - a.gap || a.item.title.localeCompare(b.item.title))
    .slice(0, SHOWN_DISAGREEMENTS);
  const agreements = shared.filter((s) => s.gap === 0).length;
  return { status: "ok", shared: shared.length, percent, disagreements, agreements };
}

/** One sentence for the card. */
export function tasteSentence(match: TasteMatch): string {
  if (match.status === "not-enough") {
    const left = MIN_SHARED - match.shared;
    return `Rate ${left} more title${left === 1 ? "" : "s"} you both logged to see how your taste compares.`;
  }
  const same = match.agreements === 1 ? "1 title" : `${match.agreements} titles`;
  return `Based on ${match.shared} titles you both rated. You gave the same stars to ${same}.`;
}

/** A word for the percentage, so the number isn't left to stand alone. */
export function tasteWord(percent: number): string {
  if (percent >= 85) return "Taste twins";
  if (percent >= 70) return "Close";
  if (percent >= 50) return "Some overlap";
  return "Opposites";
}
