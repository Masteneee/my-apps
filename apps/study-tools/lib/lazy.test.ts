import { describe, expect, it, vi } from "vitest";
import { lazyListen, lazyService, once } from "./lazy";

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

describe("lazyListen (bug hunt Dec 2026: listener lost when the download failed)", () => {
  const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

  it("attaches after a failed download once it's told to try again", async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue("real");
    const attach = vi.fn(() => () => {});
    let retry: (() => void) | null = null;
    lazyListen(load, attach, (r) => {
      retry = r;
      return () => {};
    });
    await tick();
    expect(attach).not.toHaveBeenCalled(); // first download failed
    retry!(); // e.g. the "online" event
    await tick();
    expect(attach).toHaveBeenCalledWith("real");
  });

  it("does nothing more after stop, and unregisters the retry", async () => {
    const load = vi.fn().mockRejectedValue(new Error("offline"));
    const attach = vi.fn(() => () => {});
    const unregister = vi.fn();
    let retry: (() => void) | null = null;
    const stop = lazyListen(load, attach, (r) => {
      retry = r;
      return unregister;
    });
    await tick();
    stop();
    expect(unregister).toHaveBeenCalled();
    retry!();
    await tick();
    expect(load).toHaveBeenCalledTimes(1); // no new download after stop
    expect(attach).not.toHaveBeenCalled();
  });

  it("stops the real listener when stop is called after attaching", async () => {
    const stopReal = vi.fn();
    const stop = lazyListen(async () => "real", () => stopReal, () => () => {});
    await tick();
    stop();
    expect(stopReal).toHaveBeenCalled();
  });
});
