// Calcul 2: definite integrals, with a number to type.
// Every answer is an area above zero, so you never need a minus sign
// (the number keyboard of an iPhone doesn't have one).

import { int, pick } from "./random";
import { add, frNumber, frac, mul, paren, sub, texFrac, texLinear, texNumber, texTerms, value, type Frac } from "./tex";
import type { Exercise, Generator } from "./types";

const R = String.raw;
const ASK = "Écris un nombre décimal (3 chiffres significatifs si tu arrondis).";
// 0.5 %: the exact value rounded to 3 significant figures is never further
// than that (worst case: 1,005 rounded to 1,00). There is only one rounding,
// at the end, so the 1 % of the chemistry exercises would be too generous.
const TOLERANCE = 0.005;
const THEOREM = R`$\int_a^b f(x)\,dx = F(b) - F(a)$`;

/** " = 12", or " ≈ 10,7" when 3 digits are not the exact value. */
function texResult(x: number): string {
  const exact = Math.abs(Number(x.toPrecision(3)) - x) < 1e-9;
  return `${exact ? "=" : R`\approx`} ${texNumber(x)}`;
}

/** The same, after an exact fraction: "\frac{32}{3} ≈ 10,7", but just "12" for a whole number. */
const texExact = (f: Frac) => (f.d === 1 ? texFrac(f) : `${texFrac(f)} ${texResult(value(f))}`);

/** F(b) - F(a) with parentheses around a negative F(a): "4 - (-2)". */
const texMinus = (top: Frac, bottom: Frac) => `${texFrac(top)} - ${bottom.n < 0 ? R`\left(${texFrac(bottom)}\right)` : texFrac(bottom)}`;

// A polynomial c2 x² + c1 x + c0 as three numbers, its antiderivative, and its value.
type Quadratic = [number, number, number];
const texQuadratic = ([c2, c1, c0]: Quadratic) => texTerms([{ c: c2, body: "x^{2}" }, { c: c1, body: "x" }, { c: c0, body: "" }]);
const texPrimitive = ([c2, c1, c0]: Quadratic) =>
  texTerms([{ c: frac(c2, 3), body: "x^{3}" }, { c: frac(c1, 2), body: "x^{2}" }, { c: c0, body: "x" }]);
const at = ([c2, c1, c0]: Quadratic, x: number) => c2 * x * x + c1 * x + c0;
/** The antiderivative at a whole number, as an exact fraction. */
const primitiveAt = ([c2, c1, c0]: Quadratic, x: number) =>
  add(add(mul(frac(c2, 3), frac(x ** 3)), mul(frac(c1, 2), frac(x ** 2))), frac(c0 * x));
const primitiveValue = ([c2, c1, c0]: Quadratic, x: number) => (c2 * x ** 3) / 3 + (c1 * x ** 2) / 2 + c0 * x;

/** Area under a parabola, between two whole numbers. */
function areaPolynomial(rand: () => number): Exercise {
  // With these numbers the parabola is always above the x axis for x ≥ 0
  // (the lowest case is x² - 2x + 2 = (x - 1)² + 1), so the integral IS the area.
  const f: Quadratic = [int(rand, 1, 3), int(rand, -2, 4), int(rand, 2, 6)];
  const a = int(rand, 0, 2);
  const b = a + int(rand, 1, 3);
  const top = primitiveAt(f, b);
  const bottom = primitiveAt(f, a);
  const area = sub(top, bottom);
  const integral = R`\int_{${a}}^{${b}} (${texQuadratic(f)})\,dx`;
  const bracket = R`\left[${texPrimitive(f)}\right]_{${a}}^{${b}}`;
  return {
    prompt: `Calcule l'aire sous la courbe $y = ${texQuadratic(f)}$, entre $x = ${a}$ et $x = ${b}$. ${ASK}`,
    answer: frNumber(value(area)),
    numeric: { value: value(area), tolerance: TOLERANCE },
    solution: {
      rapide: [`$${integral} = ${bracket} = ${texExact(area)}$`],
      standard: [
        `La courbe est au-dessus de l'axe des $x$, donc l'aire est $${integral}$.`,
        `Une primitive : $F(x) = ${texPrimitive(f)}$.`,
        `$F(${b}) - F(${a}) = ${texMinus(top, bottom)} = ${texExact(area)}$`,
      ],
      detaille: [
        `L'aire sous une courbe est une intégrale **définie** : elle a deux bornes, et la réponse est un nombre. Ici la courbe reste au-dessus de l'axe des $x$, donc l'aire est exactement $${integral}$.`,
        `Le théorème fondamental du calcul dit comment faire : ${THEOREM}, où $F$ est une primitive de $f$.`,
        `On trouve $F$ avec la règle des puissances, terme par terme (on ajoute 1 à l'exposant et on divise par le nouvel exposant) : $F(x) = ${texPrimitive(f)}$. Pas besoin de $+ C$ : il s'annulerait dans la soustraction.`,
        `Borne du haut : $F(${b}) = ${texFrac(top)}$.`,
        `Borne du bas : $F(${a}) = ${texFrac(bottom)}$.`,
        `On soustrait, toujours **haut moins bas** : $${texMinus(top, bottom)} = ${texExact(area)}$.`,
      ],
    },
    check: { f: (x) => at(f, x), F: (x) => primitiveValue(f, x), from: a, to: b },
  };
}

