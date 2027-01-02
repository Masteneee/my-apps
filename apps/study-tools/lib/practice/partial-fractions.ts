// Calcul 2: partial fractions ("fractions partielles").
// We work BACKWARDS: pick nice numbers A and B first, then build the fraction
// that gives them. That way the answer is always clean.

import { int, nonZero, pick } from "./random";
import { frac, mul, paren, texFrac, texLinear, texTerms, value, type Frac } from "./tex";
import type { Exercise, Generator } from "./types";

const R = String.raw;
const LN = R`$\int \frac{dx}{x - r} = \ln|x - r| + C$`;
const CHECK = "**Vérification :** dérive ta réponse et mets tout au même dénominateur, tu dois retrouver la fraction du départ.";

/** A sum of fractions: 3/(x - 1) - 1/(2(x + 4)). The sign goes in front, never on top. */
function texFractions(terms: { c: Frac; bottom: string }[]): string {
  return terms
    .map(({ c, bottom }, i) => {
      const sign = c.n < 0 ? (i === 0 ? "-" : " - ") : i === 0 ? "" : " + ";
      return R`${sign}\frac{${Math.abs(c.n)}}{${c.d === 1 ? bottom : c.d + paren(bottom)}}`;
    })
    .join("");
}

/** ∫ (px + q) / ((x - a)(x - b)) dx, with a ≠ b */
function distinctRoots(rand: () => number): Exercise {
  let a = int(rand, -4, 4);
  let b = a + nonZero(rand, -5, 5);
  if (b === 0) [a, b] = [b, a]; // write x(x - 2), not (x - 2)x

  let p: number, q: number, A: Frac, B: Frac;
  if (rand() < 0.35) {
    // Only a number on top, like 1/((x - 1)(x - 3)): A and B are often fractions.
    p = 0;
    q = int(rand, 1, 4);
    A = frac(q, a - b);
    B = frac(-q, a - b);
  } else {
    // A(x - b) + B(x - a) = (A + B)x - (Ab + Ba)
    const wholeA = nonZero(rand, -4, 4);
    const wholeB = nonZero(rand, -4, 4);
    A = frac(wholeA);
    B = frac(wholeB);
    p = wholeA + wholeB;
    q = -(wholeA * b + wholeB * a);
  }

  const top = texLinear(p, q);
  const Xa = texLinear(1, -a); // the factor x - a
  const Xb = texLinear(1, -b);
  const fraction = R`\frac{${top}}{${paren(Xa)}${paren(Xb)}}`;
  const integral = R`\int ${fraction}\,dx`;
  const split = texFractions([{ c: A, bottom: Xa }, { c: B, bottom: Xb }]);
  const answer = `$${texTerms([{ c: A, body: R`\ln|${Xa}|` }, { c: B, body: R`\ln|${Xb}|` }])} + C$`;
  // What is left of "px + q = A(x - b) + B(x - a)" when x = a, then when x = b.
  const atA = `${p * a + q} = ${texTerms([{ c: a - b, body: "A" }])}`;
  const atB = `${p * b + q} = ${texTerms([{ c: b - a, body: "B" }])}`;
  const shape = R`${fraction} = \frac{A}{${Xa}} + \frac{B}{${Xb}}`;
  const noBottom = `${top} = A${paren(Xb)} + B${paren(Xa)}`;
  return {
    prompt: `Calcule $${integral}$.`,
    answer,
    solution: {
      rapide: [`$${fraction} = ${split}$`, `Résultat : ${answer}`],
      standard: [
        `Le bas a deux facteurs différents, donc $${shape}$.`,
        `On multiplie tout par le dénominateur : $${noBottom}$.`,
        `Avec $x = ${a}$ : $${atA}$, donc $A = ${texFrac(A)}$. Avec $x = ${b}$ : $${atB}$, donc $B = ${texFrac(B)}$.`,
        R`$${integral} = \int \left(${split}\right)dx$`,
        `Résultat : ${answer}`,
      ],
      detaille: [
        `On ne connaît pas de primitive directe de cette fraction, mais on sait intégrer $\\frac{1}{x - r}$. L'idée est donc de **couper la fraction en deux morceaux simples**. C'est possible parce que le degré du haut est plus petit que le degré du bas (sinon, il faudrait d'abord faire une division).`,
        `Le bas est un produit de deux facteurs différents, $${Xa}$ et $${Xb}$. On écrit une fraction pour chacun, avec des nombres $A$ et $B$ à trouver : $${shape}$.`,
        `On multiplie les deux côtés par $${paren(Xa)}${paren(Xb)}$ pour enlever les fractions : $${noBottom}$.`,
        `Cette égalité est vraie pour **tous** les $x$, alors on choisit ceux qui nous arrangent. Avec $x = ${a}$, le terme en $B$ disparaît : $${atA}$, donc $A = ${texFrac(A)}$.`,
        `Avec $x = ${b}$, c'est le terme en $A$ qui disparaît : $${atB}$, donc $B = ${texFrac(B)}$.`,
        R`On remplace : $${integral} = \int \left(${split}\right)dx$.`,
        `On intègre chaque morceau avec ${LN}. La valeur absolue est nécessaire : $x - r$ peut être négatif, et le logarithme d'un nombre négatif n'existe pas.`,
        `Résultat : ${answer}.`,
        CHECK,
      ],
    },
    check: {
      f: (x) => (p * x + q) / ((x - a) * (x - b)),
      F: (x) => value(A) * Math.log(Math.abs(x - a)) + value(B) * Math.log(Math.abs(x - b)),
      // To the right of both roots: no division by zero there.
      from: Math.max(a, b) + 1,
      to: Math.max(a, b) + 4,
    },
  };
}

