// AniList import: type your AniList username, get your anime and manga lists
// (status, score, progress, dates). AniList's lists are public and need no key.
//
// Tachiyomi / Mihon have no online account, but Mihon can send your reading
// progress to AniList (open a manga > Tracking > AniList). After that, this
// import brings your Mihon library in too.
//
// The query asks for MediaListCollection: every list (Watching, Completed,
// Planning...) of one user, for one type (ANIME or MANGA). Tested in anilist.test.ts.

import { aniListMediaToMediaResult, ANILIST_API_URL, looksLikeMedia, MEDIA_FIELDS, type AniListMedia } from "../sources/anilist";
import { fetchJson, SourceError } from "../sources/shared";
import type { LogStatus } from "../media/types";
import { isValidDate } from "../media/validation";
import { toStars, type ImportEntry } from "./plan";

/** AniList's list statuses -> ours. REPEATING = watching it again: in progress, and a rewatch. */
export const ANILIST_STATUS: Record<string, LogStatus> = {
  CURRENT: "in_progress",
  REPEATING: "in_progress",
  COMPLETED: "completed",
  PLANNING: "planned",
  DROPPED: "dropped",
  PAUSED: "paused",
};

export type AniListListEntry = {
  status: string | null;
  score: number | null; // asked as POINT_100, whatever the user's own setting is
  progress: number | null;
  repeat: number | null; // how many times they rewatched/reread it
  completedAt: { year: number | null; month: number | null; day: number | null } | null;
  media: AniListMedia | null;
};

/** AniList usernames: letters, digits and underscores, 2 to 20 long. */
export function cleanAniListUsername(text: string): string | null {
  // People paste their name in many forms: "@leo", "leo", or their profile link
  // "https://anilist.co/user/leo/animelist". Each replace peels one layer: the @, the
  // start of the link, then anything after the next "/". What's left is checked below.
  const name = text.trim().replace(/^@/, "").replace(/^https?:\/\/anilist\.co\/user\//i, "").replace(/\/.*$/, "");
  return /^[A-Za-z0-9_]{2,20}$/.test(name) ? name : null;
}

export function buildAniListImportRequest(userName: string, type: "ANIME" | "MANGA"): { url: string; init: RequestInit } {
  const query = `query ($userName: String, $type: MediaType) {
  MediaListCollection(userName: $userName, type: $type) {
    lists { entries { status score(format: POINT_100) progress repeat completedAt { year month day } media { ...mediaFields } } }
  }
}
${MEDIA_FIELDS}`;
  return {
    url: ANILIST_API_URL,
    init: {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      // The username is a VARIABLE, never glued into the query (same as search).
      body: JSON.stringify({ query, variables: { userName, type } }),
    },
  };
}

/** {2024, 3, 9} -> "2024-03-09". Only full, real dates (a finished date needs a day; Feb 29 2023 doesn't exist). */
export function isoFromParts(date: AniListListEntry["completedAt"]): string | null {
  if (!date?.year || !date.month || !date.day) return null;
  const iso = `${date.year}-${String(date.month).padStart(2, "0")}-${String(date.day).padStart(2, "0")}`;
  return isValidDate(iso) ? iso : null;
}

/** One AniList answer -> ImportEntries. Adult titles and light novels (books) are left out. */
export function convertAniListImport(json: unknown): ImportEntry[] {
  // "| null" in the types: AniList's answer can hold a null list or entry, and TypeScript then makes us check.
  const lists = (json as { data?: { MediaListCollection?: { lists?: ({ entries?: (AniListListEntry | null)[] | null } | null)[] } | null } } | null)
    ?.data?.MediaListCollection?.lists;
  if (!Array.isArray(lists)) return [];
  const entries: ImportEntry[] = [];
  for (const list of lists) {
    // "?." and "?? []": one broken list or entry (null) is skipped instead of crashing the whole import.
    for (const entry of list?.entries ?? []) {
      if (!entry) continue;
      const media = entry.media;
      // Object.hasOwn: "constructor" or "toString" would otherwise find Object's own function.
      const status = entry.status && Object.hasOwn(ANILIST_STATUS, entry.status) ? ANILIST_STATUS[entry.status] : undefined;
      // looksLikeMedia: the same check as the search (an id, a type and a title object).
      if (!looksLikeMedia(media) || !status) continue;
      if (media.isAdult || media.format === "NOVEL") continue;
      entries.push({
        media: aniListMediaToMediaResult(media),
        status,
        rating: toStars(entry.score, 100),
        progress: entry.progress ?? null,
        finishedAt: isoFromParts(entry.completedAt),
        rewatch: entry.status === "REPEATING" || (entry.repeat ?? 0) > 0,
      });
    }
  }
  return entries;
}

/** Both lists (anime and manga), at the same time. Throws a friendly SourceError. */
export async function fetchAniListImport(userName: string, fetchFn: typeof fetch = fetch): Promise<ImportEntry[]> {
  const answers = await Promise.all(
    (["ANIME", "MANGA"] as const).map(async (type) => {
      const { url, init } = buildAniListImportRequest(userName, type);
      try {
        return await fetchJson(fetchFn, url, init, { label: "AniList" });
      } catch (err) {
        // AniList answers 404 for a username that doesn't exist.
        if (err instanceof SourceError && err.message.includes("error 404")) {
          throw new SourceError(`AniList has no user called "${userName}". Check the spelling.`, "server");
        }
        throw err;
      }
    }),
  );
  return answers.flatMap(convertAniListImport);
}

/**
 * DEMO: a made-up AniList list built from the saved samples, so the import
 * page can be tried with no internet ("Try a demo list"). Clearly labeled on the page.
 */
export function demoAniListImport(sampleJson: unknown): ImportEntry[] {
  const data = (sampleJson as { data?: { anime?: { media?: AniListMedia[] }; manga?: { media?: AniListMedia[] } } }).data;
  const media = [...(data?.anime?.media ?? []), ...(data?.manga?.media ?? [])].filter((m) => !m.isAdult && m.format !== "NOVEL");
  // A fixed pattern of statuses and scores, so the demo always looks the same.
  const pattern: Pick<AniListListEntry, "status" | "score" | "progress">[] = [
    { status: "COMPLETED", score: 90, progress: 9999 },
    { status: "CURRENT", score: 0, progress: 5 },
    { status: "PLANNING", score: 0, progress: 0 },
    { status: "COMPLETED", score: 75, progress: 9999 },
    { status: "DROPPED", score: 40, progress: 3 },
    { status: "PAUSED", score: 0, progress: 12 },
  ];
  return convertAniListImport({
    data: {
      MediaListCollection: {
        lists: [{ entries: media.map((m, i) => ({ ...pattern[i % pattern.length], repeat: 0, completedAt: null, media: m })) }],
      },
    },
  });
}
