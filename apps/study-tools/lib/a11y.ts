// Small pure helpers for keyboards and screen readers (accessibility pass 2, Dec 2026).
// No React and no DOM here, so they are easy to test (a11y.test.ts).

/**
 * The text to put in a live region (role="status") to announce `next`.
 * A screen reader only speaks a live region when its text CHANGES, so the same
 * sentence twice in a row ("Supprimé", then "Supprimé" again) would be read
 * once. When it's the same, an invisible no-break space is added at the end:
 * the text is different for the browser, identical to the ear.
 */
export function freshMessage(previous: string, next: string): string {
  if (next === "") return "";
  return previous === next ? `${next}\u00a0` : next;
}

/**
 * After deleting an item from a list, which item should get the focus?
 * The next one (where the deleted one was), or the previous one if it was the
 * last, or null if the list is now empty (then the caller picks a heading).
 * Without this, the focus falls back to the top of the page (<body>) and a
 * keyboard or screen reader user loses their place.
 */
export function neighbourAfterRemoval(ids: readonly string[], removed: string): string | null {
  const i = ids.indexOf(removed);
  if (i === -1) return null;
  return ids[i + 1] ?? ids[i - 1] ?? null;
}

/**
 * Arrow keys inside a widget that holds one choice at a time (radio-like rows,
 * tabs) or a grid of cells. Returns the new index, or null for any other key
 * (so the caller lets the key do its normal job).
 * - wrap: the end leads back to the start (radios do this), else it stops.
 * - columns: in a grid, Up/Down jump a whole row.
 */
export function arrowIndex(
  key: string,
  index: number,
  count: number,
  { columns = 1, wrap = true }: { columns?: number; wrap?: boolean } = {},
): number | null {
  if (count <= 0) return null;
  const step: Record<string, number> = columns > 1
    ? { ArrowRight: 1, ArrowLeft: -1, ArrowDown: columns, ArrowUp: -columns }
    : { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  if (!(key in step)) return null;
  const next = index + step[key];
  if (wrap) return ((next % count) + count) % count;
  return next < 0 || next >= count ? index : next;
}

/**
 * Tab inside a modal (a dialog that blocks the page): from the last focusable
 * element, Tab goes back to the first, and Shift+Tab from the first goes to
 * the last, so the focus never escapes behind the dialog.
 * Returns the index to focus, or null when the browser's own Tab is fine.
 */
export function trapTab(current: number, count: number, shift: boolean): number | null {
  if (count === 0) return null;
  if (current === -1) return shift ? count - 1 : 0; // focus is outside: bring it in
  if (shift && current === 0) return count - 1;
  if (!shift && current === count - 1) return 0;
  return null;
}
