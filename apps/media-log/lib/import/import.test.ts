import { describe, expect, it } from "vitest";
import aniListSample from "../sources/samples/anilist-search.json";
import type { LogWithMedia, MediaResult } from "../media/types";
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
    const inputs = demoAniListImport(aniListSample).map(toLogInput);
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
