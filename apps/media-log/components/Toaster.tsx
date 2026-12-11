"use client";
// The message that pops up at the bottom of the screen after an action
// ("Logged Dune", with an Undo button). Shaped like a cinema ticket stub:
// the message on the left, a dotted tear line, then the button.
//
// How to use it in any component under <ToastProvider> (see app/layout.tsx):
//   const toast = useToast();
//   toast.show({ message: "Deleted", actionLabel: "Undo", onAction: ..., onExpire: ... });
// The timing rules live in lib/ui/toast-queue.ts (and are tested there).

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { createToastQueue, type Toast, type ToastInput } from "@/lib/ui/toast-queue";

type ToastApi = { show: (input: ToastInput) => void };

// Outside the provider (a test, for example), show() does nothing but still
// runs onExpire, so a "delete with Undo" still deletes.
const ToastContext = createContext<ToastApi>({ show: (input) => input.onExpire?.() });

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
    const flush = () => queue.dismiss();
    window.addEventListener("pagehide", flush);
    return () => window.removeEventListener("pagehide", flush);
  }, [queue]);

  const api = useMemo<ToastApi>(() => ({ show: (input) => void queue.show(input) }), [queue]);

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
            onMouseEnter={queue.pause}
            onMouseLeave={queue.resume}
            onFocus={queue.pause}
            onBlur={queue.resume}
          >
            <p className="min-w-0 px-4 py-3 text-sm">{toast.message}</p>
            {toast.actionLabel ? (
              <button
                type="button"
                onClick={queue.act}
                className="ticket-stub font-display shrink-0 px-4 text-base font-extrabold tracking-wider uppercase hover:bg-page/10 focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-page"
              >
                {toast.actionLabel}
              </button>
            ) : (
              <button
                type="button"
                onClick={queue.dismiss}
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
