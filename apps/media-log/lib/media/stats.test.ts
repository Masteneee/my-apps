import { describe, expect, it } from "vitest";
import { barPercent, busiestDay, diaryHeatmap, maxCount, ratingDistribution, recapYears, topTags, yearlyRecap } from "./stats";
import type { LogStatus, LogWithMedia, MediaType } from "./types";

// Times are at noon UTC on purpose (same calendar day in every time zone from
// UTC-11 to UTC+11), like diary.test.ts. Most logs below use finished_at, which
// is a plain day and never moves.
type LogOptions = {
  item: string;
  type?: MediaType;
  rating?: number | null;
  status?: LogStatus;
  genres?: string[];
  day?: string; // "YYYY-MM-DD", the finished day (diary day)
};

let count = 0;
function log({
  item,
  type = "movie",
  rating = null,
  status = "completed",
  genres = [],
  day = "2026-03-10",
}: LogOptions): LogWithMedia {
  count += 1;
  return {
    id: `log-${count}`,
    user_id: "me",
    media_item_id: `item-${item}`,
    status,
    rating,
    progress: null,
    progress_unit: null,
    review_text: null,
    started_at: null,
    finished_at: status === "completed" ? day : null,
    rewatch: false,
    created_at: `${day}T12:00:00.000Z`,
    media: {
      id: `item-${item}`,
      type,
      source: "tmdb",
      source_id: item,
      title: item,
      year: null,
      cover_url: null,
      creators: [],
      total_units: null,
      genres,
      cached_at: `${day}T12:00:00.000Z`,
    },
  };
}

describe("ratingDistribution", () => {
  it("counts each item once (its latest log) per half-star", () => {
    const result = ratingDistribution([
      log({ item: "a", rating: 5 }),
      log({ item: "b", rating: 4.5 }),
      log({ item: "c", rating: 5 }),
      log({ item: "a", rating: 1 }), // older log of "a": ignored
      log({ item: "d", rating: null }), // not rated
    ]);
    expect(result.buckets).toHaveLength(10);
    expect(result.buckets[0]).toEqual({ rating: 0.5, count: 0 });
    expect(result.buckets.find((b) => b.rating === 5)?.count).toBe(2);
    expect(result.buckets.find((b) => b.rating === 4.5)?.count).toBe(1);
    expect(result.buckets.find((b) => b.rating === 1)?.count).toBe(0);
    expect(result.rated).toBe(3);
    expect(result.average).toBeCloseTo(14.5 / 3);
  });

  it("has no average without ratings", () => {
    expect(ratingDistribution([log({ item: "a" })])).toMatchObject({ rated: 0, average: null });
  });
});

describe("maxCount and barPercent", () => {
  it("scales bars to the biggest one", () => {
    expect(maxCount([{ count: 1 }, { count: 4 }])).toBe(4);
    expect(maxCount([])).toBe(1); // never divide by 0
    expect(barPercent(3, 4)).toBe(75);
    expect(barPercent(4, 4)).toBe(100);
    expect(barPercent(0, 4)).toBe(0);
    expect(barPercent(1, 1000)).toBe(2); // a tiny count still shows
  });
});

describe("topTags", () => {
  it("counts shared tags across media, each item once, skipping 'planned'", () => {
    const tags = topTags([
      log({ item: "interstellar", genres: ["Science Fiction", "Drama"] }),
      log({ item: "planetes", type: "manga", genres: ["Sci-Fi", "Space", "Drama"] }),
      log({ item: "outer-wilds", type: "game", genres: ["science fiction", "Mystery"] }),
      log({ item: "interstellar", genres: ["Science Fiction", "Drama"] }), // a rewatch: same item
      log({ item: "dune", type: "book", status: "planned", genres: ["Science fiction"] }), // not seen yet
    ]);
    expect(tags).toEqual([
      { tag: "sci-fi", count: 3 },
      { tag: "drama", count: 2 },
      // Ties keep the shared tag order (most specific first).
      { tag: "space", count: 1 },
      { tag: "mystery", count: 1 },
    ]);
  });

  it("can be cut, and is empty without genres", () => {
    expect(topTags([log({ item: "a", genres: ["Drama", "Comedy"] })], 1)).toEqual([{ tag: "comedy", count: 1 }]);
    expect(topTags([log({ item: "a" })])).toEqual([]);
  });
});

describe("recapYears", () => {
  it("lists the years with diary entries, newest first", () => {
    expect(
      recapYears([
        log({ item: "a", day: "2025-02-01" }),
        log({ item: "b", day: "2026-01-01" }),
        log({ item: "c", day: "2025-12-31" }),
      ]),
    ).toEqual([2026, 2025]);
    expect(recapYears([])).toEqual([]);
  });
});

