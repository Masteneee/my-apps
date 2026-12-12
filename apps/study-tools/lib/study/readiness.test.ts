import { describe, expect, it } from "vitest";
import type { Review } from "./types";
import { reviewStreak, streakSentence, calendarSummary, examReadiness, readinessSentence, reviewCalendar, reviewLevel, sumCounts } from "./readiness";

const counts = (acquise: number, fragile: number, enCours: number, nouvelle: number) => ({
  acquise,
  fragile,
  "en-cours": enCours,
  nouvelle,
});

describe("examReadiness", () => {
  it("works out the share acquired and the pace to the exam", () => {
    const r = examReadiness(counts(62, 10, 18, 10), "2026-12-10", "2026-12-18");
    expect(r).toEqual({ total: 100, acquired: 62, percent: 62, left: 38, daysLeft: 8, perDay: 5 });
    expect(readinessSentence(r)).toBe("38 cartes à consolider, environ 5 par jour d'ici l'examen.");
  });

  it("never rounds up to 100 % with a card left", () => {
    expect(examReadiness(counts(199, 1, 0, 0), "2026-12-10", null).percent).toBe(99);
  });

  it("handles no exam, exam day, everything acquired and an empty course", () => {
    expect(readinessSentence(examReadiness(counts(1, 1, 0, 0), "2026-12-10", null))).toMatch(/Ajoute la date/);
    expect(readinessSentence(examReadiness(counts(1, 1, 0, 0), "2026-12-18", "2026-12-18"))).toMatch(/^Examen aujourd'hui/);
    expect(readinessSentence(examReadiness(counts(3, 0, 0, 0), "2026-12-10", "2026-12-18"))).toMatch(/Toutes tes cartes/);
    expect(readinessSentence(examReadiness(counts(0, 0, 0, 0), "2026-12-10", null))).toMatch(/Ajoute des cartes/);
  });

  it("adds decks together", () => {
    expect(sumCounts([counts(1, 2, 3, 4), counts(1, 1, 1, 1)])).toEqual(counts(2, 3, 4, 5));
  });
});

describe("reviewCalendar", () => {
  const review = (day: string, i: number): Review => ({ id: `${day}-${i}`, cardId: "c", grade: 3, reviewedAt: `${day}T15:00:00Z` });
  const dayOf = (iso: string) => iso.slice(0, 10);

  it("builds Monday-first weeks ending with this week", () => {
    // 2026-12-10 is a Thursday.
    const grid = reviewCalendar([], "2026-12-10", 2, dayOf);
    expect(grid).toHaveLength(2);
    expect(grid[0][0].date).toBe("2026-11-30"); // Monday of last week
    expect(grid[1][3]).toMatchObject({ date: "2026-12-10", future: false });
    expect(grid[1][4]).toMatchObject({ date: "2026-12-11", future: true });
  });

  it("counts answers per day and shades them", () => {
    const reviews = [...Array.from({ length: 12 }, (_, i) => review("2026-12-08", i)), review("2026-12-09", 0)];
    const grid = reviewCalendar(reviews, "2026-12-10", 1, dayOf);
    expect(grid[0][1]).toMatchObject({ count: 12, level: 2 });
    expect(grid[0][2]).toMatchObject({ count: 1, level: 1 });
    expect(calendarSummary(grid)).toBe("13 réponses sur 2 jours.");
  });

  it("has a level for each range", () => {
    expect([0, 1, 9, 10, 24, 25, 49, 50].map(reviewLevel)).toEqual([0, 1, 1, 2, 2, 3, 3, 4]);
  });
});

describe("reviewStreak", () => {
  const dayOf = (iso: string) => iso.slice(0, 10);
  const on = (...days: string[]): Review[] => days.map((d, i) => ({ id: `${i}`, cardId: "c", grade: 3, reviewedAt: `${d}T15:00:00Z` }));
  // 2026-12-10 is a Thursday; that week starts Monday Dec 7.

  it("counts days in a row up to today", () => {
    expect(reviewStreak(on("2026-12-08", "2026-12-09", "2026-12-10"), "2026-12-10", dayOf)).toEqual({
      days: 3,
      freeDayUsedThisWeek: false,
      studiedToday: true,
    });
  });

  it("doesn't break while today is still going", () => {
    expect(reviewStreak(on("2026-12-08", "2026-12-09"), "2026-12-10", dayOf).days).toBe(2);
  });

  it("forgives one missed day per week", () => {
    // Dec 8 missed (free day of this week), Dec 3 missed (free day of last week).
    const s = reviewStreak(on("2026-12-02", "2026-12-04", "2026-12-05", "2026-12-06", "2026-12-07", "2026-12-09", "2026-12-10"), "2026-12-10", dayOf);
    expect(s.days).toBe(9);
    expect(s.freeDayUsedThisWeek).toBe(true);
    expect(streakSentence(s)).toBe("Série de 9 jours. Ton jour de congé de la semaine est utilisé.");
  });

  it("stops at a second missed day in the same week", () => {
    expect(reviewStreak(on("2026-12-07", "2026-12-10"), "2026-12-10", dayOf).days).toBe(1);
  });

  it("is zero with nothing recent", () => {
    const s = reviewStreak(on("2026-11-01"), "2026-12-10", dayOf);
    expect(s.days).toBe(0);
    expect(streakSentence(s)).toBe("Une seule carte aujourd'hui lance ta série.");
  });
});

describe("examReadiness percent (review fix)", () => {
  it("shows 29 % for 29 cards out of 100, not 28 %", () => {
    // 29 / 100 * 100 is 28.999999999999996 in a computer, and Math.floor made it 28.
    expect(examReadiness(counts(29, 71, 0, 0), "2026-12-10", null).percent).toBe(29);
    expect(examReadiness(counts(57, 43, 0, 0), "2026-12-10", null).percent).toBe(57);
  });
});
