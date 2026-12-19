// The day changes while a page is open (it's 23:58, you leave the laptop
// open, it's now the next day). Pages that show "today" use this to know
// when to look at the clock again. Pure: the time "now" is passed in.

/**
 * Milliseconds from `nowMs` until the next midnight on this computer's clock.
 * `new Date(y, m, d + 1)` builds the local midnight of tomorrow, and the Date
 * object handles the month/year roll-over and the night the clocks change
 * (that day is 23 or 25 hours long, so "24 h" would be wrong).
 */
export function msUntilTomorrow(nowMs: number): number {
  const now = new Date(nowMs);
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return tomorrow.getTime() - nowMs;
}
