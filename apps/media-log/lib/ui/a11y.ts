// Small rules for keyboard and screen reader users (Accessibility pass 2, Dec 2026).
// No React here, so each rule is tested on its own (a11y.test.ts). The screens
// use them to decide where focus goes and what gets read out loud.

/** "3.5 out of 5 stars": what a screen reader says instead of "★★★½". */
export function ratingWords(rating: number): string {
  return `${rating} out of 5 stars`;
}

/**
 * Which item should get focus after one is removed from a list, so focus
 * isn't lost (it would fall back to the top of the page).
 * `ids` is the list BEFORE the removal. The next item wins, then the one
 * before it; null means the list is now empty (focus something else).
 */
export function focusAfterRemoval<T>(ids: readonly T[], removedIndex: number): T | null {
  if (removedIndex + 1 < ids.length) return ids[removedIndex + 1];
  if (removedIndex - 1 >= 0) return ids[removedIndex - 1];
  return null;
}

/**
 * After a ↑ or ↓ move, which of the moved item's two buttons keeps focus.
 * Normally the same one, so pressing ↓ three times moves it three rows. But
 * at the top the ↑ button is switched off (it can't take focus), so focus
 * goes to ↓ instead, and the same at the bottom.
 */
export function focusAfterMove(newIndex: number, total: number, pressed: "up" | "down"): "up" | "down" {
  if (pressed === "up" && newIndex <= 0) return "down";
  if (pressed === "down" && newIndex >= total - 1) return "up";
  return pressed;
}

/** What gets read after a move: "Dune is now number 2 of 5." */
export function moveAnnouncement(title: string, newIndex: number, total: number): string {
  return `${title} is now number ${newIndex + 1} of ${total}.`;
}

/**
 * A long import says how far it is only every `step` percent, so a screen
 * reader isn't reading "Importing 1 of 300, 2 of 300, 3 of 300..." for minutes.
 * The text only changes at 0, 25, 50 and 75 %, and the reader only speaks
 * when the text changes.
 */
export function importProgressAnnouncement(done: number, total: number, step = 25): string {
  if (total <= 0) return "Importing...";
  const percent = Math.floor((done / total) * 100);
  const milestone = Math.min(100 - step, Math.floor(percent / step) * step);
  return `Importing ${total} ${total === 1 ? "title" : "titles"}: ${Math.max(0, milestone)}% done.`;
}

/**
 * The words behind the rating bars, so the chart isn't only a picture:
 * "12 ratings: 3 at 5 stars, 4 at 4 stars, 5 at 3.5 stars." Empty bars are skipped.
 */
export function ratingHistogramLabel(buckets: readonly { rating: number; count: number }[]): string {
  const total = buckets.reduce((sum, bucket) => sum + bucket.count, 0);
  const parts = buckets
    .filter((bucket) => bucket.count > 0)
    .sort((a, b) => b.rating - a.rating)
    .map((bucket) => `${bucket.count} at ${bucket.rating} ${bucket.rating === 1 ? "star" : "stars"}`);
  return `${total} ${total === 1 ? "rating" : "ratings"}${parts.length ? `: ${parts.join(", ")}` : ""}.`;
}

/**
 * The heatmap's colours in words: "14 titles on 9 different days." The day
 * squares only had a mouse tooltip, so keyboard and screen reader users got
 * just the busiest day.
 */
export function heatmapSummary(days: readonly { count: number; future: boolean }[]): string {
  const real = days.filter((day) => !day.future);
  const titles = real.reduce((sum, day) => sum + day.count, 0);
  const active = real.filter((day) => day.count > 0).length;
  if (titles === 0) return "Nothing logged in these weeks.";
  return `${titles} ${titles === 1 ? "title" : "titles"} on ${active} different ${active === 1 ? "day" : "days"}.`;
}

/**
 * May we move focus now, after something slow (a save, an import) finished?
 * Only if the user is still where they were: on one of `allowed` (usually the
 * button they pressed), or nowhere (focus fell to the page body / null).
 * If they Tabbed somewhere else meanwhile, yanking them back would be rude.
 * Generic (not HTMLElement) so it's testable without a browser.
 */
export function focusStillIdle<T>(active: T | null, body: T | null, allowed: readonly (T | null)[]): boolean {
  if (active === null || active === body) return true;
  return allowed.includes(active);
}

