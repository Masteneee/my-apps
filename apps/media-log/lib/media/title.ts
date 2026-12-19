// Pure helpers for a title's page (components/MediaItemView.tsx):
// "In other formats", "More like this" and "Friends". Tested in title.test.ts.

import { normalizeText } from "../sources/shared";
import { mediaResultKey, tagPoints, type Candidate } from "./recommend";
import { genresToTags, tagListLabel, type Tag } from "./tags";
import type { LogWithMedia, MediaResult, MediaType } from "./types";

// What albums add after the name of the movie or game they come from:
// ": Original Motion Picture Soundtrack", " (Original Score)", " OST"...
// A separator (":", "-", "(") or the word "Original" is required, so a movie
// simply called "The Score" keeps its name.
const KIND = "(?:motion\\s+picture\\s+|video\\s+game\\s+|game\\s+|tv\\s+|series\\s+)?(?:soundtrack|score)";
const SOUNDTRACK_SUFFIXES = [
  new RegExp(`\\s*(?:[:\\-–]|\\()\\s*(?:original\\s+)?${KIND}\\)?\\s*$`, "i"),
  new RegExp(`\\s+original\\s+${KIND}\\s*$`, "i"),
  /\s+ost\s*$/i,
];

/** "Interstellar: Original Motion Picture Soundtrack" -> "Interstellar". Other titles stay as they are. */
export function storyTitle(title: string): string {
  const stripped = SOUNDTRACK_SUFFIXES.reduce((text, suffix) => text.replace(suffix, ""), title).trim();
  return stripped || title;
}

/**
 * The same story in another format: Planetes the anime <-> the manga, Dune the
 * movie <-> the book <-> the game <-> the soundtrack album. Rule: another media
 * type, and the same title once lowercased and without punctuation (and without
 * "Original Soundtrack" for albums). Simple, and it can miss renamed
 * adaptations, but it never guesses wrong in a surprising way.
 */
export function otherFormats(media: MediaResult, pool: readonly Candidate[]): Candidate[] {
  const title = normalizeText(storyTitle(media.title));
  if (!title) return [];
  const seen = new Set<string>();
  return pool.filter((candidate) => {
    const other = candidate.media;
    if (other.type === media.type) return false;
    if (normalizeText(storyTitle(other.title)) !== title && normalizeText(other.originalTitle) !== title) return false;
    // One per type, so three "Dune" games don't push out the book.
    if (seen.has(other.type)) return false;
    seen.add(other.type);
    return true;
  });
}

/**
 * "More like this": items of the SAME type sharing the most genres (very
 * common genres like Drama count half, like everywhere else). Ties: A to Z.
 */
export function similarTitles(media: MediaResult, pool: readonly Candidate[], limit = 8): Candidate[] {
  const mine = genresToTags(media.genres);
  const self = mediaResultKey(media);
  return pool
    .filter((c) => c.media.type === media.type && mediaResultKey(c.media) !== self)
    .map((c) => ({ c, points: c.tags.filter((tag) => mine.includes(tag)).reduce((sum, tag) => sum + tagPoints(tag), 0) }))
    .filter((x) => x.points >= 1) // at least one real (non-broad) genre, or two broad ones
    .sort((a, b) => b.points - a.points || a.c.media.title.localeCompare(b.c.media.title))
    .slice(0, limit)
    .map((x) => x.c);
}

/** One "Liked this? Try it in another medium" pick, with the short reason we show. */
export type CrossMediaPick = {
  candidate: Candidate;
  /** The genres it shares with the title, most specific first. */
  sharedTags: Tag[];
  /** "Also Sci-Fi, Mystery": the two most specific shared genres. */
  reason: string;
};

/**
 * "Liked this movie? Try these": titles of OTHER media types that share the
 * most genres with this one (same points as similarTitles), spread over the
 * types: the best manga, the best game, the best anime... then a second of
 * each, and so on (round-robin). `exclude` holds the keys (mediaResultKey) of
 * items already shown in the other strips, so nothing appears twice.
 */
export function crossMediaPicks(
  media: MediaResult,
  pool: readonly Candidate[],
  exclude: readonly string[] = [],
  limit = 6,
): CrossMediaPick[] {
  const mine = genresToTags(media.genres);
  if (mine.length === 0) return []; // no genres = nothing to match on
  const skip = new Set([mediaResultKey(media), ...exclude]);

  // 1. Score every candidate of another type, best first (ties: A to Z).
  const ranked = pool
    .filter((c) => c.media.type !== media.type && !skip.has(mediaResultKey(c.media)))
    .map((c) => {
      // Specific genres (1 point) before broad ones like drama (0.5), so the reason names the telling ones.
      const sharedTags = c.tags.filter((tag) => mine.includes(tag)).sort((a, b) => tagPoints(b) - tagPoints(a));
      const points = sharedTags.reduce((sum, tag) => sum + tagPoints(tag), 0);
      return { c, sharedTags, points };
    })
    .filter((x) => x.points >= 1) // same bar as "More like this"
    .sort((a, b) => b.points - a.points || a.c.media.title.localeCompare(b.c.media.title));

  // 2. Put them in one queue per type. The queues stay best first, and the
  //    types are in the order of their best pick.
  const queues = new Map<MediaType, typeof ranked>();
  for (const x of ranked) {
    const queue = queues.get(x.c.media.type) ?? [];
    queue.push(x);
    queues.set(x.c.media.type, queue);
  }

  // 3. Round-robin: take the front of each queue in turn until we have enough.
  const picks: CrossMediaPick[] = [];
  while (picks.length < limit && queues.size > 0) {
    for (const [type, queue] of queues) {
      if (picks.length === limit) break;
      const next = queue.shift();
      if (next) picks.push({ candidate: next.c, sharedTags: next.sharedTags, reason: `Also ${tagListLabel(next.sharedTags.slice(0, 2))}` });
      if (queue.length === 0) queues.delete(type); // this type has nothing left
    }
  }
  return picks;
}

/** Your friends' newest log of this item, one per friend, best rating first (no rating last). */
export function friendsOnItem<T extends LogWithMedia>(logs: readonly T[], followingIds: readonly string[]): T[] {
  const following = new Set(followingIds);
  const seen = new Set<string>();
  const result: T[] = [];
  for (const log of logs) {
    // `logs` is newest first, so the first log we meet per person is their newest.
    if (!following.has(log.user_id) || seen.has(log.user_id)) continue;
    seen.add(log.user_id);
    result.push(log);
  }
  return result.sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1));
}

/** The first sentence or two of a synopsis, for a small card: at most `max` characters, cut at a word. */
export function synopsisStart(text: string | null | undefined, max = 110): string | null {
  const clean = (text ?? "").replace(/\s+/g, " ").trim();
  if (!clean) return null;
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  // Cut at the last space so no word is chopped in half. Math.max(..., max * 0.6)
  // is a floor: if the only space is very early (one long word), we keep 60% of
  // the text rather than almost nothing. Then trailing punctuation goes, so we
  // never show "Dune,…".
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max * 0.6)).replace(/[\s,.;:!?-]+$/, "")}…`;
}
