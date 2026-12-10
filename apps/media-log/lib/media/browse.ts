// Search filters and "browse by tags" (the /search page). Pure functions,
// tested in browse.test.ts.
//
// - With a search text: the results from /api/search are filtered and sorted here.
// - Without one: pick tags and you BROWSE: everything we know (the saved samples,
//   items people logged, and AniList live for anime and manga) that has ALL the
//   picked tags.

import { mediaResultKey } from "./recommend";
import { genresToTags, TAGS, type Tag } from "./tags";
import type { MediaResult, MediaType } from "./types";

export const SORT_ORDERS = ["relevance", "newest", "oldest", "title"] as const;
export type SortOrder = (typeof SORT_ORDERS)[number];

export const SORT_LABELS: Record<SortOrder, string> = {
  relevance: "Best match",
  newest: "Newest first",
  oldest: "Oldest first",
  title: "Title A to Z",
};

export type BrowseFilters = {
  /** Every one of these tags must be on the item (AND, not OR: more tags = narrower). */
  tags: Tag[];
  yearFrom: number | null;
  yearTo: number | null;
  sort: SortOrder;
};

export const NO_FILTERS: BrowseFilters = { tags: [], yearFrom: null, yearTo: null, sort: "relevance" };

/** True when the user picked at least one filter (sorting alone doesn't count). */
export function hasFilters(filters: BrowseFilters): boolean {
  return filters.tags.length > 0 || filters.yearFrom !== null || filters.yearTo !== null;
}

/** Does this item pass the filters? An unknown year fails a year filter (we can't tell). */
export function matchesFilters(media: MediaResult, filters: BrowseFilters): boolean {
  const tags = genresToTags(media.genres);
  if (!filters.tags.every((tag) => tags.includes(tag))) return false;
  if (filters.yearFrom !== null && (media.year === null || media.year < filters.yearFrom)) return false;
  if (filters.yearTo !== null && (media.year === null || media.year > filters.yearTo)) return false;
  return true;
}

/** Sorts a COPY. "relevance" keeps the order it came in (the sources' own best-match order). */
export function sortResults(results: readonly MediaResult[], sort: SortOrder): MediaResult[] {
  const copy = [...results];
  // Unknown years go last whatever the direction: -Infinity/Infinity push them to the end.
  if (sort === "newest") copy.sort((a, b) => (b.year ?? -Infinity) - (a.year ?? -Infinity));
  if (sort === "oldest") copy.sort((a, b) => (a.year ?? Infinity) - (b.year ?? Infinity));
  if (sort === "title") copy.sort((a, b) => a.title.localeCompare(b.title));
  return copy;
}

export function applyFilters(results: readonly MediaResult[], filters: BrowseFilters): MediaResult[] {
  return sortResults(
    results.filter((media) => matchesFilters(media, filters)),
    filters.sort,
  );
}

/**
 * Browse mode: everything in `pool` of the wanted types that passes the
 * filters, each item once (the first copy wins, so put live answers first).
 */
export function browse(pool: readonly MediaResult[], types: readonly MediaType[], filters: BrowseFilters): MediaResult[] {
  const seen = new Set<string>();
  const unique = pool.filter((media) => {
    const key = mediaResultKey(media);
    if (seen.has(key) || !types.includes(media.type)) return false;
    seen.add(key);
    return true;
  });
  // In browse mode "best match" = the most tags in common with what you picked, then newest.
  const filtered = unique.filter((media) => matchesFilters(media, filters));
  if (filters.sort !== "relevance") return sortResults(filtered, filters.sort);
  return sortResults(filtered, "newest").sort((a, b) => genresToTags(b.genres).length - genresToTags(a.genres).length);
}

/**
 * How many results carry each tag, most common first (ties: TAGS order).
 * The page shows these counts on the tag chips, so you see which filters
 * would still find something.
 */
export function tagCounts(results: readonly MediaResult[]): Map<Tag, number> {
  const counts = new Map<Tag, number>();
  for (const media of results) for (const tag of genresToTags(media.genres)) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  return new Map([...counts].sort((a, b) => b[1] - a[1] || TAGS.indexOf(a[0]) - TAGS.indexOf(b[0])));
}

/** Reads a year box: "" -> null, "1999" -> 1999, nonsense -> null. */
export function parseYear(text: string): number | null {
  const year = Number(text.trim());
  return text.trim() !== "" && Number.isInteger(year) && year >= 1800 && year <= 2200 ? year : null;
}

/** The tags grouped for the page: stories (every type) and music (albums). */
export const MUSIC_TAGS: readonly Tag[] = ["soundtrack", "rock", "metal", "pop", "hip-hop", "r-and-b", "electronic", "jazz", "classical", "folk"];
export const STORY_TAGS: readonly Tag[] = TAGS.filter((tag) => !MUSIC_TAGS.includes(tag));
