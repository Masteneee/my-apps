import { describe, expect, it } from "vitest";
import { pixelYears, yearPixels } from "./year-pixels";

const days = [
  { date: "2025-12-31", mood: 2 },
  { date: "2026-01-01", mood: 4 },
  { date: "2026-02-28", mood: 5 },
  { date: "2026-03-10", mood: null }, // checked in, no mood: not a pixel
  { date: "2026-03-11", mood: 4 },
];

describe("yearPixels", () => {
  const grid = yearPixels(days, 2026, "2026-12-11");

  it("has 12 months of 31 rows each", () => {
    expect(grid.months).toHaveLength(12);
    expect(grid.months.every((m) => m.pixels.length === 31)).toBe(true);
    expect(grid.months[0].label).toBe("Jan");
  });

  it("leaves days that don't exist empty (Feb 29 to 31 in 2026, Apr 31)", () => {
    expect(grid.months[1].pixels.slice(28).map((p) => p.date)).toEqual([null, null, null]);
    expect(grid.months[3].pixels[30].date).toBeNull();
  });

  it("knows a leap year has a Feb 29", () => {
    expect(yearPixels([], 2028, "2028-01-01").months[1].pixels[28].date).toBe("2028-02-29");
  });

  it("puts each mood on its day and ignores other years", () => {
    expect(grid.months[0].pixels[0]).toEqual({ date: "2026-01-01", mood: 4, future: false });
    expect(grid.months[1].pixels[27].mood).toBe(5);
    expect(grid.months[2].pixels[9].mood).toBeNull();
    expect(grid.counts).toEqual({ 1: 0, 2: 0, 3: 0, 4: 2, 5: 1 });
    expect(grid.moodDays).toBe(3);
  });

  it("marks days after today as future", () => {
    expect(grid.months[11].pixels[10].future).toBe(false); // Dec 11 = today
    expect(grid.months[11].pixels[11].future).toBe(true);
  });
});

describe("pixelYears", () => {
  it("lists years with a mood, newest first, always with this year", () => {
    expect(pixelYears(days, "2026-12-11")).toEqual([2026, 2025]);
    expect(pixelYears([], "2027-01-02")).toEqual([2027]);
  });
});

describe("bug hunt (Dec 2026): year pixels edges", () => {
  it("a mood on Feb 29 of a leap year gets its pixel", () => {
    const grid = yearPixels([{ date: "2028-02-29", mood: 3 }], 2028, "2028-12-31");
    expect(grid.months[1].pixels[28]).toEqual({ date: "2028-02-29", mood: 3, future: false });
    expect(grid.counts[3]).toBe(1);
  });

  it("no check-ins: an empty year, no crash", () => {
    const grid = yearPixels([], 2026, "2026-01-01");
    expect(grid.moodDays).toBe(0);
    expect(grid.months[0].pixels[0].future).toBe(false); // Jan 1 is today, not the future
    expect(grid.months[0].pixels[1].future).toBe(true);
  });
});
