// The signed-in home screen: "New from friends" and "Picked for you" rows,
// one row per media type. Pure functions (no store, no React), tested in
// home.test.ts. The screen itself is components/HomeDashboard.tsx.
//
// HOW A "PICKED FOR YOU" ROW IS CHOSEN (one row per type: movies, series...)
// Every item of that type you haven't logged gets points from two places:
//
// 1. YOUR TASTE. For each of your favorites (rated 4★ or more, ANY type,
//    the same type too this time), count the genres it shares with the item:
//    1 point per genre, half a point for the very common ones (Drama, Action...).
//    Multiply by (your rating − 3), so a 5★ counts twice as much as a 4★.
//    The item keeps its BEST favorite. Same rule as Stage 6 (recommend.ts),
//    except Stage 6 only ever crossed media types.
//
// 2. YOUR FRIENDS. Every person you follow who rated the item 4★ or more adds
//    (their rating − 3) × 2. Doubled because a friend actually finishing and
//    loving something is a stronger signal than sharing a genre.
//
// Taste + friends = the score. Highest first. Each card says why, using the
// bigger of the two parts ("Aiko rated it 5★" or "Like Interstellar: Sci-Fi").
// If a row still has empty spots (a brand new account), it fills up with
// items nobody scored yet, labeled "A good place to start", so it's never blank.

import { latestLogPerItem } from "./display";
import { displayName } from "./feed";
import {
  buildCandidatePool,
  favoritesFrom,
  mediaItemKey,
  mediaResultKey,
  tagPoints,
  type Candidate,
  type Favorite,
} from "./recommend";
import { TAGS, tagListLabel, type Tag } from "./tags";
import type { LogWithMedia, MediaItem, MediaResult, MediaType, SocialLog } from "./types";

/** The order of the rows on the home screen. */
export const HOME_TYPES: readonly MediaType[] = ["movie", "series", "anime", "manga", "book", "game"];

/** How many cards per "Picked for you" row. */
export const ROW_LIMIT = 20;
/** How many posters in the "New from friends" strip. */
export const FRIEND_STRIP_LIMIT = 12;
/** A friend's rating must be at least this to count as "they loved it". */
export const FRIEND_LIKED_MIN = 4;
/** A friend's opinion counts double compared to one shared genre (rule 2 above). */
export const FRIEND_WEIGHT = 2;

// ---------------------------------------------------------------------------
// New from friends
// ---------------------------------------------------------------------------

/**
 * The poster strip: what your friends finished or are in the middle of,
 * newest first. "Want to watch" is skipped (they haven't watched it yet), and
 * each person shows each item once (their newest log of it).
 * Expects `feed` newest first, like getFeed() returns it.
 */
export function friendActivity(feed: readonly SocialLog[], limit = FRIEND_STRIP_LIMIT): SocialLog[] {
  const seen = new Set<string>();
  const result: SocialLog[] = [];
  for (const log of feed) {
    if (log.status === "planned") continue;
    const key = `${log.user_id}|${mediaItemKey(log.media)}`;
    if (seen.has(key)) continue; // an older log of the same thing by the same person
    seen.add(key);
    result.push(log);
    if (result.length === limit) break;
  }
  return result;
}

/** "Aiko (demo)" -> "Aiko", "@leo" -> "@leo": short enough for a small card. */
export function shortName(profile: Pick<SocialLog["author"], "username" | "display_name">): string {
  return displayName(profile).split(" ")[0];
}

// ---------------------------------------------------------------------------
// Picked for you
// ---------------------------------------------------------------------------

/** A friend who rated an item 4★ or more. */
export type Fan = { name: string; rating: number };

/**
 * For every item, the friends who loved it (their newest log only, rated 4★+).
 * Keyed by mediaItemKey, best rating first.
 */
export function friendFans(feed: readonly SocialLog[]): Map<string, Fan[]> {
  // Group by person first, so latestLogPerItem keeps each person's newest log.
  const byPerson = new Map<string, SocialLog[]>();
  for (const log of feed) byPerson.set(log.user_id, [...(byPerson.get(log.user_id) ?? []), log]);

  const fans = new Map<string, Fan[]>();
  for (const logs of byPerson.values()) {
    for (const log of latestLogPerItem(logs) as SocialLog[]) {
      if (log.rating === null || log.rating < FRIEND_LIKED_MIN) continue;
      const key = mediaItemKey(log.media);
      fans.set(key, [...(fans.get(key) ?? []), { name: shortName(log.author), rating: log.rating }]);
    }
  }
  for (const list of fans.values()) list.sort((a, b) => b.rating - a.rating);
  return fans;
}

