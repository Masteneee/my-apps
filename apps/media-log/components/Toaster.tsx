"use client";
// The message that pops up at the bottom of the screen after an action
// ("Logged Dune", with an Undo button). Shaped like a cinema ticket stub:
// the message on the left, a dotted tear line, then the button.
//
// How to use it in any component under <ToastProvider> (see app/layout.tsx):
//   const toast = useToast();
//   toast.show({ message: "Deleted", actionLabel: "Undo", onAction: ..., onExpire: ... });
// The timing rules live in lib/ui/toast-queue.ts (and are tested there).

import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { createToastQueue, type Toast, type ToastInput } from "@/lib/ui/toast-queue";
import { focusStillIdle } from "@/lib/ui/a11y";

type ToastApi = {
  show: (input: ToastInput) => void;
  /** Closes the message now and waits for what it was holding back (a delete with Undo). */
  finish: () => Promise<unknown>;
};

// Outside the provider (a test, for example), show() does nothing but still
// runs onExpire, so a "delete with Undo" still deletes.
const ToastContext = createContext<ToastApi>({ show: (input) => void input.onExpire?.(), finish: async () => {} });

export function useToast(): ToastApi {
  return useContext(ToastContext);
}

// The browser's real clock and timers, given to the queue (tests give it fake ones).
const browserTimers = {
  set: (run: () => void, ms: number) => window.setTimeout(run, ms),
  clear: (handle: unknown) => window.clearTimeout(handle as number),
  now: () => Date.now(),
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  // useMemo: one queue for the whole life of the page, not a new one each render.
  const queue = useMemo(() => createToastQueue(setToast, browserTimers), []);

  // Closing or leaving the page counts as "time's up", so a delete that was
  // waiting for its Undo still happens. (pagehide also fires on phones,
  // where beforeunload often doesn't.)
  useEffect(() => {
    const flush = () => void queue.dismiss();
    window.addEventListener("pagehide", flush);
    return () => window.removeEventListener("pagehide", flush);
  }, [queue]);

  const api = useMemo<ToastApi>(() => ({ show: (input) => void queue.show(input), finish: async () => queue.dismiss() }), [queue]);

  // Keyboard users (Accessibility pass 2, Dec 2026): pressing Undo removes the
  // message, and with it the button that had focus. We remember where focus
  // came FROM when it entered the message, and put it back there afterwards.
  const box = useRef<HTMLDivElement>(null);
  const cameFrom = useRef<HTMLElement | null>(null);
  function leave(run: () => unknown) {
    const hadFocus = box.current?.contains(document.activeElement) ?? false;
    const settled = run();
    if (!hadFocus) return;
    const back = cameFrom.current;
    // The element we came from may be gone too (a deleted row): then the page's <main>.
    const restore = () => (back && back.isConnected ? back : document.getElementById("main"))?.focus();
    restore();
    // Review fix: Undo's work is async (it deletes the log, THEN the page removes
    // the "Logged Dune" message focus just went back to), so focus fell to the
    // page body afterwards. Look again once it's done, plus two animation frames
    // so React has drawn the change, and only if focus is lost (on the body).
    if (settled instanceof Promise) {
      settled
        .catch(() => {}) // a failed Undo shows its own message; we only care that it ended
        .then(() =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              if (focusStillIdle(document.activeElement, document.body, [])) restore();
            }),
          ),
        );
    }
  }

  return (
    <ToastContext.Provider value={api}>
      {children}
      {/* The live region is always on the page, so screen readers announce
          each new message as it appears. */}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-4"
      >
        {toast && (
          <div
            key={toast.id}
            className="ticket pointer-events-auto flex max-w-md items-stretch overflow-hidden rounded-md bg-ink text-page shadow-xl"
            ref={box}
            onMouseEnter={queue.pause}
            onMouseLeave={queue.resume}
            onFocus={(event) => {
              queue.pause();
              // relatedTarget = the element focus just left (null if none).
              if (!box.current?.contains(event.relatedTarget as Node | null)) {
                cameFrom.current = event.relatedTarget as HTMLElement | null;
              }
            }}
            onBlur={queue.resume}
            // Escape closes the message, like the × (a waiting delete then happens).
            onKeyDown={(event) => {
              if (event.key === "Escape") leave(queue.dismiss);
            }}
          >
            <p className="min-w-0 px-4 py-3 text-sm">{toast.message}</p>
            {toast.actionLabel ? (
              <button
                type="button"
                onClick={() => leave(queue.act)}
                className="ticket-stub font-display shrink-0 px-4 text-base font-extrabold tracking-wider uppercase hover:bg-page/10 focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-page"
              >
                {toast.actionLabel}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => leave(queue.dismiss)}
                aria-label="Close message"
                className="ticket-stub shrink-0 px-3 text-lg leading-none text-page/70 hover:text-page"
              >
                ×
              </button>
            )}
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}
