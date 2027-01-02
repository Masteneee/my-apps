// The logic behind the little message that pops up at the bottom after you
// do something ("Logged Dune", with an Undo button). It has no React in it,
// so it can be tested on its own (toast-queue.test.ts).
//
// Rules:
// - One message at a time. A new one replaces the old one, and the old one
//   "expires" right away (its onExpire runs), as if its time ran out.
// - A message disappears by itself after durationMs.
// - Pressing its button runs onAction, and then onExpire does NOT run.
//   That's how "delete with Undo" works: the delete waits in onExpire, and
//   Undo simply cancels it.
// - While the pointer is on it (or it has keyboard focus) the clock stops,
//   so nobody loses the Undo while reading. This is also an accessibility
//   rule: people must be able to stop a time limit.

export type ToastInput = {
  message: string;
  /** The button's text, like "Undo". No button if missing. */
  actionLabel?: string;
  /** May return a promise (an Undo that saves): act() hands it back, so the
   * screen can wait for it before fixing focus. */
  onAction?: () => unknown;
  /** Runs once when the message goes away WITHOUT its button being pressed. */
  onExpire?: () => unknown;
  /** How long it stays, in milliseconds. */
  durationMs?: number;
};

export type Toast = ToastInput & { id: number };

/** The two timer functions we need. The real ones are window.setTimeout and clearTimeout. */
export type Timers = {
  set: (run: () => void, ms: number) => unknown;
  clear: (handle: unknown) => void;
  now: () => number;
};

export const DEFAULT_TOAST_MS = 6000;

export function createToastQueue(onChange: (toast: Toast | null) => void, timers: Timers) {
  let current: Toast | null = null;
  let handle: unknown = null;
  let endsAt = 0; // when the current message should go (timers.now() time)
  let remaining = 0; // time left while paused
  let nextId = 1;

  function stopClock() {
    if (handle !== null) timers.clear(handle);
    handle = null;
  }

  function startClock(ms: number) {
    stopClock();
    endsAt = timers.now() + ms;
    handle = timers.set(() => finish("expire"), ms);
  }

  // Takes the current message off the screen, then runs the right callback.
  // We clear `current` BEFORE calling it, so a callback that shows a new
  // message ("Couldn't undo...") isn't wiped out straight after.
  // Returns what onAction returned (maybe a promise), so act() can pass it on.
  function finish(how: "action" | "expire"): unknown {
    const done = current;
    if (!done) return;
    stopClock();
    current = null;
    onChange(null);
    if (how === "action") return done.onAction?.();
    return done.onExpire?.();
  }

  return {
    show(input: ToastInput): number {
      finish("expire"); // the old message's time is up
      current = { ...input, id: nextId++ };
      onChange(current);
      startClock(input.durationMs ?? DEFAULT_TOAST_MS);
      return current.id;
    },
    /** The button was pressed. */
    act(): unknown {
      return finish("action");
    },
    /** Closed early (the × button), or the page is closing: same as running out of time. Returns what onExpire returned. */
    dismiss(): unknown {
      return finish("expire");
    },
    pause() {
      if (!current || handle === null) return;
      remaining = Math.max(0, endsAt - timers.now());
      stopClock();
    },
    resume() {
      if (!current || handle !== null) return;
      startClock(remaining);
    },
  };
}