/** Rule 2: the friends part of the score. */
export function friendScore(fans: readonly Fan[]): number {
  return fans.reduce((sum, fan) => sum + (fan.rating - 3) * FRIEND_WEIGHT, 0);
}

/** Rule 1: your best favorite for this item (any type), or null if none shares a genre. */
export function bestTasteMatch(
  candidate: Candidate,
  favorites: readonly Favorite[],
): { because: Favorite; sharedTags: Tag[]; score: number } | null {
  let best: { because: Favorite; sharedTags: Tag[]; score: number } | null = null;
  for (const favorite of favorites) {
    if (favorite.key === mediaResultKey(candidate.media)) continue; // never "like itself"
    const sharedTags = candidate.tags.filter((tag) => favorite.tags.includes(tag));
    const points = sharedTags.reduce((sum, tag) => sum + tagPoints(tag), 0);
    const score = points * (favorite.rating - 3);
    // ">" so on a tie the earlier favorite wins (better rated, or newer).
    if (score > 0 && (!best || score > best.score)) best = { because: favorite, sharedTags, score };
  }
  return best;
}

export type HomePick = {
  candidate: Candidate;
  score: number;
  /** Which part explains the pick: friends, your taste, or nothing yet (filler). */
  kind: "friends" | "taste" | "starter";
  /** The short "why" under the card. */
  reason: string;
};

/** "Aiko rated it 5★", "Aiko 5★ · Leo 4.5★", "Aiko and 2 friends loved it". */
export function friendsReason(fans: readonly Fan[]): string {
  if (fans.length === 1) return `${fans[0].name} rated it ${fans[0].rating}★`;
  if (fans.length === 2) return `${fans[0].name} ${fans[0].rating}★ · ${fans[1].name} ${fans[1].rating}★`;
  return `${fans[0].name} and ${fans.length - 1} friends loved it`;
}

/** "Like Interstellar: Sci-Fi, Space" (at most 2 genres, so it fits on a card). */
export function tasteReason(because: Favorite, sharedTags: readonly Tag[]): string {
  return `Like ${because.title}: ${tagListLabel(sharedTags.slice(0, 2))}`;
}

export const STARTER_REASON = "A good place to start";

/** Score one candidate with both rules, or null if neither gives it a point. */
export function scoreHomePick(
  candidate: Candidate,
  favorites: readonly Favorite[],
  fans: readonly Fan[],
): HomePick | null {
  const taste = bestTasteMatch(candidate, favorites);
  const friends = friendScore(fans);
  const tasteScore = taste?.score ?? 0;
  if (tasteScore + friends <= 0) return null;
  // Explain with whichever part gave more points. Equal: friends win (more personal).
  const reason =
    friends >= tasteScore || !taste ? friendsReason(fans) : tasteReason(taste.because, taste.sharedTags);
  return { candidate, score: tasteScore + friends, kind: friends >= tasteScore ? "friends" : "taste", reason };
}

export type HomeRow = { type: MediaType; picks: HomePick[] };

export type HomeInput = {
  /** YOUR logs, newest first (genres already filled, see fillLogGenres). */
  myLogs: LogWithMedia[];
  /** Your friends' logs, newest first (the feed). */
  feed: SocialLog[];
  /** Cached items from the database (listMediaItems). */
  dbItems: MediaItem[];
  /** The saved samples (sampleCatalog). */
  catalog: readonly MediaResult[];
};

/**
 * Every "Picked for you" row, in HOME_TYPES order. Each row: scored items of
 * that type first (best first, ties by title so the order never jumps), then
 * "starter" filler up to `limit`. Anything you already logged is left out.
 */