/** Area under k·e^{cx} between 0 and a whole number. */
function areaExp(rand: () => number): Exercise {
  const k = int(rand, 1, 4);
  const c = pick(rand, [-2, -1, 1, 2]);
  const b = int(rand, 1, 2);
  const coef = frac(k, c);
  const E = `e^{${texLinear(c, 0)}}`;
  const curve = texTerms([{ c: k, body: E }]);
  const F = texTerms([{ c: coef, body: E }]);
  const area = value(coef) * (Math.exp(c * b) - 1);
  const integral = R`\int_{0}^{${b}} ${curve}\,dx`;
  const top = texTerms([{ c: coef, body: `e^{${c * b}}` }]);
  const minus = texMinus(frac(0), coef).slice(1); // " - 2" or " - (-2)"
  const result = `${top}${minus} ${texResult(area)}`;
  return {
    prompt: `Calcule l'aire sous la courbe $y = ${curve}$, entre $x = 0$ et $x = ${b}$. ${ASK}`,
    answer: frNumber(area),
    numeric: { value: area, tolerance: TOLERANCE },
    solution: {
      rapide: [R`$${integral} = \left[${F}\right]_{0}^{${b}} = ${result}$`],
      standard: [
        `Une exponentielle est toujours positive, donc l'aire est $${integral}$.`,
        `Une primitive : $F(x) = ${F}$.`,
        `$F(${b}) - F(0) = ${result}$`,
      ],
      detaille: [
        `L'aire sous une courbe positive est une intégrale définie. Une exponentielle est toujours positive, donc l'aire est $${integral}$.`,
        `On utilise le théorème fondamental du calcul : ${THEOREM}, où $F$ est une primitive de $f$.`,
        c === 1
          ? `L'exponentielle $e^{x}$ est sa propre primitive : $F(x) = ${F}$.`
          : `Une primitive : $F(x) = ${F}$. On divise par $${c}$ parce que dériver $${E}$ fait sortir un facteur $${c}$ (règle de la chaîne).`,
        `Borne du haut : $F(${b}) = ${top}$.`,
        `Borne du bas : $F(0) = ${texFrac(coef)}$. Piège fréquent : $e^{0} = 1$, **pas** 0, donc ce terme compte.`,
        `On soustrait : $${result}$.`,
      ],
    },
    check: { f: (x) => k * Math.exp(c * x), F: (x) => value(coef) * Math.exp(c * x), from: 0, to: b },
  };
}