describe("yearlyRecap", () => {
  // Newest first, like getLogsForUser.
  const logs = [
    log({ item: "frieren", type: "anime", rating: 5, day: "2026-10-02", genres: ["Fantasy", "Adventure"] }),
    log({ item: "berserk", type: "manga", status: "in_progress", day: "2026-10-01", genres: ["Fantasy", "Horror"] }),
    log({ item: "hades", type: "game", rating: 4, day: "2026-03-20", genres: ["Action", "Fantasy"] }),
    log({ item: "arrival", rating: 4.5, day: "2026-03-15", genres: ["Science Fiction"] }),
    log({ item: "interstellar", rating: 5, day: "2026-03-01", genres: ["Science Fiction"] }),
    log({ item: "dune", type: "book", status: "planned", day: "2026-01-05", genres: ["Science fiction"] }),
    log({ item: "inception", rating: 5, day: "2025-12-31" }), // another year
  ];

  it("sums up one year", () => {
    const recap = yearlyRecap(logs, 2026);
    expect(recap.entries).toBe(6);
    expect(recap.finished).toBe(4);
    expect(recap.finishedByType).toEqual({ movie: 2, series: 0, anime: 1, manga: 0, book: 0, game: 1, album: 0 });
    expect(recap.rated).toBe(4);
    expect(recap.averageRating).toBeCloseTo(18.5 / 4);
    // 5★ ties: the more recent (Frieren, October) first.
    expect(recap.topRated.map((l) => l.media.title)).toEqual(["frieren", "interstellar", "arrival"]);
    expect(recap.topTag).toEqual({ tag: "fantasy", count: 3 });
    expect(recap.busiestMonth).toEqual({ label: "March 2026", count: 3 });
  });

  it("is empty for a year without entries", () => {
    const recap = yearlyRecap(logs, 2020);
    expect(recap).toMatchObject({
      entries: 0,
      finished: 0,
      rated: 0,
      averageRating: null,
      topTag: null,
      busiestMonth: null,
    });
    expect(recap.topRated).toEqual([]);
  });

  it("picks the earlier month when two months tie", () => {
    const recap = yearlyRecap([log({ item: "a", day: "2026-05-01" }), log({ item: "b", day: "2026-02-01" })], 2026);
    expect(recap.busiestMonth).toEqual({ label: "February 2026", count: 1 });
  });
});

describe("diaryHeatmap", () => {
  it("counts logs per diary day in Monday-first weeks", () => {
    // 2026-12-10 is a Thursday.
    const logs = [log({ item: "a", day: "2026-12-08" }), log({ item: "b", day: "2026-12-08" }), log({ item: "c", day: "2026-12-08" }), log({ item: "d", day: "2026-12-01" })];
    const grid = diaryHeatmap(logs, "2026-12-10", 2);
    expect(grid[0][0].date).toBe("2026-11-30");
    expect(grid[1][1]).toMatchObject({ date: "2026-12-08", count: 3, level: 3 });
    expect(grid[0][1]).toMatchObject({ date: "2026-12-01", count: 1, level: 1 });
    expect(grid[1][4].future).toBe(true);
    expect(busiestDay(grid)?.date).toBe("2026-12-08");
  });

  it("has no busiest day when nothing was logged", () => {
    expect(busiestDay(diaryHeatmap([], "2026-12-10", 1))).toBeNull();
  });
});

