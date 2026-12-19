// Browse AniList by tags (no search text): "every Mecha + Space anime", most
// popular first. Used by /api/browse for the /search page's tag filters.
// AniList has two kinds of labels: a short list of GENRES and hundreds of TAGS.
// Our shared tags map to one or the other (or neither: AniList has no "Rock").
// Tested in anilist-browse.test.ts.

import type { Tag } from "../media/tags";
import type { MediaResult } from "../media/types";
import { ANILIST_API_URL, convertAniListResponse, MEDIA_FIELDS } from "./anilist";
import { fetchJson } from "./shared";

/** Our tag -> AniList GENRE (its fixed list). */
export const ANILIST_GENRE_OF: Partial<Record<Tag, string>> = {
  action: "Action",
  adventure: "Adventure",
  comedy: "Comedy",
  drama: "Drama",
  fantasy: "Fantasy",
  horror: "Horror",
  mecha: "Mecha",
  music: "Music",
  mystery: "Mystery",
  psychological: "Psychological",
  romance: "Romance",
  "sci-fi": "Sci-Fi",
  "slice-of-life": "Slice of Life",
  sports: "Sports",
  supernatural: "Supernatural",
  thriller: "Thriller",
};

/** Our tag -> AniList TAG (from its long list). */
export const ANILIST_TAG_OF: Partial<Record<Tag, string>> = {
  space: "Space",
  "post-apocalyptic": "Post-Apocalyptic",
  cyberpunk: "Cyberpunk",
  "time-travel": "Time Manipulation",
  superhero: "Super Power",
  isekai: "Isekai",
  "martial-arts": "Martial Arts",
  dystopia: "Dystopian",
  "coming-of-age": "Coming of Age",
  school: "School",
  survival: "Survival",
  politics: "Politics",
  war: "War",
  history: "Historical",
  crime: "Crime",
  family: "Family Life",
};

/** True when AniList can filter by every one of these tags (else browsing it would ignore some). */
export function aniListCanBrowse(tags: readonly Tag[]): boolean {
  return tags.length > 0 && tags.every((tag) => ANILIST_GENRE_OF[tag] || ANILIST_TAG_OF[tag]);
}

export function buildAniListBrowseRequest(type: "anime" | "manga", tags: readonly Tag[], perPage = 30): { url: string; init: RequestInit } {
  // map() gives a list with holes (undefined for tags AniList has no genre for).
  // `(g): g is string => !!g` drops the holes AND tells TypeScript the result is
  // string[] (a "type predicate"); a plain filter(Boolean) wouldn't change the type.
  const genres = tags.map((tag) => ANILIST_GENRE_OF[tag]).filter((g): g is string => !!g);
  const aniTags = tags.map((tag) => ANILIST_TAG_OF[tag]).filter((t): t is string => !!t);
  // genre_in / tag_in: AniList keeps media that have ALL of them. Variables, never glued into the query.
  const query = `query ($genres: [String], $tags: [String], $perPage: Int) {
  Page(perPage: $perPage) {
    media(type: ${type === "anime" ? "ANIME" : "MANGA"}, isAdult: false, genre_in: $genres, tag_in: $tags, sort: POPULARITY_DESC${
      type === "manga" ? ", format_not: NOVEL" : ""
    }) { ...mediaFields }
  }
}
${MEDIA_FIELDS}`;
  return {
    url: ANILIST_API_URL,
    init: {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        query,
        // null (not []) = "don't filter on this": an empty list would match nothing.
        variables: { genres: genres.length ? genres : null, tags: aniTags.length ? aniTags : null, perPage },
      }),
    },
  };
}

/** AniList's Page answer -> MediaResults (same converter as search). */
export function convertAniListBrowse(type: "anime" | "manga", json: unknown): MediaResult[] {
  // The search converter expects { data: { anime: { media: [...] } } }, while a
  // browse answer is { data: { Page: { media: [...] } } }. Rather than write a second
  // converter, we repackage the list in the shape the first one already knows.
  const media = (json as { data?: { Page?: { media?: unknown } } } | null)?.data?.Page?.media;
  return convertAniListResponse({ data: { [type]: { media: Array.isArray(media) ? media : [] } } });
}

/** Never throws: offline or down = [] (the page still browses what we have locally). */
export async function browseAniList(type: "anime" | "manga", tags: readonly Tag[], fetchFn: typeof fetch = fetch): Promise<MediaResult[]> {
  if (!aniListCanBrowse(tags)) return [];
  try {
    const { url, init } = buildAniListBrowseRequest(type, tags);
    return convertAniListBrowse(type, await fetchJson(fetchFn, url, init, { label: "AniList" }));
  } catch {
    return [];
  }
}
