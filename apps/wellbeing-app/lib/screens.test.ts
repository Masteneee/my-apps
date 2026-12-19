// Bug hunt 2 (Dec 2026): the screens. Each bug found in a page (components/)
// was moved into a small pure function, so it can be tested without a
// browser. Every test below failed before its fix.
import { describe, expect, it } from "vitest";
import { pickStorage } from "./auth/mock";
import { chosenOrFirst } from "./friends/views";

describe("bug hunt 2 (Dec 2026): blocked browser storage", () => {
  it("falls back to memory when reading localStorage throws (cookies blocked)", () => {
    const storage = pickStorage(() => {
      throw new Error("SecurityError: access is denied for this document");
    });
    storage.setItem("k", "v");
    expect(storage.getItem("k")).toBe("v");
    storage.removeItem("k");
    expect(storage.getItem("k")).toBeNull();
  });

  it("falls back when localStorage is null (Firefox with storage turned off)", () => {
    const storage = pickStorage(() => null);
    storage.setItem("firefox", "ok");
    expect(storage.getItem("firefox")).toBe("ok");
  });

  it("login, check-ins and friends all get the SAME fallback, so they see each other's data", () => {
    const blocked = () => {
      throw new Error("blocked");
    };
    pickStorage(blocked).setItem("shared", "1");
    expect(pickStorage(blocked).getItem("shared")).toBe("1");
  });

  it("uses the real storage when it works", () => {
    const real = { getItem: () => "real", setItem: () => {}, removeItem: () => {} };
    expect(pickStorage(() => real)).toBe(real);
  });
});

describe("bug hunt 2 (Dec 2026): a removed friend still picked", () => {
  const friends = ["ana", "sam"];

  it("an empty choice means the first friend in the list", () => {
    expect(chosenOrFirst(friends, "")).toBe("ana");
  });

  it("keeps your choice while it's still in the list", () => {
    expect(chosenOrFirst(friends, "sam")).toBe("sam");
  });

  it("a friend you removed falls back to the first one (what the menu shows)", () => {
    // Before: the invite went to the removed friend while the menu showed "ana".
    expect(chosenOrFirst(friends, "zoe")).toBe("ana");
  });

  it("nobody left: null", () => {
    expect(chosenOrFirst([], "zoe")).toBeNull();
  });
});
