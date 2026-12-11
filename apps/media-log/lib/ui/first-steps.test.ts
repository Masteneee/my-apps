import { describe, expect, it } from "vitest";
import { firstSteps, firstStepsKey, showFirstSteps } from "./first-steps";

const done = (logCount: number, followingCount: number) =>
  firstSteps({ logCount, followingCount }).filter((step) => step.done).map((step) => step.id);

describe("first steps card", () => {
  it("starts with nothing ticked", () => {
    expect(done(0, 0)).toEqual([]);
  });

  it("ticks each step from what you already did", () => {
    expect(done(1, 0)).toEqual(["log"]);
    expect(done(2, 1)).toEqual(["log", "follow"]);
    expect(done(3, 0)).toEqual(["log", "three"]);
  });

  it("shows while a step is left, and never once hidden or all done", () => {
    expect(showFirstSteps(firstSteps({ logCount: 1, followingCount: 0 }), false)).toBe(true);
    expect(showFirstSteps(firstSteps({ logCount: 1, followingCount: 0 }), true)).toBe(false);
    expect(showFirstSteps(firstSteps({ logCount: 5, followingCount: 2 }), false)).toBe(false);
  });

  it("remembers Hide per person", () => {
    expect(firstStepsKey("a")).not.toBe(firstStepsKey("b"));
  });
});
