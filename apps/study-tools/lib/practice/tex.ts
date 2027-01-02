// Small helpers to write math as LaTeX without "1x", "+ -3" or "0x" in it.

/** A fraction, always simplified, with the sign on top: -3/4 is { n: -3, d: 4 }. */
export type Frac = { n: number; d: number };

function gcd(a: number, b: number): number {
  return b === 0 ? Math.abs(a) : gcd(b, a % b);
}

export function frac(n: number, d = 1): Frac {
  if (d === 0) throw new Error("division par zéro");
  const g = gcd(n, d) || 1;
  const sign = d < 0 ? -1 : 1;
  return { n: (sign * n) / g, d: (sign * d) / g };
}
export const mul = (a: Frac, b: Frac) => frac(a.n * b.n, a.d * b.d);
export const add = (a: Frac, b: Frac) => frac(a.n * b.d + b.n * a.d, a.d * b.d);
export const sub = (a: Frac, b: Frac) => add(a, frac(-b.n, b.d));
export const value = (f: Frac) => f.n / f.d;

/** 3 -> "3", -1/2 -> "-\frac{1}{2}". */
export function texFrac(f: Frac): string {
  const sign = f.n < 0 ? "-" : "";
  const n = Math.abs(f.n);
  return f.d === 1 ? `${sign}${n}` : `${sign}\\frac{${n}}{${f.d}}`;
}

/**
 * A sum of terms like 2x - \frac{1}{3}e^{x} + 5. A coefficient of 1 is not
 * written ("x", not "1x"), zero terms disappear, and "+ -" becomes "-".
 */
export function texTerms(terms: { c: Frac | number; body: string }[]): string {
  let out = "";
  for (const term of terms) {
    const c = typeof term.c === "number" ? frac(term.c) : term.c;
    if (c.n === 0) continue;
    const abs = { n: Math.abs(c.n), d: c.d };
    const coef = term.body && abs.n === 1 && abs.d === 1 ? "" : texFrac(abs);
    const piece = coef + term.body;
    out += out === "" ? (c.n < 0 ? "-" : "") + piece : (c.n < 0 ? " - " : " + ") + piece;
  }
  return out || "0";
}

/** ax + b as LaTeX: (2, 3) -> "2x + 3", (1, 0) -> "x", (-1, 4) -> "-x + 4". */
export function texLinear(a: number, b: number, x = "x"): string {
  return texTerms([
    { c: a, body: x },
    { c: b, body: "" },
  ]);
}

/** Wraps in parentheses only when needed: "x" stays "x", "x + 1" becomes "(x + 1)". */
export function paren(tex: string): string {
  return /[+]| - /.test(tex) ? `(${tex})` : tex;
}

// ---------- Numbers, written the Québec way ----------

/**
 * 1234.567 with 3 significant figures -> "1 230"; 0.04567 -> "0,0457".
 * keepZeros: for an answer "with 3 significant figures", the zeros at the end
 * ARE significant, so 10 is written "10,0" and 4.5 "4,50". Without it, Intl
 * drops them ("10"), which is fine for numbers in a question.
 */
export function frNumber(x: number, digits = 3, keepZeros = false): string {
  return new Intl.NumberFormat("fr-CA", { maximumSignificantDigits: digits, minimumSignificantDigits: keepZeros ? digits : undefined })
    .format(x)
    .replace(/\s/g, " ");
}

/** The same number for inside $...$: the comma needs braces in LaTeX ({,}), spaces become \,. */
export function texNumber(x: number, digits = 3, keepZeros = false): string {
  return frNumber(x, digits, keepZeros).replace(",", "{,}").replace(/ /g, "\\,");
}

/**
 * Reads what you typed: "12,5", "12.5" and "1 250" all work. NaN if it isn't a number.
 * A power of ten can be written like on paper too: "3,2e-4", "3,2x10^-4" or "3,2 × 10⁻⁴".
 */
export function parseFrNumber(text: string): number {
  const clean = text
    .replace(/\s/g, "")
    .replace(/mol\/L$/i, "") // the unit is already in the label
    .replace(",", ".")
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, (c) => String("⁰¹²³⁴⁵⁶⁷⁸⁹".indexOf(c)))
    .replace(/[−–⁻]/g, "-") // the real minus signs, which phones like to type
    .replace(/[x×*·]10\^?(?=[-+]?\d)/i, "e")
    .replace(/^10\^/, "1e"); // "10^-3" alone is 1 × 10^-3
  // Bug hunt 4: the old pattern \d+\.?\d* could split "111...1" between \d+ and \d*
  // in thousands of ways before saying no (10,000 digits took 0,1 s). \d+(\.\d*)?
  // has only one way to match the same numbers, so it answers right away.
  return /^[-+]?(\d+(\.\d*)?|\.\d+)(e[-+]?\d+)?$/i.test(clean) ? Number(clean) : NaN;
}

/** Close enough? tolerance is a fraction (0.01 = within 1 %), or a plain distance if absolute is true. */
export function isClose(typed: number, right: number, tolerance: number, absolute = false): boolean {
  return Number.isFinite(typed) && Math.abs(typed - right) <= (absolute ? tolerance : tolerance * Math.abs(right));
}
