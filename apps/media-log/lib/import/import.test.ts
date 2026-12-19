import { describe, expect, it } from "vitest";
import aniListSample from "../sources/samples/anilist-search.json";
import type { LogWithMedia, MediaResult } from "../media/types";
import type { AniListMedia } from "../sources/anilist";
import { validateLogInput } from "../media/validation";
import {
  ANILIST_STATUS,
  buildAniListImportRequest,
  cleanAniListUsername,
  convertAniListImport,
  demoAniListImport,
  fetchAniListImport,
  isoFromParts,
} from "./anilist";
import { cleanEntry, countLabel, planImport, toLogInput, toStars, type ImportEntry } from "./plan";

const media = (type: MediaResult["type"], id: string, totalUnits: number | null = null): MediaResult => ({
  type,
  source: type === "game" ? "igdb" : "anilist",
  sourceId: id,
  title: `Title ${id}`,
  originalTitle: null,
  year: 2020,
  coverUrl: null,
  creators: [],
  totalUnits,
  overview: null,
  genres: [],
});
const entry = (fields: Partial<ImportEntry> & { media: MediaResult }): ImportEntry => ({
  status: "completed",
  rating: null,
  progress: null,
  finishedAt: null,
  rewatch: false,
  ...fields,
});

describe("toStars", () => {
  it("turns any score into half stars, and 0 into 'not rated'", () => {
    expect(toStars(100, 100)).toBe(5);
    expect(toStars(87, 100)).toBe(4.5);
    expect(toStars(80, 100)).toBe(4);
    expect(toStars(3, 100)).toBe(0.5); // never below half a star
    expect(toStars(0, 100)).toBeNull();
    expect(toStars(null, 100)).toBeNull();
    expect(toStars(7, 10)).toBe(3.5);
  });
});

describe("cleanEntry / toLogInput", () => {
  it("fixes values our rules would refuse", () => {
    const planned = cleanEntry(entry({ media: media("anime", "1", 12), status: "planned", rating: 4, progress: 3 }));
    expect(planned.rating).toBeNull();
    expect(planned.progress).toBeNull();
    expect(cleanEntry(entry({ media: media("anime", "1", 12), progress: 9999 })).progress).toBe(12);
    expect(cleanEntry(entry({ media: media("game", "2"), progress: 31.57 })).progress).toBe(31.6);
    expect(cleanEntry(entry({ media: media("anime", "1"), status: "dropped", finishedAt: "2024-01-01", rewatch: true })))
      .toMatchObject({ finishedAt: null, rewatch: false });
  });

  it("always produces something the Log form's checks accept", () => {
    const inputs = demoAniListImport(aniListSample).map((e) => toLogInput(e, "2026-12-01")); // an arrow, so map's index never lands in `today`
    expect(inputs.length).toBeGreaterThan(5);
    for (const input of inputs) expect(validateLogInput(input, "2026-12-01").ok).toBe(true);
  });
});

describe("planImport", () => {
  it("skips what you already logged and duplicates inside the import", () => {
    const a = entry({ media: media("anime", "1") });
    const b = entry({ media: media("manga", "2") });
    const mine = [{ media: { type: "anime", source: "anilist", source_id: "1" } }] as unknown as LogWithMedia[];
    const plan = planImport([a, b, b], mine);
    expect(plan.toAdd).toEqual([b]);
    expect(plan.alreadyLogged).toEqual([a]);
    expect(countLabel([a, b, b])).toBe("1 anime, 2 manga");
    expect(countLabel([])).toBe("nothing");
  });
});

