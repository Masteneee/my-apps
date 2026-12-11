import { describe, expect, it } from "vitest";
import { firstSteps, firstStepsKey, showFirstSteps } from "./first-steps";

const done = (checkinCount: number, habitCount: number) =>
  firstSteps({ checkinCount, habitCount })
    .filter((s) => s.done)
    .map((s) => s.id);

describe("first steps", () => {
  it("tick themselves from what you've done", () => {
    expect(done(0, 0)).toEqual([]);
    expect(done(1, 0)).toEqual(["checkin"]);
    expect(done(2, 1)).toEqual(["checkin", "habit"]);
    expect(done(3, 1)).toEqual(["checkin", "habit", "three"]);
  });

  it("the card shows until all three are done, or until Hide", () => {
    expect(showFirstSteps(firstSteps({ checkinCount: 0, habitCount: 0 }), false)).toBe(true);
    expect(showFirstSteps(firstSteps({ checkinCount: 0, habitCount: 0 }), true)).toBe(false);
    expect(showFirstSteps(firstSteps({ checkinCount: 3, habitCount: 2 }), false)).toBe(false);
  });

  it("Hide is remembered per person", () => {
    expect(firstStepsKey("a")).not.toBe(firstStepsKey("b"));
  });
});
