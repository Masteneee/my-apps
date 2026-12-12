// Rate limiting: "each visitor may call this route at most N times a minute".
//
// Why? Our /api routes call TMDB, IGDB, AniList, Steam and Google News for the
// visitor. Without a limit, one person (or a bot) could call /api/search
// thousands of times a minute and use up our TMDB and IGDB quotas for everyone.
//
// How it works ("sliding window"): for each visitor we remember the times of
// their recent calls. When a new call comes in, we forget the ones older than
// the window (1 minute), count the rest, and say no if there are too many.
//
// Honest limit: this memory lives inside one copy of the server. On Vercel
// there can be several copies running at once, each with its own memory, so a
// determined attacker gets a few times the limit. It still stops the easy
// abuse. The stronger version is a rate-limit rule in Vercel's Firewall
// (see docs/SETUP-NEEDED.md), which counts across all copies.

export type RateLimitResult = { ok: true } | { ok: false; retryAfterSeconds: number };

export type RateLimiter = {
  check(key: string): RateLimitResult;
};

/** Above this many remembered visitors we clean up, so memory can't grow forever. */
const MAX_TRACKED_KEYS = 5000;

export function createRateLimiter(options: {
  limit: number;
  windowMs: number;
  now?: () => number; // tests pass a fake clock
}): RateLimiter {
  const { limit, windowMs } = options;
  const now = options.now ?? Date.now;
  const hits = new Map<string, number[]>();

  function forgetOld(times: number[], cutoff: number): number[] {
    return times.filter((t) => t > cutoff);
  }

  return {
    check(key) {
      const t = now();
      const cutoff = t - windowMs;

      if (hits.size > MAX_TRACKED_KEYS) {
        for (const [k, times] of hits) {
          const kept = forgetOld(times, cutoff);
          if (kept.length === 0) hits.delete(k);
          else hits.set(k, kept);
        }
      }

      const recent = forgetOld(hits.get(key) ?? [], cutoff);
      if (recent.length >= limit) {
        hits.set(key, recent);
        // The oldest call in the window is the next one to "expire".
        const retryAfterMs = recent[0] + windowMs - t;
        return { ok: false, retryAfterSeconds: Math.max(1, Math.ceil(retryAfterMs / 1000)) };
      }
      recent.push(t);
      hits.set(key, recent);
      return { ok: true };
    },
  };
}

/**
 * Who is calling? Vercel puts the visitor's IP address first in the
 * x-forwarded-for header ("visitor, proxy1, proxy2"). Locally there is none,
 * so everyone shares the "local" bucket, which is fine for testing.
 */
export function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  if (first) return first;
  return request.headers.get("x-real-ip")?.trim() || "local";
}

/** Calls per visitor per minute, for each route. Imports are slow and heavy, so they get the fewest. */
export const ROUTE_LIMITS = {
  search: 30,
  browse: 30,
  details: 60,
  news: 20,
  import: 5,
  match: 30, // file imports: one call = up to 20 searches, so a big list takes a few minutes
  cache: 30, // saving a title the first time anyone logs it
} as const;

export type LimitedRoute = keyof typeof ROUTE_LIMITS;

const limiters = new Map<LimitedRoute, RateLimiter>();

function limiterFor(route: LimitedRoute): RateLimiter {
  let limiter = limiters.get(route);
  if (!limiter) {
    limiter = createRateLimiter({ limit: ROUTE_LIMITS[route], windowMs: 60_000 });
    limiters.set(route, limiter);
  }
  return limiter;
}

/**
 * Put this at the top of a route:
 *   const blocked = rateLimitOrNull(request, "search");
 *   if (blocked) return blocked;
 * It answers 429 ("Too Many Requests") with a message people can read, or
 * null when the call is allowed.
 */
export function rateLimitOrNull(request: Request, route: LimitedRoute): Response | null {
  const result = limiterFor(route).check(clientKey(request));
  if (result.ok) return null;
  return Response.json(
    { error: `Too many requests. Wait ${result.retryAfterSeconds} seconds and try again.` },
    { status: 429, headers: { "Retry-After": String(result.retryAfterSeconds), "Cache-Control": "no-store" } },
  );
}
