import { describe, expect, it } from "vitest";
import { DEFINITE_FORMS } from "./definite-integral";
import { seeded } from "./random";
import { isClose, parseFrNumber } from "./tex";

const SEEDS = Array.from({ length: 300 }, (_, i) => i * 7919 + 1);

/** Simpson's rule: the area under f, added up in thin slices (n must be even). No antiderivative needed. */
function simpson(f: (x: number) => number, a: number, b: number, n = 400): number {
  const h = (b - a) / n;
  let sum = f(a) + f(b);
  for (let i = 1; i < n; i += 1) sum += f(a + i * h) * (i % 2 === 1 ? 4 : 2);
  return (sum * h) / 3;
}

describe("intégrale définie", () => {
  it("Simpson's rule itself is right: x² from 0 to 3 is 9", () => {
    expect(simpson((x) => x * x, 0, 3)).toBeCloseTo(9, 9);
  });

  for (const form of DEFINITE_FORMS) {
    it(`${form.name}: the answer is the area found by Simpson's rule`, () => {
      for (const seed of SEEDS) {
        const ex = form(seeded(seed));
        const { f, F, from, to } = ex.check!;
        const { value, tolerance, unit } = ex.numeric!;
        expect(simpson(f, from, to), ex.prompt).toBeCloseTo(value, 6);
        expect(F(to) - F(from), ex.prompt).toBeCloseTo(value, 9);
        // Always an area: above zero, and the curve never goes under the axis.
        expect(value).toBeGreaterThan(0);
        for (let i = 0; i <= 20; i += 1) expect(f(from + ((to - from) * i) / 20)).toBeGreaterThan(-1e-9);
        // The answer we show is accepted when typed, and every level ends with it.
        expect(unit).toBeUndefined();
        expect(isClose(parseFrNumber(ex.answer), value, tolerance), ex.answer).toBe(true);
        const shown = ex.answer.replace(",", "{,}");
        expect(ex.solution.rapide.at(-1)).toContain(shown);
        expect(ex.solution.standard.at(-1)).toContain(shown);
        expect(ex.solution.detaille.join(" ")).toContain(shown);
      }
    });
  }
});
