import { describe, expect, it } from "vitest";
import { fromConcentration, fromPH, phGenerator } from "./ph";
import { seeded } from "./random";
import { isClose, parseFrNumber } from "./tex";
import type { Exercise } from "./types";

const SEEDS = Array.from({ length: 400 }, (_, i) => i * 7919 + 1);
const accepts = (ex: Exercise, typed: string) => isClose(parseFrNumber(typed), ex.numeric!.value, ex.numeric!.tolerance, ex.numeric!.absolute);

/** The concentration written in the question: "3{,}2 \times 10^{-3}" -> { digits: 2, c: 0.0032 }. */
function readConcentration(prompt: string) {
  const [, m, e] = prompt.match(/([\d{},]+) \\times 10\^\{(-\d+)\}/)!;
  const mantissa = m.replace("{,}", ".");
  return { digits: mantissa.replace(".", "").length, c: Number(`${mantissa}e${e}`) };
}

describe("pH and pOH from a concentration", () => {
  it("is right for every acid and base, with as many decimals as significant figures", () => {
    const kinds = new Set<string>();
    for (const seed of SEEDS) {
      const ex = fromConcentration(seeded(seed));
      const { digits, c } = readConcentration(ex.prompt);
      const acid = /HCl|HNO_3/.test(ex.prompt);
      const asksPOH = ex.prompt.includes("son pOH");
      kinds.add(`${acid} ${asksPOH}`);
      // Found another way than in ph.ts: first [H3O+] (1e-14 / [OH-] for a base), then the log.
      const pH = -Math.log10(acid ? c : 1e-14 / c);
      expect(ex.numeric!.value, ex.prompt).toBeCloseTo(asksPOH ? 14 - pH : pH, 9);
      expect(c).toBeGreaterThanOrEqual(1e-4); // water's own ions don't matter
      expect(ex.answer.split(",")[1]).toHaveLength(digits);
      expect(ex.numeric!.unit).toBeUndefined();
      expect(accepts(ex, ex.answer), ex.answer).toBe(true);
      // Two units of the last decimal away is a mistake, not a rounding.
      const wrong = Number(ex.answer.replace(",", ".")) + 2 * 10 ** -digits;
      expect(accepts(ex, String(wrong)), ex.prompt).toBe(false);
    }
    expect(kinds.size).toBe(4);
  });
});

describe("[H3O+] from a pH", () => {
  it("is right, has as many significant figures as decimals, and can be typed like 3,2e-4", () => {
    for (const seed of SEEDS) {
      const ex = fromPH(seeded(seed));
      const pHText = ex.prompt.match(/pH de \$([\d{},]+)\$/)![1].replace("{,}", ".");
      const digits = pHText.split(".")[1].length;
      expect(-Math.log10(ex.numeric!.value)).toBeCloseTo(Number(pHText), 9);
      expect(ex.numeric!.powerOfTen).toBe(true);
      expect(ex.answer).toMatch(/^\d,\d+ × 10⁻[¹²³⁴⁵⁶⁷⁸⁹⁰]+ mol\/L$/);
      const typed = ex.numeric!.value.toExponential(digits - 1).replace(".", ",");
      expect(typed.split("e")[0].replace(",", "")).toHaveLength(digits);
      expect(ex.answer.startsWith(`${typed.split("e")[0]} ×`)).toBe(true);
      expect(accepts(ex, typed), `${typed} for pH ${pHText}`).toBe(true);
      // The wrong power of ten is never accepted.
      expect(accepts(ex, typed.replace(/-(\d+)$/, (_, e) => `-${Number(e) + 1}`))).toBe(false);
    }
  });
});

it("isClose: a plain distance when absolute is true, a percentage otherwise", () => {
  expect(isClose(2.5, 2.495, 0.01, true)).toBe(true);
  expect(isClose(12.1, 12, 0.01, true)).toBe(false);
  expect(isClose(12.1, 12, 0.01)).toBe(true);
});

describe("found by the review (Jan 2027)", () => {
  it("the last number shown before rounding really rounds to the answer", () => {
    for (let seed = 0; seed < 4000; seed++) {
      const ex = phGenerator.make(seeded(seed));
      const step = ex.solution.detaille.join(" ").replaceAll("{,}", ".");
      // A number ending in 50 would be ambiguous: 11,4150 looks like 11,42.
      expect(step, `seed ${seed}`).not.toMatch(/(= |= 10\^\{-[\d.]+\} = )\d+\.\d{2,}50(\$| \\times)/);
    }
  });

  it("reads a power of ten the way people write it", () => {
    for (const typed of ["2,5e-3", "2.5E-3", "2,5x10^-3", "2,5*10^-3", "2,5 × 10⁻³", "2,5e−3", "2,5e-3 mol/L", "0,0025"]) {
      expect(parseFrNumber(typed), typed).toBe(0.0025);
    }
    expect(parseFrNumber("10^-3")).toBe(0.001);
    for (const typed of ["x10", "2,5x", "2x3", "10^-3 g", "2,5 kg"]) expect(parseFrNumber(typed), typed).toBeNaN();
  });
});
