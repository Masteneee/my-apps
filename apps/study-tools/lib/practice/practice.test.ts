import { describe, expect, it } from "vitest";
import { tokenize } from "../study/rich-text";
import { PARTS_FORMS, SUBST_FORMS, partsTrig } from "./calculus";
import { GENERATORS, findGenerator } from "./index";
import { LEVELS, LEVEL_HINTS, LEVEL_LABELS, cleanLevel, moreDetail } from "./levels";
import { int, seeded } from "./random";
import { frNumber, frac, isClose, parseFrNumber, texLinear, texNumber, texTerms } from "./tex";

const SEEDS = Array.from({ length: 150 }, (_, i) => i * 7919 + 1);

describe("random numbers you can replay", () => {
  it("the same seed gives the same exercise, another seed (usually) another one", () => {
    const g = findGenerator("parties")!;
    expect(g.make(seeded(42)).prompt).toBe(g.make(seeded(42)).prompt);
    const prompts = new Set(SEEDS.map((s) => g.make(seeded(s)).prompt));
    expect(prompts.size).toBeGreaterThan(50);
  });

  it("int stays in its range", () => {
    const rand = seeded(1);
    for (let i = 0; i < 1000; i++) {
      const n = int(rand, -3, 3);
      expect(n).toBeGreaterThanOrEqual(-3);
      expect(n).toBeLessThanOrEqual(3);
    }
  });
});

describe("LaTeX helpers", () => {
  it("writes sums without 1x, 0x or + -", () => {
    expect(texLinear(1, 0)).toBe("x");
    expect(texLinear(2, -3)).toBe("2x - 3");
    expect(texLinear(-1, 4)).toBe("-x + 4");
    expect(texTerms([{ c: frac(-1, 2), body: "e^{x}" }, { c: 0, body: "x" }, { c: frac(4, 2), body: "" }])).toBe("-\\frac{1}{2}e^{x} + 2");
  });

  it("writes and reads numbers the Québec way", () => {
    expect(frNumber(0.045678)).toBe("0,0457");
    expect(frNumber(1234.5)).toBe("1 230");
    expect(texNumber(12.345)).toBe("12{,}3");
    expect(parseFrNumber("12,5")).toBe(12.5);
    expect(parseFrNumber(" 1 250 ")).toBe(1250);
    expect(parseFrNumber("12.5")).toBe(12.5);
    expect(parseFrNumber("douze")).toBeNaN();
    expect(parseFrNumber("1,2,3")).toBeNaN();
    expect(isClose(36.1, 36.11, 0.01)).toBe(true);
    expect(isClose(37, 36.11, 0.01)).toBe(false);
  });
});

// The "math library" check: the derivative of the answer, computed with
// numbers, must give back the function under the integral, for many random
// exercises and many values of x.
describe("every Calcul 2 answer is right", () => {
  const forms = [...PARTS_FORMS, ...SUBST_FORMS];
  for (const form of forms) {
    it(`${form.name}: d/dx (answer) = integrand`, () => {
      for (const seed of SEEDS) {
        const ex = form(seeded(seed));
        const { f, F, from, to } = ex.check!;
        for (let i = 0; i <= 6; i++) {
          const x = from + ((to - from) * i) / 6;
          const h = 1e-5;
          const derivative = (F(x + h) - F(x - h)) / (2 * h);
          expect(derivative).toBeCloseTo(f(x), 3);
        }
      }
    });
  }
});

describe("Chimie answers", () => {
  it("stoichiometry: 2 H2 + O2 -> 2 H2O, checked by hand", () => {
    const isWaterFromHydrogen = (p: string) => p.includes("de dihydrogène") && p.includes("masse d'eau") && p.includes("2\\,\\mathrm{H_2} + \\mathrm{O_2}");
    const seed = SEEDS.find((s) => isWaterFromHydrogen(findGenerator("stoechiometrie")!.make(seeded(s)).prompt));
    expect(seed).toBeDefined();
    const ex = findGenerator("stoechiometrie")!.make(seeded(seed!));
    const grams = Number(ex.prompt.match(/\$([\d{,}]+)\\,\\mathrm\{g\}/)![1].replace("{,}", "."));
    // 2 mol of H2 give 2 mol of H2O: the same number of moles.
    expect(ex.numeric!.value).toBeCloseTo((grams / 2.02) * 18.02, 6);
    expect(ex.answer).toMatch(/^[\d ]+(,\d+)? g$/);
  });

  it("every typed answer has a unit and a 1 % tolerance, and the shown answer matches it", () => {
    for (const id of ["stoechiometrie", "conversions"]) {
      for (const seed of SEEDS) {
        const ex = findGenerator(id)!.make(seeded(seed));
        expect(ex.numeric!.tolerance).toBe(0.01);
        expect(ex.answer).toContain(ex.numeric!.unit);
        expect(isClose(parseFrNumber(ex.answer.split(" ").slice(0, -1).join(" ")), ex.numeric!.value, 0.01)).toBe(true);
      }
    }
  });
});