// Upper bounds where sine and cosine have a known value. `part` is the area
// under sin or cos from 0 to that angle; `end` is the value to remember there.
type Angle = { over: number; end: string; part: number };
const SIN_ANGLES: Angle[] = [
  // ∫ sin from 0 to t = 1 - cos(t)
  { over: 3, end: R`\frac{1}{2}`, part: 1 / 2 },
  { over: 2, end: "0", part: 1 },
  { over: 1, end: "-1", part: 2 },
];
const COS_ANGLES: Angle[] = [
  // ∫ cos from 0 to t = sin(t)
  { over: 6, end: R`\frac{1}{2}`, part: 1 / 2 },
  { over: 4, end: R`\frac{\sqrt{2}}{2}`, part: Math.SQRT2 / 2 },
  { over: 3, end: R`\frac{\sqrt{3}}{2}`, part: Math.sqrt(3) / 2 },
  { over: 2, end: "1", part: 1 },
];
const texPi = (over: number) => (over === 1 ? R`\pi` : R`\frac{\pi}{${over}}`);

/** Area under k·sin(cx) or k·cos(cx), from 0 to an angle with a known sine or cosine. */
function areaTrig(rand: () => number): Exercise {
  const isSin = rand() < 0.5;
  const k = int(rand, 1, 6);
  const c = int(rand, 1, 3);
  const angle = pick(rand, isSin ? SIN_ANGLES : COS_ANGLES);
  const cx = texLinear(c, 0);
  const curve = texTerms([{ c: k, body: isSin ? R`\sin(${cx})` : R`\cos(${cx})` }]);
  const coef = frac(isSin ? -k : k, c); // ∫ sin = -cos, ∫ cos = sin
  const other = isSin ? R`\cos` : R`\sin`;
  const F = texTerms([{ c: coef, body: `${other}(${cx})` }]);
  const b = texPi(angle.over * c); // cx = π/over, so x = π/(over·c)
  const area = (k / c) * angle.part;
  const integral = R`\int_{0}^{${b}} ${curve}\,dx`;
  const start = isSin ? "1" : "0"; // cos(0) = 1, sin(0) = 0
  const factor = coef.d === 1 && Math.abs(coef.n) === 1 ? (coef.n < 0 ? "-" : "") : texFrac(coef);
  const result = R`${factor}\left(${angle.end} - ${start}\right) ${texResult(area)}`;
  return {
    prompt: `Calcule l'aire sous la courbe $y = ${curve}$, entre $x = 0$ et $x = ${b}$ (en radians). ${ASK}`,
    answer: frNumber(area),
    numeric: { value: area, tolerance: TOLERANCE },
    solution: {
      rapide: [R`$${integral} = \left[${F}\right]_{0}^{${b}} = ${result}$`],
      standard: [
        `La courbe n'est jamais sous l'axe des $x$ entre ces bornes, donc l'aire est $${integral}$.`,
        `Une primitive : $F(x) = ${F}$.`,
        `$F\\left(${b}\\right) - F(0) = ${result}$`,
      ],
      detaille: [
        `Entre ces bornes, la courbe n'est jamais sous l'axe des $x$, donc l'aire est l'intégrale définie $${integral}$.`,
        `On utilise le théorème fondamental du calcul : ${THEOREM}, où $F$ est une primitive de $f$.`,
        `${isSin ? R`La dérivée de $\cos$ est $-\sin$, d'où le signe moins` : R`La dérivée de $\sin$ est $\cos$, donc pas de signe moins`} : $F(x) = ${F}$.${c === 1 ? "" : ` On divise par $${c}$ à cause de la règle de la chaîne.`}`,
        `Borne du haut : quand $x = ${b}$, ${c === 1 ? "on a" : `$${cx} = ${texPi(angle.over)}$ et`} $${other}\\left(${texPi(angle.over)}\\right) = ${angle.end}$.`,
        `Borne du bas : $${other}(0) = ${start}$.`,
        `On soustrait et on multiplie par le nombre devant : $${result}$. (Avec une calculatrice, mets-la en mode **radians**.)`,
      ],
    },
    check: {
      f: (x) => k * (isSin ? Math.sin(c * x) : Math.cos(c * x)),
      F: (x) => value(coef) * (isSin ? Math.cos(c * x) : Math.sin(c * x)),
      from: 0,
      to: Math.PI / (angle.over * c),
    },
  };
}

