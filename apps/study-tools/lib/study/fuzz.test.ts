// Bug hunt 4: fuzzing (Dec 2026). "Fuzzing" = throwing thousands of strange
// inputs at a function (random text, emoji, huge numbers...) to find the ones
// that break it. The "bug:" tests are the smallest inputs that broke something;
// each failed before its fix. The "fuzz:" tests at the end use a SEEDED random
// generator, so they throw the same inputs every run (no flaky tests).
import { describe, expect, it } from "vitest";
import { decodeImportFile, parseCardsCsv } from "./csv";
import { tokenize } from "./rich-text";
import { renderMath } from "./math";
import { parseFrNumber } from "../practice/tex";
import { labProblem, productUncertainty, resultProblem, roundResult, sumUncertainty } from "../lab/uncertainty";
import { GENERATORS } from "../practice";
import { seeded } from "../practice/random";
import { createMemoryStorage } from "../auth/mock";
import { createMockStudyStore, dataKey } from "./mock";

// Random text made of pieces that often break parsers: separators, quotes,
// markup characters, emoji, accents, a right-to-left mark, lone surrogates...
const PIECES = ["", " ", "\t", "\n", "\r\n", ",", ";", '"', '""', "$", "$$", "\\$", "*", "**", "`", "#", "#separator:tab", "😀", "é", "\u0301", "\u202E", "مرحبا", "<br>", "&amp;", "1,5", "-", "e", "\\frac{", "\uD800", "a", "0"];
function randomText(rand: () => number, pieces = 30): string {
  let text = "";
  const n = Math.floor(rand() * pieces);
  for (let i = 0; i < n; i += 1) {
    text += rand() < 0.7 ? PIECES[Math.floor(rand() * PIECES.length)] : String.fromCharCode(Math.floor(rand() * 0x10000));
  }
  return text;
}

