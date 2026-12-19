"use client";
// Small helpers shared by the /friends page's sections.

import { useState } from "react";
import { focusSoon, useAnnounce } from "../useAnnounce";

/** What to tell a screen reader, and where the focus goes, once an action worked. */
export type After = { said?: string; focus?: string | null };

/** A small button for rows (Accept, Decline, Remove...). min-h-11 = 44px, still easy to tap. */
export const smallButton =
  "inline-flex min-h-11 items-center justify-center rounded-xl border border-line px-3 text-sm font-medium hover:bg-accent-soft disabled:opacity-50";

/**
 * Runs one action (accept, remove...), shows its error if it fails, and
 * reloads the data when it's done. Shared by this page's sections.
 * Accessibility pass 2: `after` says the result out loud ("You and Sam are
 * now friends") and moves the focus when the pressed button disappears with
 * its row (to a section heading, which has tabIndex -1). The section draws
 * `region` once, the empty box the sentences are read from.
 */
export function useAction(reload: () => void, sharedAnnounce?: (text: string) => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const own = useAnnounce();
  // Review fix: a section that can vanish after the action (the last friend
  // request) passes in the page's announce, so the sentence is still read.
  const announce = sharedAnnounce ?? own.announce;
  const region = sharedAnnounce ? null : own.region;

  async function run(action: () => Promise<unknown>, after: After = {}): Promise<boolean> {
    setBusy(true);
    setError(null);
    try {
      await action();
      reload();
      if (after.said) announce(after.said);
      if (after.focus) focusSoon(after.focus);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, run, region };
}