/** Area between a parabola and a line that cross at two whole numbers. */
function areaBetween(rand: () => number): Exercise {
  const a = int(rand, -3, 2);
  const b = a + int(rand, 2, 4);
  const m = int(rand, -3, 3);
  const k = int(rand, -4, 4);
  // parabola = line + s(x - a)(x - b): they are equal exactly at a and b.
  // s > 0: the parabola opens upward, so the line is on top between a and b.
  const s = pick(rand, [-2, -1, 1, 2]);
  const parabola: Quadratic = [s, m - s * (a + b), k + s * a * b];
  const line: Quadratic = [0, m, k];
  const [high, low] = s > 0 ? [line, parabola] : [parabola, line];
  const gap: Quadratic = [high[0] - low[0], high[1] - low[1], high[2] - low[2]];
  const top = primitiveAt(gap, b);
  const bottom = primitiveAt(gap, a);
  const area = sub(top, bottom);
  const P = texQuadratic(parabola);
  const L = texQuadratic(line);
  const integral = R`\int_{${a}}^{${b}} (${texQuadratic(gap)})\,dx`;
  const onTop = s > 0 ? "la droite" : "la parabole";
  const inside = a + 1; // a whole number between a and b, to see which one is higher
  return {
    prompt: `Calcule l'aire de la région entre la parabole $y = ${P}$ et la droite $y = ${L}$. ${ASK}`,
    answer: frNumber(value(area)),
    numeric: { value: value(area), tolerance: TOLERANCE },
    solution: {
      rapide: [
        `Les courbes se croisent en $x = ${a}$ et $x = ${b}$, et ${onTop} est au-dessus.`,
        `$${integral} = ${texExact(area)}$`,
      ],
      standard: [
        `Points d'intersection : $${P} = ${L}$ donne $x = ${a}$ et $x = ${b}$.`,
        `En $x = ${inside}$, la parabole vaut $${at(parabola, inside)}$ et la droite vaut $${at(line, inside)}$ : ${onTop} est au-dessus.`,
        `Aire $= ${integral}$ (courbe du haut moins courbe du bas).`,
        R`$= \left[${texPrimitive(gap)}\right]_{${a}}^{${b}} = ${texMinus(top, bottom)} = ${texExact(area)}$`,
      ],
      detaille: [
        `L'aire entre deux courbes, c'est l'intégrale de **la courbe du haut moins la courbe du bas**. Il faut donc trouver les bornes, puis savoir quelle courbe est en haut.`,
        `**Les bornes.** La région commence et finit où les courbes se croisent : $${P} = ${L}$. On met tout du même côté : $${texQuadratic([s, -s * (a + b), s * a * b])} = 0$.`,
        `Cette équation a deux solutions : $x = ${a}$ et $x = ${b}$. (Remplace $x$ pour vérifier.)`,
        `**Qui est en haut ?** On teste un $x$ entre les deux, par exemple $x = ${inside}$ : la parabole vaut $${at(parabola, inside)}$ et la droite vaut $${at(line, inside)}$. Donc ${onTop} est au-dessus.`,
        `**La soustraction.** $${paren(texQuadratic(high))} - ${/[-+]/.test(texQuadratic(low)) ? `(${texQuadratic(low)})` : texQuadratic(low)} = ${texQuadratic(gap)}$. Attention au signe moins : il change **tous** les signes de la courbe du bas.`,
        `**L'intégrale.** $${integral}$, avec la primitive $F(x) = ${texPrimitive(gap)}$.`,
        `$F(${b}) - F(${a}) = ${texMinus(top, bottom)} = ${texExact(area)}$.`,
        `Une aire est toujours positive. Si tu trouves un nombre négatif, tu as probablement inversé les deux courbes.`,
      ],
    },
    check: {
      // The distance between the two curves as written in the question, not
      // `gap`: the test then also catches a mistake in the subtraction.
      f: (x) => Math.abs(at(parabola, x) - at(line, x)),
      F: (x) => primitiveValue(gap, x),
      from: a,
      to: b,
    },
  };
}

export const DEFINITE_FORMS = [areaPolynomial, areaExp, areaTrig, areaBetween];

export const definiteIntegral: Generator = {
  id: "integrale-definie",
  subject: "Calcul 2",
  title: "Intégrale définie et aires",
  description: "Aire sous une courbe et aire entre deux courbes.",
  make: (rand) => pick(rand, DEFINITE_FORMS)(rand),
};