describe("bug hunt 4: fuzzing (Dec 2026)", () => {
  it("bug: Excel's « Texte Unicode » file (UTF-16) is read as text, not as ÿþ and empty characters", () => {
    // Excel's "Texte Unicode (*.txt)" = UTF-16 little-endian, starting with the bytes FF FE.
    const le = new Uint8Array([0xff, 0xfe, 0x44, 0x00, 0xe9, 0x00, 0x09, 0x00, 0x34, 0x00]); // "Dé\t4"
    expect(decodeImportFile(le)).toBe("Dé\t4");
    const be = new Uint8Array([0xfe, 0xff, 0x00, 0x44, 0x00, 0xe9]); // "Dé", big-endian
    expect(decodeImportFile(be)).toBe("Dé");
    expect(parseCardsCsv(decodeImportFile(le)).cards).toEqual([{ front: "Dé", back: "4" }]);
  });

  it("bug: an invisible null character in a card no longer shows up as a $ sign", () => {
    expect(tokenize("a\u0000b")).toEqual([{ kind: "text", value: "ab" }]);
    expect(tokenize("\\$5 et \u0000")).toEqual([{ kind: "text", value: "$5 et " }]);
  });

  it("bug: deeply nested math shows an error instead of crashing the page", () => {
    // 800 nested exponents = 3,200 characters, under the 4,000-character card limit.
    // KaTeX runs out of stack ("Maximum call stack size exceeded"), a RangeError
    // that throwOnError: false doesn't catch.
    const html = renderMath("x^{".repeat(800) + "}".repeat(800), false);
    expect(html).toContain("katex-error");
    expect(renderMath("{".repeat(4000), true)).toContain("katex-error");
  });

  it("bug: the error text of broken math is escaped (no HTML from a card runs)", () => {
    const html = renderMath("x^{".repeat(800) + "<img src=x onerror=alert(1)>" + "}".repeat(800), false);
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img");
  });

  it("bug: a long number typed in a box is read quickly (no slow regex)", () => {
    const start = performance.now();
    expect(parseFrNumber("1".repeat(10_000) + "x")).toBeNaN();
    expect(performance.now() - start).toBeLessThan(50);
    // Still reads what it read before.
    expect(parseFrNumber("12,5")).toBe(12.5);
    expect(parseFrNumber("12.")).toBe(12);
    expect(parseFrNumber(",5")).toBe(0.5);
    expect(parseFrNumber("1 250")).toBe(1250);
    expect(parseFrNumber("6,6e-34")).toBeCloseTo(6.6e-34, 40);
    expect(parseFrNumber("1.2.3")).toBeNaN();
  });

  it("bug: a tiny uncertainty (1e-200) gives a message instead of crashing the Labo page", () => {
    // Before: roundResult threw "toFixed() digits argument must be between 0 and 100".
    const result = sumUncertainty([{ value: 3, delta: 1e-200, sign: 1 }]);
    expect(resultProblem(result)).toMatch(/trop petite/);
  });

  it("bug: a result too big to write (1e200 squared) gives a message, not 'Infinity'", () => {
    const terms = [{ value: 1e200, delta: 1, power: 2 }];
    expect(labProblem(terms, "product")).toBeNull();
    expect(resultProblem(productUncertainty(terms))).toMatch(/trop grand/);
    expect(resultProblem(sumUncertainty([{ value: 1e308, delta: 1, sign: 1 }, { value: 1e308, delta: 1, sign: 1 }]))).toMatch(/trop grand/);
    // 10^21 and up: toFixed switches to "1e+21" and the value isn't rounded any more.
    expect(resultProblem(sumUncertainty([{ value: 1.36e21, delta: 1000, sign: 1 }]))).toMatch(/trop grand/);
  });

  it("normal lab results have no problem", () => {
    expect(resultProblem(productUncertainty([{ value: 6.626e-34, delta: 0.001e-34, power: 1 }]))).toBeNull();
    expect(resultProblem(sumUncertainty([{ value: 12.3456, delta: 0.0371, sign: 1 }]))).toBeNull();
    expect(resultProblem(sumUncertainty([{ value: 0, delta: 0, sign: 1 }]))).toBeNull();
  });

  it("bug: demo data with a list set to null (edited by hand) still opens", async () => {
    const storage = createMemoryStorage();
    storage.setItem(dataKey("u"), JSON.stringify({ courses: [], decks: null, cards: "x", reviews: {}, slots: 3 }));
    const store = createMockStudyStore(storage, "u");
    await expect(store.listDecks("c")).resolves.toEqual([]);
    await expect(store.listCards("d")).resolves.toEqual([]);
    await expect(store.listSlots()).resolves.toEqual([]);
  });

  it("fuzz: CSV import never throws and every card respects the limits", () => {
    const rand = seeded(1);
    for (let i = 0; i < 1500; i += 1) {
      const result = parseCardsCsv(randomText(rand, 60));
      for (const card of result.cards) {
        expect(card.front.length).toBeGreaterThan(0);
        expect(card.back.length).toBeGreaterThan(0);
        expect(card.front.length).toBeLessThanOrEqual(4000);
      }
    }
  });

  it("fuzz: random bytes always decode to text", () => {
    const rand = seeded(2);
    for (let i = 0; i < 500; i += 1) {
      const bytes = Uint8Array.from({ length: Math.floor(rand() * 40) }, () => Math.floor(rand() * 256));
      expect(typeof decodeImportFile(bytes)).toBe("string");
    }
  });

  it("fuzz: text without markup comes back exactly as typed", () => {
    const rand = seeded(3);
    for (let i = 0; i < 1500; i += 1) {
      const text = randomText(rand).replace(/[$*`\n\\\u0000]/g, "");
      const tokens = tokenize(text);
      expect(tokens.map((t) => ("value" in t ? t.value : "")).join("")).toBe(text);
    }
  });

  it("fuzz: lab results are never NaN or Infinity, and never crash", () => {
    const rand = seeded(4);
    const sizes = [0, 1e-300, 1e-120, 1e-34, 0.15, 1.005, 2.25, 3, 1e15, 1e21, 1e200, 1e308];
    const any = () => sizes[Math.floor(rand() * sizes.length)] * (rand() < 0.5 ? -1 : 1) * (0.5 + rand());
    for (let i = 0; i < 3000; i += 1) {
      const terms = Array.from({ length: 1 + Math.floor(rand() * 3) }, () => ({ value: any(), delta: Math.abs(any()), power: [1, -1, 2, 3, 0.5][Math.floor(rand() * 5)], sign: (rand() < 0.5 ? 1 : -1) as 1 | -1 }));
      for (const rule of ["sum", "product"] as const) {
        if (labProblem(terms, rule)) continue;
        const result = rule === "sum" ? sumUncertainty(terms) : productUncertainty(terms);
        if (resultProblem(result)) continue;
        const shown = roundResult(result.value, result.delta, rand() < 0.5 ? 1 : 2);
        expect(shown.value + shown.delta).not.toMatch(/NaN|Infinity|undefined/);
        // With an uncertainty, the value is always written as a plain decimal.
        if (result.delta > 0) expect(shown.value + shown.delta).not.toMatch(/e/);
      }
    }
  });

  it("fuzz: exercises from extreme seeds never show NaN, undefined or Infinity", () => {
    const seeds = [0, 1, 2 ** 32 - 1, 2 ** 32, 2 ** 53 - 1, 1e300, ...Array.from({ length: 60 }, (_, i) => i * 104729)];
    for (const generator of GENERATORS) {
      for (const seed of seeds) {
        const exercise = generator.make(seeded(seed));
        const text = [exercise.prompt, exercise.answer, ...Object.values(exercise.solution).flat()].join("\n");
        expect(text).not.toMatch(/NaN|undefined|Infinity|null/);
        if (exercise.numeric) expect(Number.isFinite(exercise.numeric.value)).toBe(true);
      }
    }
  });
});