// Edge cases found in the Dec 2026 bug hunt.
describe("stats edge cases", () => {
  it("empty history: no years, an empty recap and an all-zero distribution", () => {
    expect(recapYears([])).toEqual([]);
    const dist = ratingDistribution([]);
    expect(dist.rated).toBe(0);
    expect(dist.average).toBeNull();
    expect(dist.buckets.every((b) => b.count === 0)).toBe(true);
    expect(topTags([])).toEqual([]);
    expect(maxCount([])).toBe(1);
  });

  it("barPercent: never more than 100, and 0 for a zero or negative count", () => {
    expect(barPercent(5, 5)).toBe(100);
    expect(barPercent(0, 5)).toBe(0);
    expect(barPercent(-1, 5)).toBe(0);
    expect(barPercent(1, 1000)).toBe(2); // a sliver
  });

  it("yearlyRecap: Dec 31 and Jan 1 land in their own years", () => {
    const logs = [log({ item: "eve", day: "2026-12-31" }), log({ item: "day", day: "2027-01-01" })];
    expect(recapYears(logs)).toEqual([2027, 2026]);
    expect(yearlyRecap(logs, 2026)).toMatchObject({ entries: 1, finished: 1, busiestMonth: { label: "December 2026", count: 1 } });
    expect(yearlyRecap(logs, 2027)).toMatchObject({ entries: 1, busiestMonth: { label: "January 2027", count: 1 } });
  });

  it("yearlyRecap: counts a rewatch as a second entry but the item once in the ratings", () => {
    const logs = [log({ item: "a", rating: 5, day: "2026-06-01" }), log({ item: "a", rating: 3, day: "2026-02-01" })];
    const recap = yearlyRecap(logs, 2026);
    expect(recap.entries).toBe(2);
    expect(recap.finished).toBe(2);
    expect(recap.rated).toBe(1);
    expect(recap.averageRating).toBe(5); // the latest log (newest first)
  });

  it("diaryHeatmap: today on a Sunday ends the last week, today on a Monday starts it", () => {
    // 2026-12-13 is a Sunday, 2026-12-14 a Monday.
    const sunday = diaryHeatmap([], "2026-12-13", 1);
    expect(sunday[0].map((d) => d.date)).toEqual(["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13"]);
    expect(sunday[0].some((d) => d.future)).toBe(false);
    const monday = diaryHeatmap([], "2026-12-14", 1);
    expect(monday[0][0].date).toBe("2026-12-14");
    expect(monday[0].filter((d) => d.future)).toHaveLength(6);
  });

  it("diaryHeatmap: crosses a leap day and a daylight-saving change without skipping or repeating a day", () => {
    // Feb 29, 2028 is a Tuesday; Mar 12, 2028 is when Montreal's clocks go forward.
    const grid = diaryHeatmap([log({ item: "leap", day: "2028-02-29" })], "2028-03-14", 4);
    const dates = grid.flat().map((d) => d.date);
    expect(new Set(dates).size).toBe(28);
    expect(dates).toContain("2028-02-29");
    expect(dates).toContain("2028-03-12");
    expect(grid.flat().find((d) => d.date === "2028-02-29")?.count).toBe(1);
  });

  it("heatLevel caps at 3 for a marathon day", () => {
    const logs = ["a", "b", "c", "d", "e"].map((item) => log({ item, day: "2026-12-08" }));
    expect(diaryHeatmap(logs, "2026-12-10", 1)[0][1]).toMatchObject({ count: 5, level: 3 });
  });
});

// Bug hunt 3 (Dec 2026): time passing and a year of use. No bug found; these pin the rules.
describe("diaryHeatmap across New Year", () => {
  it("on Jan 1 the last column holds Dec 28 to Jan 3, with the days after today marked future", () => {
    const grid = diaryHeatmap([log({ item: "Eve", day: "2026-12-31" }), log({ item: "NewYear", day: "2027-01-01" })], "2027-01-01", 2);
    const lastWeek = grid[1];
    expect(lastWeek.map((d) => d.date)).toEqual([
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
      "2027-01-03",
    ]);
    expect(lastWeek.map((d) => d.count)).toEqual([0, 0, 0, 1, 1, 0, 0]);
    expect(lastWeek.map((d) => d.future)).toEqual([false, false, false, false, false, true, true]);
  });

  it("an empty account draws an empty grid and has no busiest day", () => {
    const grid = diaryHeatmap([], "2026-12-19");
    expect(grid).toHaveLength(26);
    expect(grid.flat().every((d) => d.count === 0 && d.level === 0)).toBe(true);
    expect(busiestDay(grid)).toBeNull();
  });
});

describe("stats with 5,000 logs", () => {
  // 5,000 different titles over 2025 and 2026, in a scrambled order.
  const many: LogWithMedia[] = [];
  for (let i = 0; i < 5000; i++) {
    const j = (i * 7919) % 5000; // 7919 is prime, so j visits every number once, out of order
    const day = new Date(Date.UTC(2025, 0, 1 + (j % 730))).toISOString().slice(0, 10);
    many.push(log({ item: `t${j}`, day, rating: (j % 10) / 2 + 0.5 }));
  }

  it("every rating lands in a bucket, and the average is right", () => {
    const dist = ratingDistribution(many);
    expect(dist.rated).toBe(5000);
    expect(dist.buckets.reduce((sum, b) => sum + b.count, 0)).toBe(5000);
    expect(dist.buckets.every((b) => b.count === 500)).toBe(true);
    expect(dist.average).toBeCloseTo(2.75, 5);
  });

  it("the two years split the logs without losing any", () => {
    expect(recapYears(many)).toEqual([2026, 2025]);
    expect(yearlyRecap(many, 2025).entries + yearlyRecap(many, 2026).entries).toBe(5000);
  });
});
