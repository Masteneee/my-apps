// Extra recommendation signals for the home screen (on top of "your taste" and
// "your friends" in home.ts). Pure functions, tested in signals.test.ts.
//
// 1. SAME CREATOR. A favorite (4★+) shares a director, author, studio or
//    developer with the item: CREATOR_WEIGHT × (your rating − 3).
//    "By Andy Weir, like The Martian".
// 2. FANS ALSO LOVED. People who rated one of your favorites 4★+ and ALSO rated
//    this item 4★+. Each such person adds FANS_WEIGHT (at most FANS_MAX people).
//    "Arrival fans loved it too". This is the classic "people who liked X also
//    liked Y" idea, done by counting, no AI.
// 3. EVERYONE LOVES IT. The average rating of everyone who rated it, pulled
//    toward 3★ when few people did (see bayesAverage), minus 3. A 4.6★ average
//    from 10 people beats a single 5★.
// 4. DISLIKES (a penalty). Things you rated 2★ or less: an item that shares
//    their specific genres or their creator loses points.

import { latestLogPerItem } from "./display";
import { mediaItemKey, mediaResultKey, tagPoints, type Candidate } from "./recommend";
import { genresToTags, type Tag } from "./tags";
import type { LogWithMedia, MediaItem, RatingRow } from "./types";

export type { RatingRow };

/** What everyone thinks of one item (each person's latest rating only). */
export type CommunityStat = {
  count: number;
  average: number;
  /** Who rated it 4★ or more. */
  lovers: Set<string>;
};

/** The minimum rating for "loved it" (same as a favorite). */
export const LOVED_MIN = 4;
export const CREATOR_WEIGHT = 2;
export const FANS_WEIGHT = 1.5;
export const FANS_MAX = 4;
/** Fewer ratings than this and "everyone loves it" says nothing. */
export const COMMUNITY_MIN_RATINGS = 2;
/** bayesAverage acts as if every item already had this many 3★ ratings. */
export const PRIOR_RATINGS = 3;
export const PRIOR_MEAN = 3;
/** A disliked genre counts half as much as a loved one (dislikes are noisier). */
export const DISLIKE_WEIGHT = 0.5;
/** 2★ or less = you didn't like it. */
export const DISLIKE_MAX_RATING = 2;

/**
 * Everyone's ratings grouped per item, keyed by mediaItemKey. `rows` must be
 * newest first: each person's newest rating of an item wins, like everywhere else.
 */
export function communityStats(rows: readonly RatingRow[], dbItems: readonly MediaItem[]): Map<string, CommunityStat> {
  const keyOf = new Map(dbItems.map((item) => [item.id, mediaItemKey(item)]));
  const seen = new Set<string>();
  const sums = new Map<string, { sum: number; count: number; lovers: Set<string> }>();
  for (const row of rows) {
    const key = keyOf.get(row.media_item_id);
    if (!key) continue; // an item outside the pool: nothing to recommend anyway
    const personItem = `${row.user_id}|${key}`;
    if (seen.has(personItem)) continue; // an older rating by the same person
    seen.add(personItem);
    const entry = sums.get(key) ?? { sum: 0, count: 0, lovers: new Set<string>() };
    entry.sum += row.rating;
    entry.count += 1;
    if (row.rating >= LOVED_MIN) entry.lovers.add(row.user_id);
    sums.set(key, entry);
  }
  const stats = new Map<string, CommunityStat>();
  for (const [key, { sum, count, lovers }] of sums) stats.set(key, { count, average: sum / count, lovers });
  return stats;
}

/**
 * The average, pulled toward 3★ when few people rated it. We pretend there are
 * PRIOR_RATINGS extra 3★ ratings: one 5★ gives (5 + 9) / 4 = 3.5, while ten
 * ratings averaging 4.6 give (46 + 9) / 13 = 4.2. The more people, the less the
 * pretend ratings matter. (This is called a Bayesian average.)
 */
export function bayesAverage(stat: Pick<CommunityStat, "count" | "average">): number {
  return (stat.average * stat.count + PRIOR_MEAN * PRIOR_RATINGS) / (stat.count + PRIOR_RATINGS);
}

/** Signal 3: 0 when too few people rated it or they didn't like it. */
export function communityPoints(stat: CommunityStat | undefined): number {
  if (!stat || stat.count < COMMUNITY_MIN_RATINGS) return 0;
  return Math.max(0, bayesAverage(stat) - PRIOR_MEAN);
}

/** "Rated 4.5★ by 6 people". */
export function communityReason(stat: CommunityStat): string {
  return `Rated ${Math.round(stat.average * 10) / 10}★ by ${stat.count} people`;
}

/** Something you rated, with what we compare: its tags and its creators. */
export type RatedItem = { key: string; title: string; rating: number; tags: Tag[]; creators: string[] };

function ratedItems(logs: LogWithMedia[], keep: (rating: number) => boolean): RatedItem[] {
  return latestLogPerItem(logs)
    .filter((log) => log.rating !== null && keep(log.rating))
    .map((log) => ({
      key: mediaItemKey(log.media),
      title: log.media.title,
      rating: log.rating as number,
      tags: genresToTags(log.media.genres),
      creators: log.media.creators,
    }));
}

