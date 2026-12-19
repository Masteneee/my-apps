import { describe, expect, it } from "vitest";
import type { CheckinDay } from "./checkin/types";
import { bounceBack, bounceSentence, patternStart, weekdayPattern, weekdaySentence } from "./patterns";

// 2026-11-05 is a Thursday.
const TODAY = "2026-11-05";
const day = (date: string, mood: number | null): CheckinDay => ({ date, mood });

describe("patternStart", () => {
  it("covers 8 weeks including today", () => {
    expect(patternStart(TODAY)).toBe("2026-09-11");
  });
});

describe("weekdayPattern", () => {
  // Three Mondays at 2, three Fridays at 5, three Wednesdays at 3.
  const days = [
    day("2026-10-19", 2), day("2026-10-26", 2), day("2026-11-02", 2), // Mondays
    day("2026-10-23", 5), day("2026-10-30", 5), day("2026-10-16", 5), // Fridays
    day("2026-10-21", 3), day("2026-10-28", 3), day("2026-11-04", 3), // Wednesdays
  ];

  it("finds the highest and lowest weekday", () => {
    const p = weekdayPattern(days, TODAY);
    expect(p.high?.name).toBe("Friday");
    expect(p.low?.name).toBe("Monday");
    expect(p.weekdays[0]).toEqual({ name: "Monday", days: 3, average: 2 });
    expect(weekdaySentence(p)).toBe("Your mood tends to be highest on Fridays and lowest on Mondays.");
  });

  it("gives no average to a weekday with fewer than 3 days", () => {
    const p = weekdayPattern([day("2026-11-03", 5), day("2026-10-27", 5)], TODAY);
    expect(p.weekdays[1]).toEqual({ name: "Tuesday", days: 2, average: null });
    expect(p.high).toBeNull();
  });

  it("says nothing stands out when the gap is small", () => {
    const flat = days.map((d) => ({ ...d, mood: 3 }));
    const p = weekdayPattern(flat, TODAY);
    expect(p.high).toBeNull();
    expect(weekdaySentence(p)).toMatch(/No day of the week stands out/);
  });

  it("ignores days without a mood, future days and days too long ago", () => {
    const p = weekdayPattern(
      [...days, day("2026-11-09", 1), day("2026-11-03", null), day("2026-08-03", 1)],
      TODAY,
    );
    expect(p.weekdays[0].average).toBe(2); // the old Monday at 1 is left out
  });
});

describe("bounceBack", () => {
  it("counts low days whose next day was higher", () => {
    const b = bounceBack(
      [
        day("2026-10-01", 1), day("2026-10-02", 3), // better
        day("2026-10-10", 2), day("2026-10-11", 4), // better
        day("2026-10-20", 2), day("2026-10-21", 2), // same
        day("2026-10-30", 1), // no next day: doesn't count
      ],
      TODAY,
    );
    // Oct 21 is itself low with no Oct 22 mood, so it doesn't count either.
    expect(b).toEqual({ lowDays: 3, betterNextDay: 2, enough: true });
    expect(bounceSentence(b)).toBe("After a low day, the next day was better 2 of 3 times.");
  });

  it("stays quiet with too few low days", () => {
    const b = bounceBack([day("2026-10-01", 1), day("2026-10-02", 3)], TODAY);
    expect(b.enough).toBe(false);
    expect(bounceSentence(b)).toBe("");
  });
});

describe("bug hunt (Dec 2026): the 0.3 line in weekday patterns", () => {
  it("a weekday exactly 0.3 above the lowest one stands out", () => {
    // 8 weeks back from Sunday 2026-11-29. Mondays: 4,4,4,4,3 (3.8). Tuesdays and
    // Wednesdays: 4,3,4,3 (3.5). 3.8 - 3.5 is 0.2999999999999998 in a computer.
    const today = "2026-11-29";
    const mondays = ["2026-10-12", "2026-10-19", "2026-10-26", "2026-11-02", "2026-11-09"];
    const tuesdays = ["2026-10-13", "2026-10-20", "2026-10-27", "2026-11-03"];
    const wednesdays = ["2026-10-14", "2026-10-21", "2026-10-28", "2026-11-04"];
    const days = [
      ...mondays.map((d, i) => day(d, i === 4 ? 3 : 4)),
      ...tuesdays.map((d, i) => day(d, i % 2 === 0 ? 4 : 3)),
      ...wednesdays.map((d, i) => day(d, i % 2 === 0 ? 4 : 3)),
    ];
    const pattern = weekdayPattern(days, today);
    expect(pattern.high?.name).toBe("Monday");
    expect(pattern.low).not.toBeNull();
  });
});
