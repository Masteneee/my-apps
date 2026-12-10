import { describe, expect, it } from "vitest";
import { availableLevels, moreDetailIn, pickLevel } from "./levels";

describe("explanation levels on cards (5.7)", () => {
  it("only offers the versions that were written", () => {
    expect(availableLevels({ rapide: "", standard: "  ", detaille: "Étape 1..." })).toEqual(["detaille"]);
    expect(availableLevels({ rapide: "a", standard: "b", detaille: "c" })).toEqual(["rapide", "standard", "detaille"]);
    expect(availableLevels({})).toEqual([]);
  });

  it("starts with your choice, or the closest more detailed one", () => {
    expect(pickLevel("standard", ["rapide", "standard"])).toBe("standard");
    expect(pickLevel("rapide", ["standard", "detaille"])).toBe("standard");
    expect(pickLevel("detaille", ["rapide", "standard"])).toBe("standard"); // nothing more detailed: the closest shorter
    expect(pickLevel("standard", [])).toBeNull();
  });

  it("'Je n'ai pas compris' skips missing versions and stops at the last one", () => {
    expect(moreDetailIn("rapide", ["rapide", "detaille"])).toBe("detaille");
    expect(moreDetailIn("standard", ["rapide", "standard"])).toBeNull();
    expect(moreDetailIn("detaille", ["rapide", "standard", "detaille"])).toBeNull();
  });
});
