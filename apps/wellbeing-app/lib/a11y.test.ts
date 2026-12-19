import { describe, expect, it } from "vitest";
import { arrowIndex, freshMessage, neighbourAfterRemoval, trapTab } from "./a11y";

describe("freshMessage", () => {
  it("returns a new sentence as it is", () => {
    expect(freshMessage("Enregistré", "Supprimé")).toBe("Supprimé");
  });
  it("changes the same sentence a little, so it is read again", () => {
    const first = freshMessage("", "Supprimé");
    const second = freshMessage(first, "Supprimé");
    expect(second).not.toBe(first);
    expect(second.trim()).toBe("Supprimé");
    expect(freshMessage(second, "Supprimé")).toBe("Supprimé");
  });
  it("empty stays empty", () => {
    expect(freshMessage("x", "")).toBe("");
  });
});

describe("neighbourAfterRemoval", () => {
  it("picks the next item", () => {
    expect(neighbourAfterRemoval(["a", "b", "c"], "b")).toBe("c");
  });
  it("picks the previous one when the last is removed", () => {
    expect(neighbourAfterRemoval(["a", "b", "c"], "c")).toBe("b");
  });
  it("null when nothing is left or the id is unknown", () => {
    expect(neighbourAfterRemoval(["a"], "a")).toBeNull();
    expect(neighbourAfterRemoval(["a"], "z")).toBeNull();
  });
});

describe("arrowIndex", () => {
  it("moves and wraps in a row", () => {
    expect(arrowIndex("ArrowRight", 0, 3)).toBe(1);
    expect(arrowIndex("ArrowDown", 2, 3)).toBe(0);
    expect(arrowIndex("ArrowLeft", 0, 3)).toBe(2);
    expect(arrowIndex("Home", 2, 3)).toBe(0);
    expect(arrowIndex("End", 0, 3)).toBe(2);
  });
  it("stops at the edges without wrap", () => {
    expect(arrowIndex("ArrowLeft", 0, 3, { wrap: false })).toBe(0);
    expect(arrowIndex("ArrowRight", 2, 3, { wrap: false })).toBe(2);
  });
  it("jumps a row in a grid", () => {
    expect(arrowIndex("ArrowDown", 1, 14, { columns: 7, wrap: false })).toBe(8);
    expect(arrowIndex("ArrowUp", 8, 14, { columns: 7, wrap: false })).toBe(1);
    expect(arrowIndex("ArrowUp", 1, 14, { columns: 7, wrap: false })).toBe(1);
  });
  it("ignores other keys and empty lists", () => {
    expect(arrowIndex("a", 0, 3)).toBeNull();
    expect(arrowIndex("ArrowRight", 0, 0)).toBeNull();
  });
});

describe("trapTab", () => {
  it("wraps from the last to the first and back", () => {
    expect(trapTab(2, 3, false)).toBe(0);
    expect(trapTab(0, 3, true)).toBe(2);
  });
  it("lets the browser move in the middle", () => {
    expect(trapTab(1, 3, false)).toBeNull();
    expect(trapTab(1, 3, true)).toBeNull();
  });
  it("brings an outside focus back in", () => {
    expect(trapTab(-1, 3, false)).toBe(0);
    expect(trapTab(-1, 3, true)).toBe(2);
    expect(trapTab(-1, 0, false)).toBeNull();
  });
});
