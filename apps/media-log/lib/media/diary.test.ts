import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { diaryDate, formatShortDate, groupDiaryByMonth, groupEntriesByDay, monthLabel } from "./diary";
import type { LogWithMedia } from "./types";

// Times are at noon UTC on purpose: noon UTC is the same calendar day in every
// time zone from UTC-11 to UTC+11, so these tests pass on any computer.
function log(id: string, createdAt: string, finishedAt: string | null = null): LogWithMedia {
  return {
    id,
    user_id: "user-1",
    media_item_id: `item-${id}`,
    status: "completed",
    rating: null,
    progress: null,
    progress_unit: null,
    review_text: null,
    started_at: null,
    finished_at: finishedAt,
    rewatch: false,
    created_at: createdAt,
    media: {
      id: `item-${id}`,
      type: "movie",
      source: "tmdb",
      source_id: id,
      title: id,
      year: null,
      cover_url: null,
      creators: [],
      total_units: null,
      genres: [],
      cached_at: createdAt,
    },
  };
}

describe("diaryDate", () => {
  it("uses the finished date when there is one", () => {
    expect(diaryDate(log("a", "2026-11-05T12:00:00.000Z", "2026-10-31"))).toBe("2026-10-31");
  });

  it("otherwise uses the day it was logged", () => {
    expect(diaryDate(log("a", "2026-11-05T12:00:00.000Z"))).toBe("2026-11-05");
  });
});

describe("monthLabel", () => {
  it("names the month in words", () => {
    expect(monthLabel("2026-11")).toBe("November 2026");
    expect(monthLabel("2025-01")).toBe("January 2025");
    expect(monthLabel("2024-12")).toBe("December 2024");
  });
});

describe("formatShortDate", () => {
  it("writes a date the short way, without a leading zero", () => {
    expect(formatShortDate("2026-11-04")).toBe("Nov 4, 2026");
    expect(formatShortDate("2025-05-31")).toBe("May 31, 2025");
  });
});

describe("groupDiaryByMonth", () => {
  it("is empty with no logs", () => {
    expect(groupDiaryByMonth([])).toEqual([]);
  });

  it("groups by month, newest month and newest day first", () => {
    const months = groupDiaryByMonth([
      log("oct-3", "2026-10-03T12:00:00.000Z"),
      log("nov-5", "2026-11-05T12:00:00.000Z"),
      log("oct-20", "2026-10-20T12:00:00.000Z"),
      log("nov-1", "2026-11-01T12:00:00.000Z"),
      log("dec-2025", "2025-12-24T12:00:00.000Z"),
    ]);

    expect(months.map((m) => m.label)).toEqual(["November 2026", "October 2026", "December 2025"]);
    expect(months.map((m) => m.entries.map((e) => e.log.id))).toEqual([["nov-5", "nov-1"], ["oct-20", "oct-3"], ["dec-2025"]]);
    expect(months[0].key).toBe("2026-11");
    expect(months[0].entries[0]).toMatchObject({ date: "2026-11-05", day: 5 });
  });

  it("files a log under the day you finished it, even if you logged it later", () => {
    // Logged in November, but you said you watched it on October 31.
    const months = groupDiaryByMonth([
      log("logged-late", "2026-11-05T12:00:00.000Z", "2026-10-31"),
      log("today", "2026-11-04T12:00:00.000Z"),
    ]);
    expect(months.map((m) => [m.key, m.entries.map((e) => e.log.id)])).toEqual([
      ["2026-11", ["today"]],
      ["2026-10", ["logged-late"]],
    ]);
  });

  it("puts the most recently logged first when two are on the same day", () => {
    const months = groupDiaryByMonth([
      log("morning", "2026-11-05T10:00:00.000Z"),
      log("afternoon", "2026-11-05T14:00:00.000Z"),
    ]);
    expect(months[0].entries.map((e) => e.log.id)).toEqual(["afternoon", "morning"]);
  });

  it("keeps every log, so a rewatch is its own entry", () => {
    const first = log("first", "2026-09-01T12:00:00.000Z");
    const rewatch = { ...log("rewatch", "2026-11-02T12:00:00.000Z"), media_item_id: first.media_item_id, rewatch: true };
    const months = groupDiaryByMonth([rewatch, first]);
    expect(months.flatMap((m) => m.entries).map((e) => e.log.id)).toEqual(["rewatch", "first"]);
  });
});

