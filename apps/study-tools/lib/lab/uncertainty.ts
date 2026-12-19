// Labo : propager les incertitudes (lab uncertainty), the two rules used in
// most cégep labs. Pure functions, tested in uncertainty.test.ts.
// The page is app/labo/page.tsx and components/LabView.tsx.
//
// Rule 1, sums and differences: R = A + B - C
//   the ABSOLUTE uncertainties add up: ΔR = ΔA + ΔB + ΔC
// Rule 2, products, quotients and powers: R = A² × B / C
//   the RELATIVE uncertainties add up, each times its power:
//   ΔR / R = 2·ΔA/A + ΔB/B + ΔC/C
// (Some teachers use the "méthode des extrêmes" instead: the page says to check.)

export type SumTerm = { value: number; delta: number; sign: 1 | -1 };
export type ProductTerm = { value: number; delta: number; power: number };

export type LabResult = {
  value: number;
  delta: number;
  relative: number | null; // ΔR / |R|, null when R is 0
};

/** Rule 1. Every Δ must be 0 or more (checked by labProblem first). */
export function sumUncertainty(terms: SumTerm[]): LabResult {
  const value = terms.reduce((total, t) => total + t.sign * t.value, 0);
  const delta = terms.reduce((total, t) => total + t.delta, 0);
  return { value, delta, relative: value === 0 ? null : delta / Math.abs(value) };
}

/** Rule 2. No value may be 0 (you can't divide by it, and ΔA/A has no meaning). */
export function productUncertainty(terms: ProductTerm[]): LabResult {
  const value = terms.reduce((total, t) => total * t.value ** t.power, 1);
  const relative = terms.reduce((total, t) => total + Math.abs(t.power) * (t.delta / Math.abs(t.value)), 0);
  return { value, delta: Math.abs(value) * relative, relative };
}

/** What's wrong with the rows, in French, or null if they're fine. */
/** Shared with the lab page, which shows it as soon as a box isn't a number. */
export const BAD_NUMBER = "Un nombre est mal écrit (exemple : 2,45).";

export function labProblem(terms: { value: number; delta: number; power?: number }[], rule: "sum" | "product"): string | null {
  if (terms.length === 0) return "Ajoute au moins une mesure.";
  if (terms.some((t) => !Number.isFinite(t.value) || !Number.isFinite(t.delta))) return BAD_NUMBER;
  if (terms.some((t) => t.delta < 0)) return "Une incertitude ne peut pas être négative.";
  if (rule === "product" && terms.some((t) => t.value === 0)) return "Une mesure vaut 0 : la règle des produits ne s'applique pas.";
  // (−4)^0.5 is NaN in JavaScript: a square root of a negative number has no real answer.
  if (rule === "product" && terms.some((t) => t.value < 0 && t.power !== undefined && !Number.isInteger(t.power)))
    return "Pas de racine carrée d'une mesure négative.";
  return null;
}

/**
 * Can the page write this result? null if yes, a French message if not.
 * roundResult writes numbers with toFixed, which throws past 100 decimals
 * (an uncertainty like 1e-200 crashed the page) and switches to "1e+21"
 * from 10^21 up. The limit is 10^20 to leave room for rounding up (9,6 × 10^20
 * rounds to 10^21). A result can also overflow to Infinity (1e200 squared).
 * Bug hunt 4 (Dec 2026).
 */
export function resultProblem(result: LabResult): string | null {
  const tooBig = (x: number) => !Number.isFinite(x) || Math.abs(x) >= 1e20;
  if (tooBig(result.value) || tooBig(result.delta)) return "Le résultat est trop grand pour être écrit ici. Change d'unité (ex. km au lieu de m).";
  if (result.delta > 0 && result.delta < 1e-90) return "L'incertitude est trop petite pour être écrite ici. Change d'unité (ex. mg au lieu de kg).";
  return null;
}

/** 2.5 -> "2,5" (French decimal comma). */
function fr(text: string): string {
  return text.replace(".", ",").replace("-", "−");
}

/**
 * The usual presentation: the uncertainty rounded to `digits` significant
 * figures (1 by default), and the value rounded to the SAME decimal place.
 * roundResult(12.3456, 0.0371) -> { value: "12,35", delta: "0,04" }
 */
export function roundResult(value: number, delta: number, digits: 1 | 2 = 1): { value: string; delta: string } {
  // toPrecision(12) hides the computer's tiny noise: 0,1 + 0,2 is stored as 0.30000000000000004.
  if (delta === 0) return { value: fr(String(Number(value.toPrecision(12)))), delta: "0" };
  // place = the power of ten of the last digit we keep (−2 means hundredths).
  let place = Math.floor(Math.log10(delta)) - (digits - 1);
  // How many "units of the last digit" x is: 0,15 with place −1 is 1,5 units.
  // Dividing adds computer noise (0.15 / 0.1 = 1.4999999999999998, which rounds
  // DOWN), so toPrecision(12) cleans it first: 1,5 then rounds up, like on paper.
  const units = (x: number) => Number((x / 10 ** place).toPrecision(12));
  // 0.096 rounds to 0.10: one more digit appeared, so keep one place fewer.
  if (Math.round(units(delta)) >= 10 ** digits) place += 1;
  const decimals = Math.max(0, -place);
  // Round the size and put the sign back: Math.round(-22.5) gives -22 (it goes UP, toward +∞),
  // so −2,25 would become −2,2 while 2,25 becomes 2,3.
  const roundTo = (x: number) => Math.sign(x) * Math.round(units(Math.abs(x))) * 10 ** place;
  return { value: fr(roundTo(value).toFixed(decimals)), delta: fr(roundTo(delta).toFixed(decimals)) };
}

/** "1,8 %" for the relative uncertainty. */
export function percentText(relative: number | null): string {
  if (relative === null) return "—";
  const percent = relative * 100;
  // Round FIRST, then choose the decimals: 9,96 % rounds to 10,0 %, and that
  // must look like every other 10 % ("10 %"), not "10,0 %".
  const oneDecimal = percent.toFixed(1);
  return `${fr(Number(oneDecimal) < 10 ? oneDecimal : percent.toFixed(0))} %`;
}