describe("AniList import", () => {
  it("accepts usernames and profile links, refuses anything else", () => {
    expect(cleanAniListUsername("  @Mastene_01 ")).toBe("Mastene_01");
    expect(cleanAniListUsername("https://anilist.co/user/Mastene/animelist")).toBe("Mastene");
    expect(cleanAniListUsername("a")).toBeNull();
    expect(cleanAniListUsername('x"){ evil }')).toBeNull();
  });

  it("sends the username as a variable, never inside the query", () => {
    const { init } = buildAniListImportRequest("Mastene", "MANGA");
    const body = JSON.parse(init.body as string);
    expect(body.variables).toEqual({ userName: "Mastene", type: "MANGA" });
    expect(body.query).not.toContain("Mastene");
    expect(body.query).toContain("score(format: POINT_100)");
  });

  it("converts lists: statuses, scores, rewatches, dates; skips adult and novels", () => {
    const base = { id: 1, type: "ANIME", format: "TV", title: { romaji: "A", english: null, native: null }, synonyms: [], startDate: { year: 2020, month: null, day: null }, coverImage: null, episodes: 12, chapters: null, volumes: null, description: null, isAdult: false, studios: null, staff: null };
    const entries = convertAniListImport({
      data: {
        MediaListCollection: {
          lists: [
            {
              entries: [
                { status: "COMPLETED", score: 90, progress: 12, repeat: 1, completedAt: { year: 2024, month: 3, day: 9 }, media: base },
                { status: "REPEATING", score: 0, progress: 4, repeat: 0, completedAt: null, media: { ...base, id: 2 } },
                { status: "CURRENT", score: 50, progress: 1, repeat: 0, completedAt: null, media: { ...base, id: 3, isAdult: true } },
                { status: "CURRENT", score: 50, progress: 1, repeat: 0, completedAt: null, media: { ...base, id: 4, type: "MANGA", format: "NOVEL" } },
                { status: "WEIRD", score: 50, progress: 1, repeat: 0, completedAt: null, media: { ...base, id: 5 } },
              ],
            },
          ],
        },
      },
    });
    expect(entries.map((e) => [e.media.sourceId, e.status, e.rating, e.rewatch, e.finishedAt])).toEqual([
      ["1", "completed", 4.5, true, "2024-03-09"],
      ["2", "in_progress", null, true, null],
    ]);
    expect(ANILIST_STATUS.PLANNING).toBe("planned");
    expect(isoFromParts({ year: 2024, month: 3, day: null })).toBeNull();
    expect(convertAniListImport({ data: { MediaListCollection: null } })).toEqual([]);
  });

  it("says plainly when the username doesn't exist", async () => {
    const notFound = (() => Promise.resolve(new Response("{}", { status: 404 }))) as unknown as typeof fetch;
    await expect(fetchAniListImport("nobody_here", notFound)).rejects.toThrow('AniList has no user called "nobody_here"');
  });
});

// Edge cases found in the Dec 2026 bug hunt.
describe("import edge cases", () => {
  it("drops a game played only a couple of minutes (0.0 hours after rounding), like any 0 progress", () => {
    // Steam: 2 minutes = 0.033 h, which rounds to 0.0. Our own rule says 0 = no progress.
    expect(cleanEntry(entry({ media: media("game", "2"), status: "paused", progress: 2 / 60 })).progress).toBeNull();
    // 3 minutes = 0.05 h rounds up to 0.1: kept.
    expect(cleanEntry(entry({ media: media("game", "2"), status: "paused", progress: 3 / 60 })).progress).toBe(0.1);
  });

  it("drops a progress that is not a number instead of failing the save", () => {
    const clean = cleanEntry(entry({ media: media("anime", "1", 12), status: "in_progress", progress: Number.NaN }));
    expect(clean.progress).toBeNull();
    expect(validateLogInput(toLogInput(entry({ media: media("anime", "1", 12), status: "in_progress", progress: Number.NaN })), "2026-12-01").ok).toBe(true);
  });

  it("drops a finished date that isn't a real day (Feb 30) instead of failing the save", () => {
    const bad = entry({ media: media("anime", "1", 12), finishedAt: "2024-02-30" });
    expect(cleanEntry(bad).finishedAt).toBeNull();
    expect(validateLogInput(toLogInput(bad), "2026-12-01").ok).toBe(true);
    // A real leap day is kept.
    expect(cleanEntry(entry({ media: media("anime", "1", 12), finishedAt: "2024-02-29" })).finishedAt).toBe("2024-02-29");
  });

  // Bug hunt 3 (Dec 2026): AniList lets you type any finish date (a typo like
  // 2062 happens), and a list kept in a time zone ahead of yours can say
  // "finished today" when it's still yesterday here. Our Log rules refuse a
  // future day, so that title failed to import.
  it("drops a finished date after today instead of failing the save", () => {
    const tomorrow = entry({ media: media("anime", "1", 12), finishedAt: "2026-12-02" });
    expect(cleanEntry(tomorrow, "2026-12-01").finishedAt).toBeNull();
    expect(validateLogInput(toLogInput(tomorrow, "2026-12-01"), "2026-12-01").ok).toBe(true);
    // Today itself is fine.
    expect(cleanEntry(entry({ media: media("anime", "1", 12), finishedAt: "2026-12-01" }), "2026-12-01").finishedAt).toBe("2026-12-01");
  });

  it("never gives progress to a movie, and keeps a dropped show's progress", () => {
    expect(cleanEntry(entry({ media: media("movie", "9"), progress: 1 })).progress).toBeNull();
    expect(cleanEntry(entry({ media: media("anime", "1", 24), status: "dropped", progress: 7 })).progress).toBe(7);
  });

  it("toStars: rounds to the nearest half star and never goes past 0.5..5", () => {
    expect(toStars(1, 100)).toBe(0.5); // a tiny score is still "rated"
    expect(toStars(150, 100)).toBe(5);
    expect(toStars(-20, 100)).toBeNull();
    expect(toStars(Number.NaN, 100)).toBeNull();
    expect(toStars(55, 100)).toBe(3); // 2.75 -> 3 (halves round up)
  });

  it("planImport: an empty import adds nothing, and the first copy of a duplicate wins", () => {
    expect(planImport([], [])).toEqual({ toAdd: [], alreadyLogged: [] });
    const first = entry({ media: media("anime", "1"), status: "completed" });
    const second = entry({ media: media("anime", "1"), status: "dropped" });
    expect(planImport([first, second], []).toAdd).toEqual([first]);
  });

  it("countLabel: knows albums too (no crash for a type it didn't list)", () => {
    const album = entry({ media: { ...media("movie", "1"), type: "album", source: "musicbrainz" } });
    expect(countLabel([album, album])).toBe("2 albums");
    expect(countLabel([album])).toBe("1 album");
  });
});

