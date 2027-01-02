import { describe, expect, it } from "vitest";
import { distinctRoots, repeatedRoot } from "./partial-fractions";
import { seeded } from "./random";

const SEEDS = Array.from({ length: 300 }, (_, i) => i * 7919 + 1);

/** Turns the LaTeX these exercises use into a JavaScript function, to test the text the student READS. */
function fromTex(tex: string): (x: number) => number {
  const js = tex
    .replace(/\\ln\|([^|]+)\|/g, "*L($1)") // ln|x - 2|
    .replace(/\\frac\{([^{}]+)\}\{((?:[^{}]|\{\d\})+)\}/g, "(($1)/($2))")
    .replace(/\^\{2\}/g, "**2")
    .replace(/(\d)([x(])/g, "$1*$2") // 2x and 3(x - 1)
    .replace(/([x)])\(/g, "$1*(") // x(x - 2) and (x - 1)(x - 3)
    .replace(/(^|[-+] |-)\*L/g, "$1L"); // no number in front of ln
  return new Function("x", `const L = (t) => Math.log(Math.abs(t)); return ${js};`) as (x: number) => number;
}

describe("fractions partielles", () => {
  for (const form of [distinctRoots, repeatedRoot]) {
    it(`${form.name}: the derivative of the answer, as written, is the fraction as written`, () => {
      for (const seed of SEEDS) {
        const ex = form(seeded(seed));
        const { f, F, from, to } = ex.check!;
        const shownF = fromTex(ex.answer.slice(1, -1).replace(" + C", ""));
        const shownf = fromTex(ex.prompt.match(/\\int (.+)\\,dx/)![1]);
        // x = -20.5 is to the left of every root: there ln needs its absolute value.
        for (const x of [-20.5, from, (from + to) / 2, to]) {
          const h = 1e-5;
          expect(shownf(x), ex.prompt).toBeCloseTo(f(x), 8);
          expect(shownF(x), ex.answer).toBeCloseTo(F(x), 8);
          expect((F(x + h) - F(x - h)) / (2 * h), ex.prompt).toBeCloseTo(f(x), 4);
        }
        // The split shown in the solution equals the fraction too.
        const split = ex.solution.rapide[0].slice(1, -1).split(" = ")[1];
        expect(fromTex(split)(to), split).toBeCloseTo(f(to), 8);
      }
    });
  }
});
