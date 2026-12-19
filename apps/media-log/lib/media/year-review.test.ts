import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { longestRun, shareLines, yearInReview } from "./year-review";
import type { LogStatus, LogWithMedia, MediaType } from "./types";

// Same little helper as stats.test.ts: a log on a given diary day.
type LogOptions = {
  item: string;
  type?: MediaType;
  rating?: number | null;
  status?: LogStatus;
  genres?: string[];
  day?: string;
  rewatch?: boolean;
};

let count = 0;
function log({ item, type = "movie", rating = null, status = "completed", genres = [], day = "2026-03-10", rewatch = false }: LogOptions): LogWithMedia {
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
    rewatch,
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

describe("longestRun", () => {
  it("finds the most days in a row, ignoring repeats and order", () => {
    expect(longestRun([])).toBe(0);
    expect(longestRun(["2026-01-05"])).toBe(1);
    expect(longestRun(["2026-01-07", "2026-01-05", "2026-01-06", "2026-01-06", "2026-01-20"])).toBe(3);
  });

  it("counts a run across the end of a month", () => {
    expect(longestRun(["2026-02-27", "2026-02-28", "2026-03-01", "2026-03-02"])).toBe(4);
  });

  it("counts a run across a daylight-saving change (Mar 8, 2026 in Toronto)", () => {
    expect(longestRun(["2026-03-07", "2026-03-08", "2026-03-09"])).toBe(3);
  });
});

describe("yearInReview", () => {
  // Newest first, like getLogsForUser.
  const logs = [
    log({ item: "last", type: "book", day: "2026-12-02" }),
    log({ item: "again", rewatch: true, day: "2026-06-11" }),
    log({ item: "dropped", status: "dropped", day: "2026-06-10" }),
    log({ item: "mid", rating: 4.5, day: "2026-06-09" }),
    log({ item: "first", rating: 3, day: "2026-01-04" }),
    log({ item: "old", day: "2025-12-31" }), // other year: ignored
  ];
  const review = yearInReview(logs, 2026);

  it("keeps everything the recap card had", () => {
    expect(review.entries).toBe(5);
    expect(review.finished).toBe(4);
  });

  it("picks the first and last finished titles of the year", () => {
    expect(review.firstFinished?.media.title).toBe("first");
    expect(review.lastFinished?.media.title).toBe("last");
  });

  it("counts rewatches, active days and the longest run", () => {
    expect(review.rewatches).toBe(1);
    expect(review.activeDays).toBe(5);
    expect(review.longestRun).toBe(3); // June 9, 10, 11
  });

  it("names the type you finished most", () => {
    expect(review.topType).toEqual({ type: "movie", count: 3 });
  });

  it("is empty but safe for a year with nothing logged", () => {
    const empty = yearInReview(logs, 2019);
    expect(empty.firstFinished).toBeNull();
    expect(empty.lastFinished).toBeNull();
    expect(empty.longestRun).toBe(0);
    expect(empty.topType).toBeNull();
    expect(shareLines(empty)).toEqual([]);
  });
});

describe("shareLines", () => {
  it("lists the strongest facts first and stops at the limit", () => {
    const review = yearInReview(
      [
        log({ item: "Dune", rating: 5, genres: ["Science Fiction"], day: "2026-04-02" }),
        log({ item: "Arrival", rating: 4, genres: ["Science Fiction"], day: "2026-04-01" }),
      ],
      2026,
    );
    const lines = shareLines(review);
    expect(lines[0]).toEqual({ big: "2", small: "titles finished" });
    expect(lines[1]).toEqual({ big: "Dune", small: "best rated, ★★★★★" });
    expect(lines.map((line) => line.small)).toContain("in a row, your longest run");
    expect(lines.length).toBeLessThanOrEqual(5);
    expect(shareLines(review, 2)).toHaveLength(2);
  });

  it("uses the singular for one title", () => {
    const review = yearInReview([log({ item: "Solo", day: "2026-05-05" })], 2026);
    expect(shareLines(review)[0]).toEqual({ big: "1", small: "title finished" });
  });
});

// Bug hunt 3 (Dec 2026): time passing. No bug found here; these pin the rules.
describe("yearInReview: New Year's Eve in Montreal", () => {
  let savedTz: string | undefined;
  beforeAll(() => {
    savedTz = process.env.TZ;
    process.env.TZ = "America/Toronto";
  });
  afterAll(() => {
    if (savedTz === undefined) delete process.env.TZ;
    else process.env.TZ = savedTz;
  });

  // Logged with no finished day, so the diary uses the moment it was logged.
  function loggedAt(item: string, createdAt: string): LogWithMedia {
    return { ...log({ item, status: "in_progress" }), created_at: createdAt };
  }

  it("a log at 10:30 pm on Dec 31 belongs to the old year, even though it's already Jan 1 in UTC", () => {
    const evening = loggedAt("Eve", "2027-01-01T03:30:00.000Z"); // Dec 31, 22:30 in Montreal
    const morning = loggedAt("Morning", "2027-01-01T15:00:00.000Z"); // Jan 1, 10:00
    const logs = [morning, evening];
    expect(yearInReview(logs, 2026).entries).toBe(1);
    expect(yearInReview(logs, 2027).entries).toBe(1);
    // Two days in a row, but in two different years: each year's run is 1.
    expect(yearInReview(logs, 2026).longestRun).toBe(1);
    expect(yearInReview(logs, 2027).busiestMonth).toEqual({ label: "January 2027", count: 1 });
  });

  it("a year with nothing in it gives zeros and nulls, never NaN", () => {
    const review = yearInReview([], 2027);
    expect(review).toMatchObject({ entries: 0, finished: 0, rated: 0, averageRating: null, longestRun: 0, activeDays: 0 });
    expect(review.firstFinished).toBeNull();
    expect(shareLines(review)).toEqual([]);
  });
});

describe("yearInReview: a busy year (5,000 logs)", () => {
  it("adds up, and finds the first and last finished of the year", () => {
    const logs: LogWithMedia[] = [];
    // Newest first, like getLogsForUser: day 364 down to day 0 of 2026, ~14 a day.
    for (let i = 4999; i >= 0; i--) {
      const date = new Date(Date.UTC(2026, 0, 1 + Math.floor(i / 13.7))).toISOString().slice(0, 10);
      logs.push(log({ item: `t${i}`, day: date, rating: (i % 10) / 2 + 0.5 }));
    }
    const review = yearInReview(logs, 2026);
    expect(review.entries).toBe(5000);
    expect(review.finished).toBe(5000);
    expect(review.activeDays).toBe(365);
    expect(review.longestRun).toBe(365);
    expect(review.firstFinished?.finished_at).toBe("2026-01-01");
    expect(review.lastFinished?.finished_at).toBe("2026-12-31");
    expect(review.averageRating).toBeCloseTo(2.75, 5);
  });
});
