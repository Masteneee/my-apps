// GENTLE PATTERNS: two small things your own check-ins can show, beyond the
// weekly summary in insights.ts. Pure functions (no database, no clock, no
// browser), tested in patterns.test.ts.
//
// 1. WEEKDAYS: is there a day of the week when your mood tends to be higher
//    or lower? (Average mood per weekday over the last PATTERN_WEEKS weeks.)
// 2. BOUNCING BACK: after a low day, how often was the next day better?
//    This one is meant to be kind: a hard day is usually not the start of a
//    hard week, and your own data can show it.
//
// Same honesty rules as insights.ts: only days with a mood count, nothing is
// shown until there are enough days, and small gaps are "about the same".

import { addDays, isDateKey, weekdayOf } from "./checkin/date";
import type { CheckinDay } from "./checkin/types";
import { aboutTheSame, average } from "./insights";

/** How many weeks back the patterns look (about two months). */
export const PATTERN_WEEKS = 8;
/** A weekday needs at least this many mood days to get an average. */
export const MIN_WEEKDAY_DAYS = 3;
/** A mood this low or lower (on the 1 to 5 scale) counts as a "low day". */
export const LOW_MOOD = 2;
/** The bounce-back line needs at least this many low days with a mood the next day. */
export const MIN_LOW_DAYS = 3;

/** Monday first, like the rest of the app. Index 0 = Monday ... 6 = Sunday. */
export const WEEKDAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** weekdayOf gives 0 = Sunday; this turns it into 0 = Monday. */
function mondayIndex(key: string): number {
  return (weekdayOf(key) + 6) % 7;
}

/** date -> mood for valid days from `from` to `today` (both included). */
function moodsInRange(days: CheckinDay[], from: string, today: string): Map<string, number> {
  const moods = new Map<string, number>();
  for (const day of days) {
    if (!isDateKey(day.date) || day.date < from || day.date > today) continue;
    if (day.mood === null || day.mood < 1 || day.mood > 5) continue;
    moods.set(day.date, day.mood);
  }
  return moods;
}

/** The first day the patterns look at. */
export function patternStart(today: string, weeks: number = PATTERN_WEEKS): string {
  return addDays(today, -7 * weeks + 1);
}

// ---------------------------------------------------------------------------
// 1. Weekdays
// ---------------------------------------------------------------------------

export type WeekdayMood = { name: string; days: number; average: number | null };

export type WeekdayPattern = {
  /** Seven rows, Monday first. average is null when the weekday has too few days. */
  weekdays: WeekdayMood[];
  /** The highest and lowest weekday, or null when there's no clear gap. */
  high: WeekdayMood | null;
  low: WeekdayMood | null;
};

export function weekdayPattern(days: CheckinDay[], today: string, weeks: number = PATTERN_WEEKS): WeekdayPattern {
  const moods = moodsInRange(days, patternStart(today, weeks), today);
  const buckets: number[][] = [[], [], [], [], [], [], []];
  for (const [date, mood] of moods) buckets[mondayIndex(date)].push(mood);

  const weekdays = buckets.map((values, i) => ({
    name: WEEKDAY_NAMES[i],
    days: values.length,
    // Too few days: no average at all, so nobody reads meaning into 2 days.
    average: values.length >= MIN_WEEKDAY_DAYS ? average(values) : null,
  }));

  // Compare only weekdays that have an average. Need at least 3 of them,
  // or "Tuesday is your best day" would mean "Tuesday beat one other day".
  const ranked = weekdays.filter((w) => w.average !== null);
  if (ranked.length < 3) return { weekdays, high: null, low: null };
  // [...ranked].sort: a copy, so `weekdays` keeps Monday-first order.
  const sorted = [...ranked].sort((a, b) => (b.average as number) - (a.average as number));
  const high = sorted[0];
  const low = sorted[sorted.length - 1];
  if (aboutTheSame((high.average as number) - (low.average as number))) return { weekdays, high: null, low: null };
  return { weekdays, high, low };
}

// ---------------------------------------------------------------------------
// 2. Bouncing back
// ---------------------------------------------------------------------------

export type BounceBack = {
  /** Low days that have a mood on the next day too. */
  lowDays: number;
  /** How many of those next days were higher. */
  betterNextDay: number;
  /** True when there are at least MIN_LOW_DAYS low days to talk about. */
  enough: boolean;
};

export function bounceBack(days: CheckinDay[], today: string, weeks: number = PATTERN_WEEKS): BounceBack {
  const moods = moodsInRange(days, patternStart(today, weeks), today);
  let lowDays = 0;
  let betterNextDay = 0;
  for (const [date, mood] of moods) {
    if (mood > LOW_MOOD) continue;
    const next = moods.get(addDays(date, 1));
    if (next === undefined) continue; // no mood the next day: we don't know, so it doesn't count
    lowDays++;
    if (next > mood) betterNextDay++;
  }
  return { lowDays, betterNextDay, enough: lowDays >= MIN_LOW_DAYS };
}

// ---------------------------------------------------------------------------
// Words for the screen
// ---------------------------------------------------------------------------

export function weekdaySentence(pattern: WeekdayPattern): string {
  if (pattern.high === null || pattern.low === null) {
    return "No day of the week stands out yet. Your mood looks about the same across the week.";
  }
  return `Your mood tends to be highest on ${pattern.high.name}s and lowest on ${pattern.low.name}s.`;
}

export function bounceSentence(bounce: BounceBack): string {
  if (!bounce.enough) return "";
  const { betterNextDay, lowDays } = bounce;
  if (betterNextDay === 0) return `After your last ${lowDays} low days, the next day wasn't higher yet. That's worth being gentle about.`;
  return `After a low day, the next day was better ${betterNextDay} of ${lowDays} times.`;
}
