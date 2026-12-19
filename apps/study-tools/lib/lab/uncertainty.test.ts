import { describe, expect, it } from "vitest";
import { labProblem, percentText, productUncertainty, roundResult, sumUncertainty } from "./uncertainty";

describe("sumUncertainty", () => {
  it("adds the absolute uncertainties, even for a difference", () => {
    // (12,5 ± 0,1) cm − (4,2 ± 0,1) cm = (8,3 ± 0,2) cm
    const r = sumUncertainty([
      { value: 12.5, delta: 0.1, sign: 1 },
      { value: 4.2, delta: 0.1, sign: -1 },
    ]);
    expect(r.value).toBeCloseTo(8.3);
    expect(r.delta).toBeCloseTo(0.2);
  });
});

describe("productUncertainty", () => {
  it("adds relative uncertainties, times each power", () => {
    // ρ = m / V with m = 20,0 ± 0,1 g and V = 8,0 ± 0,2 mL
    const r = productUncertainty([
      { value: 20, delta: 0.1, power: 1 },
      { value: 8, delta: 0.2, power: -1 },
    ]);
    expect(r.value).toBeCloseTo(2.5);
    expect(r.relative).toBeCloseTo(0.005 + 0.025);
    expect(r.delta).toBeCloseTo(0.075);
  });

  it("counts a square twice", () => {
    // A = r² with r = 2,0 ± 0,1: ΔA/A = 2 × 0,05 = 0,10
    expect(productUncertainty([{ value: 2, delta: 0.1, power: 2 }]).relative).toBeCloseTo(0.1);
  });
});

describe("roundResult", () => {
  it("rounds Δ to one significant figure and the value to the same place", () => {
    expect(roundResult(12.3456, 0.0371)).toEqual({ value: "12,35", delta: "0,04" });
    expect(roundResult(2.5, 0.075)).toEqual({ value: "2,50", delta: "0,08" });
  });

  it("handles a Δ that rounds up to the next power of ten", () => {
    expect(roundResult(3.14159, 0.096)).toEqual({ value: "3,1", delta: "0,1" });
  });

  it("can keep two significant figures, and works with big numbers", () => {
    expect(roundResult(12.3456, 0.0371, 2)).toEqual({ value: "12,346", delta: "0,037" });
    expect(roundResult(1234, 37)).toEqual({ value: "1230", delta: "40" });
  });
});

describe("labProblem and percentText", () => {
  it("catches the usual mistakes in French", () => {
    expect(labProblem([], "sum")).toMatch(/au moins une/);
    expect(labProblem([{ value: NaN, delta: 1 }], "sum")).toMatch(/mal écrit/);
    expect(labProblem([{ value: 2, delta: -1 }], "sum")).toMatch(/négative/);
    expect(labProblem([{ value: 0, delta: 1 }], "product")).toMatch(/vaut 0/);
    expect(labProblem([{ value: 0, delta: 1 }], "sum")).toBeNull();
  });

  it("shows the relative uncertainty as a percent", () => {
    expect(percentText(0.03)).toBe("3,0 %");
    expect(percentText(0.25)).toBe("25 %");
    expect(percentText(null)).toBe("—");
  });
});

describe("review fixes", () => {
  it("rounds a negative value like the positive one (only the sign changes)", () => {
    expect(roundResult(2.25, 0.1)).toEqual({ value: "2,3", delta: "0,1" });
    expect(roundResult(-2.25, 0.1)).toEqual({ value: "−2,3", delta: "0,1" });
  });

  it("doesn't show computer noise when every Δ is 0", () => {
    // 0,1 + 0,2 is 0.30000000000000004 inside the computer.
    const r = sumUncertainty([
      { value: 0.1, delta: 0, sign: 1 },
      { value: 0.2, delta: 0, sign: 1 },
    ]);
    expect(roundResult(r.value, r.delta)).toEqual({ value: "0,3", delta: "0" });
  });

  it("refuses the square root of a negative value instead of showing NaN", () => {
    expect(labProblem([{ value: -4, delta: 0.1, power: 0.5 }], "product")).toMatch(/négati/);
    expect(labProblem([{ value: -4, delta: 0.1, power: 2 }], "product")).toBeNull();
    expect(labProblem([{ value: -4, delta: 0.1, power: -1 }], "product")).toBeNull();
  });

  it("writes the same percent the same way, even when rounding reaches 10 %", () => {
    // 9,96 % rounds to 10 %: it must look like 0,10 does, not "10,0 %".
    expect(percentText(0.0996)).toBe(percentText(0.1));
    expect(percentText(0.0996)).toBe("10 %");
    expect(percentText(0.0994)).toBe("9,9 %");
  });
});

describe("bug hunt (Dec 2026)", () => {
  it("rounds a Δ that ends in 5 up, like on paper (0,15 -> 0,2)", () => {
    // 0.15 / 0.1 is 1.4999999999999998 inside the computer, so it used to round DOWN to 0,1.
    expect(roundResult(2, 0.15)).toEqual({ value: "2,0", delta: "0,2" });
    expect(roundResult(4.5, 0.35)).toEqual({ value: "4,5", delta: "0,4" });
  });

  it("rounds a value that ends in 5 up, like on paper (1,005 -> 1,01)", () => {
    // 1.005 / 0.01 is 100.49999999999999 inside the computer.
    expect(roundResult(1.005, 0.01)).toEqual({ value: "1,01", delta: "0,01" });
    expect(roundResult(-1.005, 0.01)).toEqual({ value: "−1,01", delta: "0,01" });
  });

  it("works with a Δ of exactly one unit and with tiny values", () => {
    expect(roundResult(9.81, 1)).toEqual({ value: "10", delta: "1" });
    expect(roundResult(0.000123, 0.000004)).toEqual({ value: "0,000123", delta: "0,000004" });
  });

  it("a sum with only one measure keeps that measure as it is", () => {
    const r = sumUncertainty([{ value: 3.2, delta: 0.1, sign: -1 }]);
    expect(r.value).toBe(-3.2);
    expect(r.delta).toBe(0.1);
    expect(r.relative).toBeCloseTo(0.1 / 3.2);
  });

  it("a sum that comes out to 0 has no relative uncertainty (no division by 0)", () => {
    const r = sumUncertainty([
      { value: 5, delta: 0.1, sign: 1 },
      { value: 5, delta: 0.1, sign: -1 },
    ]);
    expect(r.relative).toBeNull();
    expect(percentText(r.relative)).toBe("—");
  });

  it("a square root counts half of the relative uncertainty", () => {
    // √A with A = 16 ± 0,8: ΔA/A = 5 %, so Δ√A/√A = 2,5 % and √A = 4,0 ± 0,1
    const r = productUncertainty([{ value: 16, delta: 0.8, power: 0.5 }]);
    expect(r.value).toBe(4);
    expect(r.relative).toBeCloseTo(0.025);
    expect(roundResult(r.value, r.delta)).toEqual({ value: "4,0", delta: "0,1" });
  });
});
