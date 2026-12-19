// Tier lists: your rated titles sorted into S, A, B, C and D rows.
// Pure functions, tested in tiers.test.ts. The page is components/TierListView.tsx.
//
// Every title starts in the row its star rating gives it (5★ = S ... under 2★ = D).
// On your own tier list you can move a title to another row: those moves are
// kept on this device (localStorage), like challenges, so no new table is needed.
// Other people's tier lists always show the rows their ratings give.

import type { LogWithMedia, MediaItem, MediaType } from "./types";

export const TIERS = ["S", "A", "B", "C", "D"] as const;
export type Tier = (typeof TIERS)[number];

/** A move you made: media item id -> row. */
export type TierMoves = Record<string, Tier>;

export type TierRow = { tier: Tier; items: MediaItem[] };

/** 5★ = S, 4 to 4.5★ = A, 3 to 3.5★ = B, 2 to 2.5★ = C, under 2★ = D. */
export function tierFromRating(rating: number): Tier {
  if (rating >= 5) return "S";
  if (rating >= 4) return "A";
  if (rating >= 3) return "B";
  if (rating >= 2) return "C";
  return "D";
}

/** One key per person and per media type ("all" for everything together). */
export function tierMovesKey(userId: string, kind: MediaType | "all"): string {
  return `media-log.tiers.${userId}.${kind}`;
}

/**
 * Builds the rows. Uses each title's NEWEST rating (logs come newest first),
 * so a rewatch that changed your mind counts. Titles with no rating are left out.
 * Inside a row, higher ratings come first, then A to Z.
 */
export function buildTierList(logs: LogWithMedia[], kind: MediaType | "all", moves: TierMoves = {}): TierRow[] {
  const newest = new Map<string, { item: MediaItem; rating: number }>();
  for (const log of logs) {
    if (log.rating === null) continue;
    if (kind !== "all" && log.media.type !== kind) continue;
    if (!newest.has(log.media_item_id)) newest.set(log.media_item_id, { item: log.media, rating: log.rating });
  }
  // Best rating first (b - a sorts high to low). When two ratings are equal the
  // subtraction gives 0, which counts as false, so `||` moves on to the title (A to Z).
  // That keeps each row in the same order on every visit.
  const sorted = [...newest.entries()].sort(
    ([, a], [, b]) => b.rating - a.rating || a.item.title.localeCompare(b.item.title),
  );
  return TIERS.map((tier) => ({
    tier,
    items: sorted.filter(([id, entry]) => (moves[id] ?? tierFromRating(entry.rating)) === tier).map(([, e]) => e.item),
  }));
}

/** Returns new moves with this title in this row. Moving it back to its rating's row forgets the move. */
export function moveToTier(moves: TierMoves, itemId: string, tier: Tier, ratingTier: Tier): TierMoves {
  const next = { ...moves };
  if (tier === ratingTier) delete next[itemId];
  else next[itemId] = tier;
  return next;
}

/** Turns whatever was in localStorage back into clean moves (anything odd is dropped). */
export function cleanTierMoves(raw: unknown): TierMoves {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return {};
  const out: TierMoves = {};
  for (const [id, tier] of Object.entries(raw)) {
    if (id.length > 0 && id.length <= 100 && (TIERS as readonly unknown[]).includes(tier)) out[id] = tier as Tier;
  }
  return out;
}
