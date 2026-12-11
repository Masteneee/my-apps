import { describe, expect, it } from "vitest";
import { clientKey, createRateLimiter, rateLimitOrNull } from "./rate-limit";

describe("createRateLimiter", () => {
  it("allows up to the limit, then refuses until the window moves on", () => {
    let clock = 0;
    const limiter = createRateLimiter({ limit: 3, windowMs: 60_000, now: () => clock });

    expect(limiter.check("a")).toEqual({ ok: true });
    expect(limiter.check("a")).toEqual({ ok: true });
    expect(limiter.check("a")).toEqual({ ok: true });
    expect(limiter.check("a")).toEqual({ ok: false, retryAfterSeconds: 60 });

    clock = 30_000;
    expect(limiter.check("a")).toEqual({ ok: false, retryAfterSeconds: 30 });

    // The first call (at 0) leaves the window just after 60 s.
    clock = 60_001;
    expect(limiter.check("a")).toEqual({ ok: true });
  });

  it("counts each visitor separately", () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 1000, now: () => 0 });
    expect(limiter.check("a").ok).toBe(true);
    expect(limiter.check("b").ok).toBe(true);
    expect(limiter.check("a").ok).toBe(false);
  });

  it("refused calls don't count against the visitor", () => {
    let clock = 0;
    const limiter = createRateLimiter({ limit: 1, windowMs: 1000, now: () => clock });
    limiter.check("a");
    clock = 500;
    limiter.check("a"); // refused
    clock = 1001;
    expect(limiter.check("a").ok).toBe(true);
  });
});

describe("clientKey", () => {
  it("takes the first address of x-forwarded-for", () => {
    const request = new Request("https://x.test", { headers: { "x-forwarded-for": "1.2.3.4, 10.0.0.1" } });
    expect(clientKey(request)).toBe("1.2.3.4");
  });

  it("falls back to x-real-ip, then 'local'", () => {
    expect(clientKey(new Request("https://x.test", { headers: { "x-real-ip": "5.6.7.8" } }))).toBe("5.6.7.8");
    expect(clientKey(new Request("https://x.test"))).toBe("local");
  });
});

describe("rateLimitOrNull", () => {
  it("answers 429 with Retry-After once the import limit (5) is used up", async () => {
    const request = () => new Request("https://x.test", { headers: { "x-forwarded-for": "9.9.9.9" } });
    for (let i = 0; i < 5; i++) expect(rateLimitOrNull(request(), "import")).toBeNull();
    const blocked = rateLimitOrNull(request(), "import");
    expect(blocked?.status).toBe(429);
    expect(blocked?.headers.get("Retry-After")).toMatch(/^\d+$/);
    expect((await blocked?.json()).error).toMatch(/Too many requests/);
  });
});
