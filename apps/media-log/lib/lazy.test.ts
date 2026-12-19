import { describe, expect, it, vi } from "vitest";
import { lazyService, once } from "./lazy";

describe("once", () => {
  it("loads only one time", async () => {
    const load = vi.fn(async () => 42);
    const get = once(load);
    expect(await get()).toBe(42);
    expect(await get()).toBe(42);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("tries again after a failed load", async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce("ok");
    const get = once(load);
    await expect(get()).rejects.toThrow("offline");
    expect(await get()).toBe("ok");
  });
});

type Service = { mode: string; add(a: number, b: number): Promise<number> };

describe("lazyService", () => {
  it("waits for the real service, then calls it", async () => {
    const load = vi.fn(async (): Promise<Service> => ({ mode: "real", add: async (a, b) => a + b }));
    const service = lazyService<Service>(load, { mode: "lazy" });
    expect(load).not.toHaveBeenCalled(); // nothing downloaded until a method runs
    expect(service.mode).toBe("lazy"); // sync members come from the second argument
    expect(await service.add(2, 3)).toBe(5);
  });

  it("is not mistaken for a promise", async () => {
    const service = lazyService<Service>(async () => ({ mode: "real", add: async () => 0 }), { mode: "lazy" });
    expect((service as unknown as { then?: unknown }).then).toBeUndefined();
    expect(await Promise.resolve(service)).toBe(service);
  });
});

describe("once().whenLoaded", () => {
  it("waits through a failed load and runs on the next success", async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce("ok");
    const get = once(load);
    const use = vi.fn();
    get.whenLoaded(use); // starts the first (failing) download
    await Promise.resolve();
    await Promise.resolve();
    expect(use).not.toHaveBeenCalled();
    expect(await get()).toBe("ok"); // a later call (like signIn) succeeds
    expect(use).toHaveBeenCalledWith("ok");
  });

  it("runs right away if already loaded, and can be cancelled", async () => {
    const get = once(async () => 7);
    await get();
    const now = vi.fn();
    get.whenLoaded(now);
    expect(now).toHaveBeenCalledWith(7);

    const flaky = once(vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce("ok"));
    const later = vi.fn();
    const cancel = flaky.whenLoaded(later);
    cancel(); // like the page closing before the network came back
    await Promise.resolve();
    await Promise.resolve();
    expect(await flaky()).toBe("ok");
    expect(later).not.toHaveBeenCalled();
  });
});