describe("explanation levels", () => {
  it("every exercise has all three levels, from shortest to longest", () => {
    for (const g of GENERATORS) {
      for (const seed of SEEDS.slice(0, 40)) {
        const { solution, prompt, answer } = g.make(seeded(seed));
        expect(solution.rapide.length).toBeGreaterThan(0);
        expect(solution.rapide.length).toBeLessThanOrEqual(solution.standard.length);
        expect(solution.standard.length).toBeLessThan(solution.detaille.length);
        // Every piece of text must parse (no unclosed $).
        for (const text of [prompt, answer, ...solution.rapide, ...solution.standard, ...solution.detaille]) {
          expect(text.split("$").length % 2, text).toBe(1);
          // A "\f" in a normal (not String.raw) string becomes a form feed and breaks \frac.
          expect(/[\f\b\t\v\r]/.test(text), text).toBe(false);
          expect(tokenize(text).length).toBeGreaterThan(0);
        }
      }
    }
  });

  it("'Je n'ai pas compris' goes to more detail, and stops at the most detailed", () => {
    expect(moreDetail("rapide")).toBe("standard");
    expect(moreDetail("standard")).toBe("detaille");
    expect(moreDetail("detaille")).toBeNull();
  });

  it("a saved level is checked", () => {
    expect(cleanLevel("detaille")).toBe("detaille");
    expect(cleanLevel("nimporte")).toBe("standard");
    expect(cleanLevel(null)).toBe("standard");
  });

  it("names and hints describe the explanation, never the student", () => {
    const words = [...LEVELS.map((l) => LEVEL_LABELS[l]), ...LEVELS.map((l) => LEVEL_HINTS[l])].join(" ").toLowerCase();
    for (const banned of ["faible", "fort", "moyen", "percentile", "%", "niveau", "élève", "débutant", "avancé", "lent"]) {
      expect(words).not.toContain(banned);
    }
  });
});

describe("bug hunt (Dec 2026)", () => {
  it("partsTrig: the step for the last integral has the right sign", () => {
    // ∫ a·(−cos(cx)/c) dx = −(a/c²)·sin(cx), and ∫ a·(sin(cx)/c) dx = −(a/c²)·cos(cx):
    // both are NEGATIVE. The sine case used to show it with a + sign.
    let sines = 0;
    for (const seed of SEEDS) {
      const ex = partsTrig(seeded(seed));
      const isSin = ex.prompt.includes("\\sin");
      if (isSin) sines += 1;
      for (const step of [ex.solution.standard[3], ex.solution.detaille[5]]) {
        const inner = step.split("dx = ")[1];
        expect(inner.startsWith("-"), step).toBe(true);
        expect(inner).toContain(isSin ? "\\sin" : "\\cos");
      }
    }
    expect(sines).toBeGreaterThan(0);
  });

  it("chemistry answers really have 3 significant figures (36 km/h = 10,0 m/s, not 10)", () => {
    const sigFigs = (answer: string) => answer.split(" ").slice(0, -1).join("").replace(",", "").replace(/^0+/, "").length;
    for (const id of ["stoechiometrie", "conversions"]) {
      for (const seed of SEEDS) {
        const ex = findGenerator(id)!.make(seeded(seed));
        expect(sigFigs(ex.answer), ex.answer).toBe(3);
      }
    }
    expect(frNumber(10, 3, true)).toBe("10,0");
    expect(frNumber(0.5, 3, true)).toBe("0,500");
    expect(texNumber(4.5, 3, true)).toBe("4{,}50");
    // Without the third argument nothing changes (the numbers in the questions stay as they were).
    expect(frNumber(10)).toBe("10");
  });

  it("reads numbers typed with a minus sign, a plus sign or no leading zero", () => {
    expect(parseFrNumber("-2,5")).toBe(-2.5);
    expect(parseFrNumber("+3")).toBe(3);
    expect(parseFrNumber(",5")).toBe(0.5);
    expect(parseFrNumber("1,5e3")).toBe(1500);
    expect(parseFrNumber("")).toBeNaN();
    expect(parseFrNumber("12 g")).toBeNaN();
  });
});