describe("AniList import edge cases", () => {
  const base = { id: 1, type: "ANIME", format: "TV", title: { romaji: "A", english: null, native: null }, synonyms: [], startDate: { year: 2020, month: null, day: null }, coverImage: null, episodes: 12, chapters: null, volumes: null, description: null, isAdult: false, studios: null, staff: null };

  it("skips a broken list or entry instead of crashing on the whole import", () => {
    const entries = convertAniListImport({
      data: {
        MediaListCollection: {
          lists: [null, { entries: null }, { entries: [null, { status: "COMPLETED", score: 80, progress: 12, repeat: 0, completedAt: null, media: base }] }],
        },
      },
    });
    expect(entries.map((e) => e.media.sourceId)).toEqual(["1"]);
  });

  it("gives nothing for odd answers", () => {
    expect(convertAniListImport(null)).toEqual([]);
    expect(convertAniListImport("oops")).toEqual([]);
    expect(convertAniListImport({ data: { MediaListCollection: { lists: "no" } } })).toEqual([]);
    expect(convertAniListImport({ errors: [{ message: "User not found" }], data: null })).toEqual([]);
  });

  it("isoFromParts pads months and days, and refuses a day that doesn't exist", () => {
    expect(isoFromParts({ year: 2024, month: 2, day: 29 })).toBe("2024-02-29");
    expect(isoFromParts({ year: 2023, month: 2, day: 29 })).toBeNull();
    expect(isoFromParts({ year: 2024, month: 13, day: 1 })).toBeNull();
    expect(isoFromParts(null)).toBeNull();
  });

  it("a planned entry with a score keeps no rating once cleaned", () => {
    const [planned] = convertAniListImport({
      data: { MediaListCollection: { lists: [{ entries: [{ status: "PLANNING", score: 70, progress: 0, repeat: 0, completedAt: null, media: base }] }] } },
    });
    expect(planned.status).toBe("planned");
    expect(toLogInput(planned)).toMatchObject({ rating: null, progress: null, finishedAt: null });
  });

  it("cleanAniListUsername: trailing slash, 20 characters max", () => {
    expect(cleanAniListUsername("https://anilist.co/user/Mastene/")).toBe("Mastene");
    expect(cleanAniListUsername("a".repeat(20))).toBe("a".repeat(20));
    expect(cleanAniListUsername("a".repeat(21))).toBeNull();
    expect(cleanAniListUsername("")).toBeNull();
  });
});

// Bug hunt 4 (fuzzing, Dec 2026).
describe("AniList import: odd answers", () => {
  const anime = (aniListSample as { data: { anime: { media: AniListMedia[] } } }).data.anime.media[0];
  const answer = (entry: Record<string, unknown>) => ({ data: { MediaListCollection: { lists: [{ entries: [entry] }] } } });
  const base = { status: "COMPLETED", score: 80, progress: 3, repeat: 0, completedAt: null };

  it("skips a status that only exists on every object (constructor, toString)", () => {
    expect(convertAniListImport(answer({ ...base, status: "constructor", media: anime }))).toEqual([]);
    expect(convertAniListImport(answer({ ...base, status: "toString", media: anime }))).toEqual([]);
  });

  it("reads an entry whose studios, staff or tags hold null (AniList's schema allows it)", () => {
    const odd = { ...anime, studios: { nodes: [null, { name: "Wit Studio" }] }, staff: { edges: [null, { role: "Story", node: null }] }, tags: [null] };
    const [entry] = convertAniListImport(answer({ ...base, media: odd }));
    expect(entry.media.creators).toEqual(["Wit Studio"]);
  });

  it("skips an entry with no title object, like the search does, instead of failing the whole import", () => {
    const entries = convertAniListImport({
      data: { MediaListCollection: { lists: [{ entries: [{ ...base, media: { ...anime, title: null } }, { ...base, media: anime }] }] } },
    });
    expect(entries.map((e) => e.media.sourceId)).toEqual([String(anime.id)]);
  });
});
