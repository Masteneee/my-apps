import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { msUntilNextDay } from "./today";

const HOUR = 60 * 60 * 1000;

// Run "in Montreal", where the clocks change, like diary.test.ts does.
let savedTz: string | undefined;
beforeAll(() => {
  savedTz = process.env.TZ;
  process.env.TZ = "America/Toronto";
});
afterAll(() => {
  if (savedTz === undefined) delete process.env.TZ;
  else process.env.TZ = savedTz;
});

describe("msUntilNextDay", () => {
  it("counts the time left until local midnight", () => {
    expect(msUntilNextDay(new Date(2026, 11, 19, 22, 0))).toBe(2 * HOUR);
  });

  it("works on New Year's Eve (the next day is in another year)", () => {
    expect(msUntilNextDay(new Date(2026, 11, 31, 23, 59, 30))).toBe(30 * 1000);
  });

  it("knows the night the clocks go forward is an hour shorter", () => {
    // March 8, 2026 at 00:30: 2 am jumps to 3 am, so midnight is 22.5 real hours away.
    expect(msUntilNextDay(new Date(2026, 2, 8, 0, 30))).toBe(22.5 * HOUR);
  });

  it("knows the night the clocks go back is an hour longer", () => {
    // November 1, 2026 at 00:30: 2 am happens twice, so midnight is 24.5 real hours away.
    expect(msUntilNextDay(new Date(2026, 10, 1, 0, 30))).toBe(24.5 * HOUR);
  });

  it("is never 0 or less, even exactly at midnight", () => {
    expect(msUntilNextDay(new Date(2026, 11, 20, 0, 0, 0))).toBe(24 * HOUR);
  });
});
