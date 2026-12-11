import { describe, expect, it } from "vitest";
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