describe("groupEntriesByDay", () => {
  it("puts the logs of the same day together, newest day first", () => {
    const [month] = groupDiaryByMonth([
      log("fifth-a", "2026-11-05T10:00:00.000Z"),
      log("second", "2026-11-02T12:00:00.000Z"),
      log("fifth-b", "2026-11-05T14:00:00.000Z"),
    ]);
    const days = groupEntriesByDay(month.entries);
    expect(days.map((d) => [d.day, d.entries.map((e) => e.log.id)])).toEqual([
      [5, ["fifth-b", "fifth-a"]],
      [2, ["second"]],
    ]);
  });

  it("gives nothing for an empty month", () => {
    expect(groupEntriesByDay([])).toEqual([]);
  });
});

// Edge cases found in the Dec 2026 bug hunt: the owner lives in Montreal
// (America/Toronto), so these tests switch the clock's time zone to it.
// Node reads process.env.TZ again when it changes, so this works inside a test file.
describe("diary dates in Montreal's time zone", () => {
  let savedTz: string | undefined;
  beforeAll(() => {
    savedTz = process.env.TZ;
    process.env.TZ = "America/Toronto";
  });
  afterAll(() => {
    if (savedTz === undefined) delete process.env.TZ;
    else process.env.TZ = savedTz;
  });

  it("an evening log is filed on that evening's day, not the next UTC day", () => {
    // 9:30 pm in Montreal on Nov 4 = 02:30 UTC on Nov 5.
    expect(diaryDate(log("a", "2026-11-05T02:30:00.000Z"))).toBe("2026-11-04");
  });

  it("New Year's Eve at 11 pm stays in the old year and the old month", () => {
    const months = groupDiaryByMonth([log("nye", "2027-01-01T04:00:00.000Z"), log("jan", "2027-01-01T06:00:00.000Z")]);
    expect(months.map((m) => [m.key, m.entries.map((e) => e.log.id)])).toEqual([
      ["2027-01", ["jan"]],
      ["2026-12", ["nye"]],
    ]);
  });

  it("the night the clocks go back (Nov 1, 2026) still has one calendar day", () => {
    // 1:30 am happens twice that night: 05:30 UTC (summer time) and 06:30 UTC (winter time).
    const days = groupEntriesByDay(groupDiaryByMonth([log("first", "2026-11-01T05:30:00.000Z"), log("second", "2026-11-01T06:30:00.000Z")])[0].entries);
    expect(days).toHaveLength(1);
    expect(days[0].date).toBe("2026-11-01");
    expect(days[0].entries.map((e) => e.log.id)).toEqual(["second", "first"]); // most recently logged first
  });

  it("a finished date never moves, whatever the time zone", () => {
    expect(diaryDate(log("a", "2026-03-01T03:00:00.000Z", "2026-03-01"))).toBe("2026-03-01");
  });
});

describe("diary edge cases", () => {
  it("files a leap day under February", () => {
    const [month] = groupDiaryByMonth([log("leap", "2028-03-01T12:00:00.000Z", "2028-02-29")]);
    expect(month).toMatchObject({ key: "2028-02", label: "February 2028" });
    expect(month.entries[0].day).toBe(29);
    expect(formatShortDate("2028-02-29")).toBe("Feb 29, 2028");
  });

  it("keeps the input order for two logs with the same day and the same time (stable sort)", () => {
    const same = "2026-05-05T12:00:00.000Z";
    const months = groupDiaryByMonth([log("x", same), log("y", same)]);
    expect(months[0].entries.map((e) => e.log.id)).toEqual(["x", "y"]);
  });

  it("does not change the list it was given", () => {
    const logs = [log("old", "2026-01-01T12:00:00.000Z"), log("new", "2026-06-01T12:00:00.000Z")];
    groupDiaryByMonth(logs);
    expect(logs.map((l) => l.id)).toEqual(["old", "new"]);
  });
});

// Bug hunt 3 (Dec 2026): a year of use. No bug found; this pins the order at size.
describe("groupDiaryByMonth with 5,000 logs", () => {
  it("puts every log in its month, newest month first, newest day first, whatever order they came in", () => {
    const logs: LogWithMedia[] = [];
    for (let i = 0; i < 5000; i++) {
      const j = (i * 7919) % 5000; // a scrambled order that still uses every number once
      const day = new Date(Date.UTC(2026, 0, 1 + (j % 365))).toISOString().slice(0, 10);
      logs.push(log(`t${j}`, `${day}T12:00:00.000Z`, day));
    }
    const months = groupDiaryByMonth(logs);
    expect(months).toHaveLength(12);
    expect(months[0].key).toBe("2026-12");
    expect(months.reduce((sum, m) => sum + m.entries.length, 0)).toBe(5000);
    const dates = months.flatMap((m) => m.entries.map((e) => e.date));
    expect(dates.every((date, i) => i === 0 || dates[i - 1] >= date)).toBe(true);
  });
});