/** Your 4★+ items (latest log), best first. Unlike favoritesFrom, keeps items with no tags: the creator still counts. */
export function lovedItems(logs: LogWithMedia[]): RatedItem[] {
  return ratedItems(logs, (rating) => rating >= LOVED_MIN).sort((a, b) => b.rating - a.rating);
}

/** Your 2★-or-less items (latest log), worst first. */
export function dislikedItems(logs: LogWithMedia[]): RatedItem[] {
  return ratedItems(logs, (rating) => rating <= DISLIKE_MAX_RATING).sort((a, b) => a.rating - b.rating);
}

/** "Studio Ghibli " and "studio ghibli" are the same creator. */
function sameCreator(a: readonly string[], b: readonly string[]): string | null {
  const lower = new Set(b.map((name) => name.trim().toLowerCase()));
  return a.find((name) => lower.has(name.trim().toLowerCase()))?.trim() ?? null;
}

/** Signal 1: the best favorite sharing a creator with the item, or null. */
export function creatorMatch(
  candidate: Candidate,
  loved: readonly RatedItem[],
): { because: RatedItem; creator: string; score: number } | null {
  let best: { because: RatedItem; creator: string; score: number } | null = null;
  for (const item of loved) {
    if (item.key === mediaResultKey(candidate.media)) continue;
    const creator = sameCreator(candidate.media.creators, item.creators);
    const score = CREATOR_WEIGHT * (item.rating - 3);
    if (creator && score > 0 && (!best || score > best.score)) best = { because: item, creator, score };
  }
  return best;
}

/** "By Andy Weir, like The Martian". */
export function creatorReason(match: { because: RatedItem; creator: string }): string {
  return `By ${match.creator}, like ${match.because.title}`;
}

/**
 * Signal 2: how many people (not you) loved one of your favorites AND this item,
 * and which favorite of yours they share most. null when nobody.
 */
export function fansAlsoLoved(
  candidateKey: string,
  loved: readonly RatedItem[],
  stats: ReadonlyMap<string, CommunityStat>,
  me: string,
): { because: RatedItem; people: number; score: number } | null {
  const lovers = stats.get(candidateKey)?.lovers;
  if (!lovers || lovers.size === 0) return null;
  const everyone = new Set<string>(); // each person counts once, even if they loved 3 of your favorites
  let best: { because: RatedItem; overlap: number } | null = null;
  for (const item of loved) {
    if (item.key === candidateKey) continue;
    const fans = stats.get(item.key)?.lovers ?? new Set<string>();
    const shared = [...fans].filter((person) => person !== me && lovers.has(person));
    shared.forEach((person) => everyone.add(person));
    if (shared.length > 0 && (!best || shared.length > best.overlap)) best = { because: item, overlap: shared.length };
  }
  if (!best) return null;
  return { because: best.because, people: everyone.size, score: FANS_WEIGHT * Math.min(everyone.size, FANS_MAX) };
}

/** "An Arrival fan loved it too" / "3 Arrival fans loved it too". */
export function fansReason(match: { because: RatedItem; people: number }): string {
  return match.people === 1
    ? `A fan of ${match.because.title} loved it too`
    : `${match.people} fans of ${match.because.title} loved it too`;
}

/**
 * Signal 4: the penalty from your WORST match among dislikes. Only specific
 * genres count (sharing "Drama" with something you hated says nothing), plus
 * the creator. A 1★ counts twice as much as a 2★ (3 − rating).
 */
export function dislikePenalty(candidate: Candidate, disliked: readonly RatedItem[]): number {
  let worst = 0;
  for (const item of disliked) {
    if (item.key === mediaResultKey(candidate.media)) continue;
    const strength = 3 - item.rating;
    const specific = candidate.tags.filter((tag) => item.tags.includes(tag) && tagPoints(tag) === 1);
    let penalty = specific.length * strength * DISLIKE_WEIGHT;
    if (sameCreator(candidate.media.creators, item.creators)) penalty += CREATOR_WEIGHT * strength;
    worst = Math.max(worst, penalty);
  }
  return worst;
}

/** Everything the extra signals need, built once per page load. */
export type ExtraSignals = {
  me: string;
  loved: RatedItem[];
  disliked: RatedItem[];
  stats: Map<string, CommunityStat>;
};

export const NO_EXTRA_SIGNALS: ExtraSignals = { me: "", loved: [], disliked: [], stats: new Map() };

export function buildExtraSignals(
  me: string,
  myLogs: LogWithMedia[],
  ratings: readonly RatingRow[],
  dbItems: readonly MediaItem[],
): ExtraSignals {
  // Your own items join dbItems so your favorites always get their stats (for "fans also loved").
  const items = [...dbItems, ...myLogs.map((log) => log.media)];
  return { me, loved: lovedItems(myLogs), disliked: dislikedItems(myLogs), stats: communityStats(ratings, items) };
}