export function homeRows(input: HomeInput, limit = ROW_LIMIT): HomeRow[] {
  const { myLogs, feed, dbItems, catalog } = input;
  // Friends' items join the pool too: they may not be in the samples.
  const pool = buildCandidatePool([...feed.map((log) => log.media), ...dbItems], catalog);
  const favorites = favoritesFrom(myLogs);
  const fans = friendFans(feed);
  const logged = new Set(myLogs.map((log) => mediaItemKey(log.media)));
  const open = pool.filter((candidate) => !logged.has(mediaResultKey(candidate.media)));

  return HOME_TYPES.map((type) => {
    const ofType = open.filter((candidate) => candidate.media.type === type);
    const scored = ofType
      .map((candidate) => scoreHomePick(candidate, favorites, fans.get(mediaResultKey(candidate.media)) ?? []))
      .filter((pick): pick is HomePick => pick !== null)
      .sort((a, b) => b.score - a.score || a.candidate.media.title.localeCompare(b.candidate.media.title));
    const used = new Set(scored.map((pick) => pick.candidate));
    const starters: HomePick[] = ofType
      .filter((candidate) => !used.has(candidate))
      .map((candidate) => ({ candidate, score: 0, kind: "starter", reason: STARTER_REASON }));
    return { type, picks: [...scored, ...starters].slice(0, limit) };
  });
}

// ---------------------------------------------------------------------------
// "Keep exploring": the endless part below the six rows
// ---------------------------------------------------------------------------

/** One genre row mixing every media type: "Sci-Fi, in every format". */
export type ExploreRow = { tag: Tag; liked: boolean; picks: HomePick[] };

/** A genre row needs at least this many items, or it looks empty. */
export const EXPLORE_MIN_ITEMS = 4;
/** How many cards a genre row holds at most. */
export const EXPLORE_ROW_LIMIT = 16;

/**
 * Genre rows for the bottom of the home screen, loaded a few at a time as you
 * scroll. Order: the genres of your favorites first (most weight first), then
 * every other genre, specific before broad (TAGS order). Each row mixes all
 * media types, scored with the same two rules as above, then filler.
 * Items already shown in the six rows above (`alreadyShown`) go last in a row,
 * so scrolling keeps showing NEW things before it repeats.
 */
export function exploreRows(input: HomeInput, alreadyShown: ReadonlySet<string> = new Set()): ExploreRow[] {
  const { myLogs, feed, dbItems, catalog } = input;
  const pool = buildCandidatePool([...feed.map((log) => log.media), ...dbItems], catalog);
  const favorites = favoritesFrom(myLogs);
  const fans = friendFans(feed);
  const logged = new Set(myLogs.map((log) => mediaItemKey(log.media)));
  const open = pool.filter((candidate) => !logged.has(mediaResultKey(candidate.media)));

  // How much you like each genre: the sum of (rating − 3) over favorites that have it.
  const weight = new Map<Tag, number>();
  for (const favorite of favorites) {
    for (const tag of favorite.tags) weight.set(tag, (weight.get(tag) ?? 0) + (favorite.rating - 3));
  }
  const liked = [...weight.keys()].sort((a, b) => weight.get(b)! - weight.get(a)! || TAGS.indexOf(a) - TAGS.indexOf(b));
  const order = [...liked, ...TAGS.filter((tag) => !weight.has(tag))];

  const rows: ExploreRow[] = [];
  for (const tag of order) {
    const withTag = open.filter((candidate) => candidate.tags.includes(tag));
    if (withTag.length < EXPLORE_MIN_ITEMS) continue;
    const picks = withTag
      .map(
        (candidate): HomePick =>
          scoreHomePick(candidate, favorites, fans.get(mediaResultKey(candidate.media)) ?? []) ?? {
            candidate,
            score: 0,
            kind: "starter",
            reason: STARTER_REASON,
          },
      )
      .sort((a, b) => {
        const aSeen = alreadyShown.has(mediaResultKey(a.candidate.media)) ? 1 : 0;
        const bSeen = alreadyShown.has(mediaResultKey(b.candidate.media)) ? 1 : 0;
        return aSeen - bSeen || b.score - a.score || a.candidate.media.title.localeCompare(b.candidate.media.title);
      })
      .slice(0, EXPLORE_ROW_LIMIT);
    rows.push({ tag, liked: weight.has(tag), picks });
  }
  return rows;
}
