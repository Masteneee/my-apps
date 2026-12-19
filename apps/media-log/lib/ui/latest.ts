// "Only the newest answer counts." Screens load data, and the user can make
// them load again before the first answer arrives (save, then Undo; follow two
// people quickly; go to another page). Answers can come back in ANY order, so
// a slow old answer could overwrite a newer one and show old data.
//
// The fix is a ticket counter, like at a deli counter: each load takes a
// number, and when its answer arrives it's used only if its number is still
// the newest one handed out. No React here, so it's tested on its own
// (latest.test.ts).

export type LatestGate = {
  /** Call when a load starts. Keep the number it gives. */
  start: () => number;
  /** Call when the answer arrives: true = no newer load has started since. */
  isLatest: (ticket: number) => boolean;
  /** Makes every load still on its way stale (the page was left). */
  cancel: () => void;
};

export function createLatestGate(): LatestGate {
  let newest = 0;
  return {
    start: () => ++newest,
    isLatest: (ticket) => ticket === newest,
    cancel: () => {
      newest += 1;
    },
  };
}
