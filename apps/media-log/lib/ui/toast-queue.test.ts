import { beforeEach, describe, expect, it, vi } from "vitest";
import { createToastQueue, DEFAULT_TOAST_MS, type Toast } from "./toast-queue";

// A fake clock we move by hand, so the tests don't wait for real seconds.
let time: number;
let pending: { at: number; run: () => void; id: number }[];
let shown: (Toast | null)[];

const timers = {
  set: (run: () => void, ms: number) => {
    const id = Math.random();
    pending.push({ at: time + ms, run, id });
    return id;
  },
  clear: (id: unknown) => {
    pending = pending.filter((p) => p.id !== id);
  },
  now: () => time,
};

function advance(ms: number) {
  time += ms;
  const due = pending.filter((p) => p.at <= time);
  pending = pending.filter((p) => p.at > time);
  due.forEach((p) => p.run());
}

function makeQueue() {
  return createToastQueue((toast) => shown.push(toast), timers);
}

beforeEach(() => {
  time = 0;
  pending = [];
  shown = [];
});

describe("toast queue", () => {
  it("shows a message and hides it by itself after the default time", () => {
    const onExpire = vi.fn();
    const queue = makeQueue();
    queue.show({ message: "Saved", onExpire });
    expect(shown.at(-1)?.message).toBe("Saved");
    advance(DEFAULT_TOAST_MS - 1);
    expect(onExpire).not.toHaveBeenCalled();
    advance(1);
    expect(shown.at(-1)).toBeNull();
    expect(onExpire).toHaveBeenCalledOnce();
  });

  it("runs onAction (and not onExpire) when the button is pressed", () => {
    const onAction = vi.fn();
    const onExpire = vi.fn();
    const queue = makeQueue();
    queue.show({ message: "Deleted", actionLabel: "Undo", onAction, onExpire });
    queue.act();
    advance(60_000);
    expect(onAction).toHaveBeenCalledOnce();
    expect(onExpire).not.toHaveBeenCalled();
    expect(shown.at(-1)).toBeNull();
  });

  it("expires the old message at once when a new one comes", () => {
    const firstExpire = vi.fn();
    const queue = makeQueue();
    queue.show({ message: "One", onExpire: firstExpire });
    queue.show({ message: "Two" });
    expect(firstExpire).toHaveBeenCalledOnce();
    expect(shown.at(-1)?.message).toBe("Two");
  });

  it("stops the clock while paused and goes on with the time that was left", () => {
    const onExpire = vi.fn();
    const queue = makeQueue();
    queue.show({ message: "Hi", durationMs: 1000, onExpire });
    advance(400);
    queue.pause();
    advance(10_000);
    expect(onExpire).not.toHaveBeenCalled();
    queue.resume();
    advance(599);
    expect(onExpire).not.toHaveBeenCalled();
    advance(1);
    expect(onExpire).toHaveBeenCalledOnce();
  });

  it("dismiss counts as running out of time", () => {
    const onExpire = vi.fn();
    const queue = makeQueue();
    queue.show({ message: "Hi", onExpire });
    queue.dismiss();
    expect(onExpire).toHaveBeenCalledOnce();
    queue.dismiss(); // nothing left: no second call
    expect(onExpire).toHaveBeenCalledOnce();
  });

  it("lets a callback show a new message without it being wiped out", () => {
    const queue = makeQueue();
    queue.show({ message: "Logged", actionLabel: "Undo", onAction: () => queue.show({ message: "Couldn't undo" }) });
    queue.act();
    expect(shown.at(-1)?.message).toBe("Couldn't undo");
  });

  it("act() hands back onAction's promise, so the screen can wait for an async Undo", async () => {
    const queue = makeQueue();
    const undo = Promise.resolve("undone");
    queue.show({ message: "Logged", actionLabel: "Undo", onAction: () => undo });
    expect(queue.act()).toBe(undo);
    await expect(undo).resolves.toBe("undone");
  });

  it("act() gives nothing back when no message is showing", () => {
    expect(makeQueue().act()).toBeUndefined();
  });

  it("dismiss gives back what onExpire returned, so logging out can wait for a delete", async () => {
    const queue = makeQueue();
    queue.show({ message: "Log deleted", onExpire: async () => "deleted" });
    await expect(queue.dismiss()).resolves.toBe("deleted");
    expect(queue.dismiss()).toBeUndefined(); // nothing on screen
  });
});