/** ∫ (px + q) / (x - a)² dx */
function repeatedRoot(rand: () => number): Exercise {
  const a = nonZero(rand, -5, 5);
  const A = nonZero(rand, -4, 4);
  const B = nonZero(rand, -6, 6);
  // A(x - a) + B = Ax + (B - Aa)
  const q = B - A * a;
  const top = texLinear(A, q);
  const X = texLinear(1, -a);
  const square = `(${X})^{2}`;
  const fraction = R`\frac{${top}}{${square}}`;
  const integral = R`\int ${fraction}\,dx`;
  const split = texFractions([{ c: frac(A), bottom: X }, { c: frac(B), bottom: square }]);
  const ln = texTerms([{ c: A, body: R`\ln|${X}|` }]);
  const second = texFractions([{ c: mul(frac(B), frac(-1)), bottom: X }]); // ∫ B/(x - a)² dx
  const answer = `$${ln}${B > 0 ? " - " : " + "}${texFractions([{ c: frac(Math.abs(B)), bottom: X }])} + C$`;
  const shape = R`${fraction} = \frac{A}{${X}} + \frac{B}{${square}}`;
  const secondIntegral = R`\int ${texFractions([{ c: frac(B), bottom: square }])}\,dx = ${second}`;
  return {
    prompt: `Calcule $${integral}$.`,
    answer,
    solution: {
      rapide: [`$${fraction} = ${split}$`, `Résultat : ${answer}`],
      standard: [
        `Le facteur $${X}$ est répété, donc $${shape}$.`,
        `On multiplie tout par $${square}$ : $${top} = A(${X}) + B$.`,
        `Avec $x = ${a}$ : $B = ${B}$. Les termes en $x$ donnent $A = ${A}$.`,
        `Le premier morceau donne un logarithme, et $${secondIntegral}$ (règle des puissances).`,
        `Résultat : ${answer}`,
      ],
      detaille: [
        `On veut **couper la fraction en morceaux simples** à intégrer. Ici, le bas est un facteur répété : $${square}$.`,
        `Pour un facteur au carré, il faut **deux** fractions : une avec $${X}$ et une avec $${square}$. Donc $${shape}$.`,
        `On multiplie les deux côtés par $${square}$ pour enlever les fractions : $${top} = A(${X}) + B$.`,
        `Avec $x = ${a}$, le terme en $A$ disparaît et il reste $B = ${B}$.`,
        `Pour $A$, on compare les termes en $x$ des deux côtés : $${texTerms([{ c: A, body: "x" }])}$ à gauche, $Ax$ à droite. Donc $A = ${A}$.`,
        R`On remplace : $${integral} = \int \left(${split}\right)dx$.`,
        `Premier morceau : ${LN}, ce qui donne $${ln}$.`,
        R`Deuxième morceau : ce n'est **pas** un logarithme. On écrit $\frac{1}{${square}} = (${X})^{-2}$ et on utilise la règle des puissances : $\int (${X})^{-2}\,dx = -(${X})^{-1}$. Donc $${secondIntegral}$.`,
        `On met les deux ensemble : ${answer}.`,
        CHECK,
      ],
    },
    check: {
      f: (x) => (A * x + q) / (x - a) ** 2,
      F: (x) => A * Math.log(Math.abs(x - a)) - B / (x - a),
      from: a + 1,
      to: a + 4,
    },
  };
}

// distinctRoots is there twice, so it comes up two times out of three.
export const FRACTION_FORMS = [distinctRoots, distinctRoots, repeatedRoot];

export const partialFractions: Generator = {
  id: "fractions-partielles",
  subject: "Calcul 2",
  title: "Fractions partielles",
  description: "Couper une fraction en morceaux simples, puis intégrer avec des logarithmes.",
  make: (rand) => pick(rand, FRACTION_FORMS)(rand),
};

// Exported for the tests (so each form can be checked on its own).
export { distinctRoots, repeatedRoot };
