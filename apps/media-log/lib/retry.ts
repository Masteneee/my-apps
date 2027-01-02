// Our own routes say "429 Too Many Requests" when they're called too often
// (lib/rate-limit.ts), with how many seconds to wait in the Retry-After header.
// A long import runs into that limit, so it waits and tries again instead of failing.
// Tested in retry.test.ts.

// setTimeout only takes a callback, so it can't be awaited. Wrapping it in a
// Promise that resolves when the timer fires lets us write `await wait(5000)`.
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Calls `send`, and again after the wait the server asks for, `attempts` times at most.
 * Returns the last answer, which can still be a 429.
 * `send` is a function (not a Promise) because each try needs a NEW request.
 */
export async function fetchWithRetry(send: () => Promise<Response>, attempts = 3, pause = wait): Promise<Response> {
  let response = await send();
  for (let tries = 1; tries < attempts && response.status === 429; tries++) {
    // No header (some proxy answered instead of us)? 20 seconds is a fair guess.
    await pause((Number(response.headers.get("Retry-After")) || 20) * 1000);
    response = await send();
  }
  return response;
}
