// "Year in pixels": a whole year of moods on one screen. One column per
// month, one row per day of the month (1 to 31), each little square coloured
// by that day's mood. Pure functions, tested in year-pixels.test.ts; the
// drawing is in components/insights/YearPixelsView.tsx.
//
// Like calendar.ts, everything is date keys ("2026-11-05"), never timestamps.

import type { CheckinDay } from "./checkin/types";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export type Pixel = {
  /** "2026-03-14", or null when the month has no such day (Feb 30, Apr 31). */
  date: string | null;
  /** The mood that day (1 to 5), or null = no mood logged. */
  mood: number | null;
  /** After today: drawn faint, never "missed". */
  future: boolean;
};

export type PixelMonth = { label: string; pixels: Pixel[] };

export type YearPixels = {
  year: number;
  months: PixelMonth[];
  /** How many days had each mood, 1 to 5. */
  counts: Record<1 | 2 | 3 | 4 | 5, number>;
  /** Days with a mood this year. */
  moodDays: number;
};

/** Days in a month. Day 0 of the NEXT month is the last day of this one. */
function daysInMonth(year: number, monthIndex: number): number {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Every year that has a check-in with a mood, newest first, always including this year. */
export function pixelYears(days: CheckinDay[], today: string): number[] {
  const years = new Set<number>([Number(today.slice(0, 4))]);
  for (const day of days) if (day.mood !== null) years.add(Number(day.date.slice(0, 4)));
  return [...years].sort((a, b) => b - a);
}

export function yearPixels(days: CheckinDay[], year: number, today: string): YearPixels {
  const moods = new Map<string, number>();
  for (const day of days) if (day.mood !== null && day.date.startsWith(`${year}-`)) moods.set(day.date, day.mood);

  const counts: YearPixels["counts"] = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const mood of moods.values()) if (mood >= 1 && mood <= 5) counts[mood as 1 | 2 | 3 | 4 | 5] += 1;

  const months = MONTHS.map((label, m) => {
    const length = daysInMonth(year, m);
    const pixels: Pixel[] = [];
    for (let d = 1; d <= 31; d++) {
      if (d > length) {
        pixels.push({ date: null, mood: null, future: false });
        continue;
      }
      const date = `${year}-${pad(m + 1)}-${pad(d)}`;
      pixels.push({ date, mood: moods.get(date) ?? null, future: date > today });
    }
    return { label, pixels };
  });

  return { year, months, counts, moodDays: moods.size };
}
