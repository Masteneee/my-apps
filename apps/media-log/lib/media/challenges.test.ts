import { describe, expect, it } from "vitest";
import type { LogWithMedia, MediaType } from "./types";
import { CHALLENGES_MAX, challengeProgress, challengeSentence, cleanChallenges } from "./challenges";

let count = 0;
function log(item: string, type: MediaType, day: string, status: LogWithMedia["status"] = "completed"): LogWithMedia {
  count += 1;
  return {
    id: `log-${count}`,
    user_id: "me",
    media_item_id: `item-${item}`,
    status,
    rating: null,
    progress: null,
    progress_unit: null,
    review_text: null,
    started_at: null,
    finished_at: day,
    rewatch: false,
    created_at: `${day}T12:00:00.000Z`,
    media: { id: `item-${item}`, type, source: "tmdb", source_id: item, title: item, year: null, cover_url: null, creators: [], total_units: null, genres: [], cached_at: `${day}T12:00:00.000Z` },
  };
}

describe("challengeProgress", () => {
  const logs = [
    log("A", "movie", "2026-02-01"),
    log("A", "movie", "2026-05-01"), // rewatch: still one title
    log("B", "movie", "2026-06-01"),
    log("C", "movie", "2026-06-02", "in_progress"), // not finished
    log("D", "movie", "2025-12-31"), // last year
    log("E", "book", "2026-03-03"),
  ];

  it("counts different finished titles of that type in that year", () => {
    const p = challengeProgress(logs, { kind: "movie", goal: 4, year: 2026 }, "2026-07-02");
    expect(p.done).toBe(2);
    expect(p.left).toBe(2);
    expect(p.percent).toBe(50);
    // July 2 is day 183 of 365, so an even pace is floor(4 * 183/365) = 2.
    expect(p.expected).toBe(2);
  });

  it("'any' counts every type, and the bar stops at 100%", () => {
    const p = challengeProgress(logs, { kind: "any", goal: 2, year: 2026 }, "2026-07-02");
    expect(p.done).toBe(3);
    expect(p.percent).toBe(100);
    expect(p.left).toBe(0);
  });

  it("a past year expects the whole goal", () => {
    expect(challengeProgress(logs, { kind: "movie", goal: 10, year: 2025 }, "2026-07-02").expected).toBe(10);
  });
});

describe("challengeSentence", () => {
  it("is calm about every case", () => {
    expect(challengeSentence({ done: 5, percent: 100, left: 0, expected: 5 })).toBe("Done. Anything more is a bonus.");
    expect(challengeSentence({ done: 3, percent: 50, left: 3, expected: 3 })).toBe("3 to go, and you're on pace.");
    expect(challengeSentence({ done: 1, percent: 20, left: 4, expected: 3 })).toBe("4 to go, 2 behind an even pace.");
  });
});

describe("cleanChallenges", () => {
  it("keeps good ones and drops broken or duplicate ones", () => {
    const raw = [
      { kind: "movie", goal: 52, year: 2026 },
      { kind: "movie", goal: 10, year: 2026 }, // same kind and year
      { kind: "podcast", goal: 3, year: 2026 }, // unknown kind
      { kind: "book", goal: 0, year: 2026 }, // goal too small
      { kind: "book", goal: 2.5, year: 2026 }, // not a whole number
      null,
      { kind: "any", goal: 100, year: 2026 },
    ];
    expect(cleanChallenges(raw)).toEqual([
      { kind: "movie", goal: 52, year: 2026 },
      { kind: "any", goal: 100, year: 2026 },
    ]);
    expect(cleanChallenges("nope")).toEqual([]);
  });
});

// Bug hunt 3 (Dec 2026): the limit of 5 counted challenges of EVERY year.
// Someone with 5 challenges in 2026 opened the card on January 1, 2027: no
// form to add one (the list was "full"), and no way to remove the old ones
// (the card only shows this year's). They were stuck for good.
describe("challenges across the new year", () => {
  const lastYear = ["movie", "series", "anime", "book", "any"].map((kind) => ({ kind, goal: 10, year: 2026 }));

  it("the limit is per year: last year's full list doesn't block this year's", () => {
    expect(lastYear).toHaveLength(CHALLENGES_MAX);
    const kept = cleanChallenges([...lastYear, { kind: "movie", goal: 52, year: 2027 }]);
    expect(kept).toHaveLength(CHALLENGES_MAX + 1);
    expect(kept.at(-1)).toEqual({ kind: "movie", goal: 52, year: 2027 });
  });

  it("still stops at the limit inside one year", () => {
    const sixth = { kind: "game", goal: 3, year: 2026 };
    expect(cleanChallenges([...lastYear, sixth])).toEqual(cleanChallenges(lastYear));
  });

  it("a new year starts at 0 done, and on Jan 1 expects almost nothing yet", () => {
    const logs = [log("Z", "movie", "2026-12-31")];
    const p = challengeProgress(logs, { kind: "movie", goal: 52, year: 2027 }, "2027-01-01");
    expect(p).toEqual({ done: 0, percent: 0, left: 52, expected: 0 });
  });
});
