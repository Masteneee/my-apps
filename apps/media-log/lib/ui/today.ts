// "What day is it?" for a page that stays open. Most screens work out today's
// date (localToday) while they draw. If the page is left open past midnight,
// nothing draws again, so the stats heatmap and the challenges kept showing
// yesterday as "today" (and on January 1, last year's challenges).
// components/useToday.ts uses this to draw again right after midnight.
// No React here, so it's tested on its own (today.test.ts).

/**
 * Milliseconds from `now` until the next LOCAL midnight. new Date(y, m, d + 1)
 * builds that midnight in the computer's own time zone, so the nights when the
 * clocks change (23 or 25 hours long) come out right, and day 32 rolls over to
 * the next month (or year) by itself.
 */
export function msUntilNextDay(now: Date): number {
  const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return nextMidnight.getTime() - now.getTime();
}
