// Speed pass (Dec 2026): load a big piece of code only when it's first used.
//
// The Supabase library is about 50 KB (gzipped) of JavaScript. Before, every
// page downloaded it up front, even in demo mode where it never runs. Now the
// Supabase backends are loaded with `import()` (a "dynamic import"): the
// bundler puts them in their own file, which the browser fetches the first
// time a method is called.

/**
 * Runs `load` once and hands back the same promise every time after that.
 * If loading fails (say the wifi dropped), it forgets the failure so the next
 * call tries again instead of failing forever.
 */
export function once<T>(load: () => Promise<T>): () => Promise<T> {
  let promise: Promise<T> | null = null;
  return () => {
    promise ??= load().catch((error: unknown) => {
      promise = null;
      throw error;
    });
    return promise;
  };
}

// The names of T's members that are functions returning a Promise.
// Only those can be "called now, answered later" by the stand-in below.
type AsyncKeys<T> = {
  [K in keyof T]: T[K] extends (...args: never[]) => Promise<unknown> ? K : never;
}[keyof T];

/**
 * A stand-in object with the same methods as the real service. Calling a
 * method waits for `load()` (the dynamic import), then calls the real one.
 *
 * Members that are NOT async (like `mode`, or `onAuthChange`, which must hand
 * back a "stop" function right away) can't wait, so you write them yourself in
 * `syncPart`. TypeScript checks you didn't forget any: if you leave one out,
 * `syncPart` has the wrong type and the build fails.
 */
export function lazyService<T extends object>(load: () => Promise<T>, syncPart: Omit<T, AsyncKeys<T>>): T {
  // A Proxy is an object that runs our `get` function whenever any property is
  // read. We use it so we don't have to write out every method by hand.
  return new Proxy(syncPart as T, {
    get(target, name, receiver) {
      if (name in target) return Reflect.get(target, name, receiver);
      // "then" must stay undefined, or `await service` would treat the service
      // itself as a promise. Symbols are used by tools like the console.
      if (name === "then" || typeof name === "symbol") return undefined;
      return (...args: unknown[]) =>
        load().then((real) => (real[name as keyof T] as (...a: unknown[]) => Promise<unknown>)(...args));
    },
  });
}

/**
 * Starts listening on the real service once it has loaded. Gives back
 * "stop listening" right away, before the download has even finished.
 *
 * Bug hunt (Dec 2026): before, if the download failed (offline), the listener
 * was simply never attached, so later sign-in / sign-out events were lost.
 * Now a failed load asks `waitToRetry` to call us back later (when the
 * connection returns, or when something else loads the code), and we try again.
 * Nothing happens after `stop` has been called. Tested in lazy.test.ts.
 *
 * - attach: starts listening on the real service, returns its own "stop"
 * - waitToRetry: registers a "try again" callback, returns "unregister"
 */
export function lazyListen<S>(
  load: () => Promise<S>,
  attach: (real: S) => () => void,
  waitToRetry: (retry: () => void) => () => void,
): () => void {
  let stopReal: (() => void) | null = null; // set once attached
  let cancelWait: (() => void) | null = null; // set while waiting to retry
  let stopped = false;

  const tryAttach = () => {
    cancelWait?.(); // one retry at a time: forget the other triggers
    cancelWait = null;
    if (stopped || stopReal) return;
    load()
      .then((real) => {
        if (!stopped && !stopReal) stopReal = attach(real);
      })
      .catch(() => {
        if (!stopped && !stopReal && !cancelWait) cancelWait = waitToRetry(tryAttach);
      });
  };

  tryAttach();
  return () => {
    stopped = true;
    cancelWait?.();
    stopReal?.();
  };
}
