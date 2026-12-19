// Saves that are still on their way to the store, so a screen that LOADS
// can wait for them first.
//
// Why: you pick a mood (or tap Finish) and go straight to Home. The check-in
// page saves as it closes, and at the same moment Home asks the database for
// today's check-in. With Supabase those are two requests racing each other:
// if the read wins, Home shows your check-in as it was BEFORE the last
// answer. Waiting for the saves first puts them back in order.
//
// Pure (no React, no browser), tested in save-tracker.test.ts.

const inFlight = new Set<Promise<unknown>>();

/** Remembers `save` until it's done (worked or failed). Returns it unchanged. */
export function trackSave<T>(save: Promise<T>): Promise<T> {
  inFlight.add(save);
  // allSettled-style: a failed save is forgotten too (its error is shown by
  // the page that saved, not here).
  save.then(
    () => inFlight.delete(save),
    () => inFlight.delete(save),
  );
  return save;
}

/**
 * Waits until every save started so far is done. Never throws.
 * Waits at most `maxMs`: a save stuck on a bad connection must not leave the
 * next screen loading forever (it then loads what the store has).
 */
export async function savesSettled(maxMs = 3000): Promise<void> {
  if (inFlight.size === 0) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const giveUp = new Promise<void>((resolve) => (timer = setTimeout(resolve, maxMs)));
  await Promise.race([Promise.allSettled([...inFlight]), giveUp]);
  clearTimeout(timer); // don't leave the timer running once the saves are done
}
