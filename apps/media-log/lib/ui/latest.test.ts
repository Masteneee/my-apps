import { describe, expect, it } from "vitest";
import { createLatestGate } from "./latest";

// A promise we resolve by hand, to play "the network answered" in any order.
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

// The same steps a screen does: start a load, and when it answers, show it
// only if it's still the newest one.
function load(gate: ReturnType<typeof createLatestGate>, answer: Promise<string>, shown: string[]) {
  const ticket = gate.start();
  return answer.then((value) => {
    if (gate.isLatest(ticket)) shown.push(value);
  });
}

describe("createLatestGate", () => {
  it("a slow OLD answer can't replace a newer one", async () => {
    const gate = createLatestGate();
    const shown: string[] = [];
    const afterSave = deferred<string>(); // e.g. the reload after "Logged Dune"
    const afterUndo = deferred<string>(); // the reload after pressing Undo
    const first = load(gate, afterSave.promise, shown);
    const second = load(gate, afterUndo.promise, shown);
    afterUndo.resolve("home without Dune logged"); // the newer one answers first...
    afterSave.resolve("home with Dune logged"); // ...then the older, slower one
    await Promise.all([first, second]);
    expect(shown).toEqual(["home without Dune logged"]);
  });

  it("answers in order are all fine (the last is the newest)", async () => {
    const gate = createLatestGate();
    const shown: string[] = [];
    await load(gate, Promise.resolve("a"), shown);
    await load(gate, Promise.resolve("b"), shown);
    expect(shown).toEqual(["a", "b"]);
  });

  it("cancel() makes every answer still on its way stale (the page was left)", async () => {
    const gate = createLatestGate();
    const shown: string[] = [];
    const slow = deferred<string>();
    const pending = load(gate, slow.promise, shown);
    gate.cancel();
    slow.resolve("too late");
    await pending;
    expect(shown).toEqual([]);
    // A load started after cancel works again (React may run an effect twice in dev).
    await load(gate, Promise.resolve("fresh"), shown);
    expect(shown).toEqual(["fresh"]);
  });

  it("two gates don't affect each other", () => {
    const a = createLatestGate();
    const b = createLatestGate();
    const ticket = a.start();
    b.start();
    b.start();
    expect(a.isLatest(ticket)).toBe(true);
  });
});
