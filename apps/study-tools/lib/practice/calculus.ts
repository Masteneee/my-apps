// Calcul 2: integration by parts and substitution, with random numbers.
// Each "form" below makes one kind of integral, its answer, and the solution
// at the three levels. String.raw`...` keeps the backslashes of LaTeX as they
// are (in a normal string, "\f" would become a special character).

import { int, nonZero, pick } from "./random";
import { frac, mul, paren, sub, texFrac, texLinear, texTerms, value } from "./tex";
import type { Exercise, Generator } from "./types";

const R = String.raw;
const PARTS = R`$\int u\,dv = uv - \int v\,du$`;
const CHECK = "**Vérification :** dérive ta réponse, tu dois retrouver la fonction sous l'intégrale.";

/** e^{cx} as LaTeX. */
const exp = (c: number) => `e^{${texLinear(c, 0)}}`;

// ---------- Integration by parts ----------

/** ∫ (ax + b) e^{cx} dx */
function partsExp(rand: () => number): Exercise {
  const a = int(rand, 1, 3);
  const b = int(rand, -4, 4);
  const c = pick(rand, [-2, -1, 1, 2, 3]);
  const L = texLinear(a, b);
  const E = exp(c);
  const V = texTerms([{ c: frac(1, c), body: E }]); // v = e^{cx} / c
  const inner = texTerms([{ c: frac(a, c * c), body: E }]); // ∫ v du
  const p = frac(a, c);
  const q = sub(frac(b, c), frac(a, c * c));
  const answer = `$${texTerms([{ c: p, body: `x${E}` }, { c: q, body: E }])} + C$`;
  const integral = R`\int ${paren(L)}\,${E}\,dx`;
  return {
    prompt: `Calcule $${integral}$.`,
    answer,
    solution: {
      rapide: [R`Par parties : $u = ${L}$, $dv = ${E}\,dx$.`, `Résultat : ${answer}`],
      standard: [
        `Un polynôme fois une exponentielle : intégration par parties, ${PARTS}.`,
        R`On pose $u = ${L}$ et $dv = ${E}\,dx$, donc $du = ${a}\,dx$ et $v = ${V}$.`,
        R`$${integral} = \left(${L}\right)\left(${V}\right) - \int ${a}\left(${V}\right)dx$`,
        R`La dernière intégrale vaut $${inner}$.`,
        `Résultat : ${answer}`,
      ],
      detaille: [
        `On cherche une primitive d'un **produit** : $${L}$ (un polynôme) fois $${E}$ (une exponentielle). Un produit qui ne se simplifie pas, c'est le signal de l'intégration par parties : ${PARTS}.`,
        `Il faut choisir $u$. On prend la partie qui devient **plus simple quand on la dérive**. Le polynôme $${L}$ devient un simple nombre, alors que $${E}$ reste une exponentielle. Donc $u = ${L}$.`,
        R`Tout le reste est $dv$ : $dv = ${E}\,dx$.`,
        R`On dérive $u$ : $du = ${a}\,dx$.`,
        c === 1
          ? R`On intègre $dv$ : $v = ${V}$ (l'exponentielle $e^{x}$ est sa propre primitive).`
          : R`On intègre $dv$ : $v = ${V}$. Pourquoi diviser par $${c}$ ? Quand on dérive $${E}$, la règle de la chaîne fait sortir un facteur $${c}$ ; diviser par $${c}$ l'annule.`,
        R`On remplace dans la formule : $${integral} = \left(${L}\right)\left(${V}\right) - \int ${a}\left(${V}\right)dx$.`,
        R`La nouvelle intégrale est facile (c'est une exponentielle seule) : $\int ${a}\left(${V}\right)dx = ${inner}$.`,
        `On développe et on regroupe les termes qui ont $${E}$ : ${answer}. Le $+ C$ est là parce qu'une primitive est définie à une constante près.`,
        CHECK,
      ],
    },
    check: {
      f: (x) => (a * x + b) * Math.exp(c * x),
      F: (x) => (value(p) * x + value(q)) * Math.exp(c * x),
      from: -1,
      to: 1,
    },
  };
}

/** ∫ (ax + b) sin(cx) dx or ∫ (ax + b) cos(cx) dx */
function partsTrig(rand: () => number): Exercise {
  const a = int(rand, 1, 3);
  const b = int(rand, -3, 3);
  const c = int(rand, 1, 3);
  const isSin = rand() < 0.5;
  const L = texLinear(a, b);
  const cx = texLinear(c, 0);
  const sin = R`\sin(${cx})`;
  const cos = R`\cos(${cx})`;
  const trig = isSin ? sin : cos;
  // v = ∫ sin(cx) = -cos(cx)/c ; ∫ cos(cx) = sin(cx)/c
  const V = isSin ? texTerms([{ c: frac(-1, c), body: cos }]) : texTerms([{ c: frac(1, c), body: sin }]);
  const k = frac(a, c * c);
  // sin: -(ax+b)cos/c + a sin/c² ; cos: (ax+b) sin/c + a cos/c²
  const answerTex = isSin
    ? texTerms([{ c: frac(-a, c), body: `x${cos}` }, { c: frac(-b, c), body: cos }, { c: k, body: sin }])
    : texTerms([{ c: frac(a, c), body: `x${sin}` }, { c: frac(b, c), body: sin }, { c: k, body: cos }]);
  const answer = `$${answerTex} + C$`;
  // ∫ a·v dx. Both are NEGATIVE: ∫ a·(−cos(cx)/c) dx = −(a/c²)·sin(cx), and
  // ∫ a·(sin(cx)/c) dx = −(a/c²)·cos(cx). The answer then does uv − (this),
  // which is where the "two minus signs in a row" of the explanation come from.
  const inner = texTerms([{ c: mul(k, frac(-1)), body: isSin ? sin : cos }]);
  const integral = R`\int ${paren(L)}\,${trig}\,dx`;
  return {
    prompt: `Calcule $${integral}$.`,
    answer,
    solution: {
      rapide: [R`Par parties : $u = ${L}$, $dv = ${trig}\,dx$.`, `Résultat : ${answer}`],
      standard: [
        `Un polynôme fois une fonction trigonométrique : intégration par parties, ${PARTS}.`,
        R`On pose $u = ${L}$ et $dv = ${trig}\,dx$, donc $du = ${a}\,dx$ et $v = ${V}$.`,
        R`$${integral} = \left(${L}\right)\left(${V}\right) - \int ${a}\left(${V}\right)dx$`,
        R`La dernière intégrale vaut $\int ${a}\left(${V}\right)dx = ${inner}$.`,
        `Résultat : ${answer}`,
      ],
      detaille: [
        `On cherche une primitive d'un **produit** : $${L}$ fois $${trig}$. C'est le signal de l'intégration par parties : ${PARTS}.`,
        `On prend $u = ${L}$ : en le dérivant, il devient un nombre. Le $${isSin ? "\\sin" : "\\cos"}$, lui, ne se simplifie jamais en le dérivant.`,
        R`Donc $dv = ${trig}\,dx$ et $du = ${a}\,dx$.`,
        isSin
          ? R`On intègre $dv$. Attention au signe : la dérivée de $\cos$ est $-\sin$, donc une primitive de $\sin(${cx})$ est $${V}$${c === 1 ? "" : ` (on divise par $${c}$ à cause de la règle de la chaîne)`}.`
          : R`On intègre $dv$ : la dérivée de $\sin$ est $\cos$, donc une primitive de $\cos(${cx})$ est $${V}$${c === 1 ? "" : ` (on divise par $${c}$ à cause de la règle de la chaîne)`}.`,
        R`On remplace dans la formule : $${integral} = \left(${L}\right)\left(${V}\right) - \int ${a}\left(${V}\right)dx$.`,
        R`La nouvelle intégrale n'a plus de polynôme, elle est directe : $\int ${a}\left(${V}\right)dx = ${inner}$. Attention aux deux signes moins qui se suivent.`,
        `On développe le premier produit et on écrit tout : ${answer}.`,
        CHECK,
      ],
    },
    check: {
      f: (x) => (a * x + b) * (isSin ? Math.sin(c * x) : Math.cos(c * x)),
      F: (x) =>
        isSin
          ? (-(a * x + b) * Math.cos(c * x)) / c + (a * Math.sin(c * x)) / (c * c)
          : ((a * x + b) * Math.sin(c * x)) / c + (a * Math.cos(c * x)) / (c * c),
      from: -2,
      to: 2,
    },
  };
}

/** ∫ k x^n ln(x) dx */
function partsLog(rand: () => number): Exercise {
  const n = int(rand, 1, 4);
  const k = int(rand, 1, 3);
  const xn = n === 1 ? "x" : `x^{${n}}`;
  const xn1 = `x^{${n + 1}}`;
  const lnx = R`\ln(x)`;
  const first = frac(k, n + 1);
  const second = frac(-k, (n + 1) * (n + 1));
  const answer = `$${texTerms([{ c: first, body: xn1 + lnx }, { c: second, body: xn1 }])} + C$`;
  const kx = texTerms([{ c: k, body: xn }]);
  const integral = R`\int ${kx}\ln(x)\,dx`;
  const V = texTerms([{ c: first, body: xn1 }]);
  return {
    prompt: `Calcule $${integral}$ (pour $x > 0$).`,
    answer,
    solution: {
      rapide: [R`Par parties : $u = \ln(x)$, $dv = ${kx}\,dx$.`, `Résultat : ${answer}`],
      standard: [
        `Un logarithme fois un polynôme : intégration par parties, ${PARTS}, avec le logarithme comme $u$.`,
        R`$u = \ln(x)$, $dv = ${kx}\,dx$, donc $du = \frac{1}{x}dx$ et $v = ${V}$.`,
        R`$${integral} = ${V}\ln(x) - \int ${V}\cdot\frac{1}{x}\,dx = ${V}\ln(x) - \int ${texTerms([{ c: first, body: n === 1 ? "x" : `x^{${n}}` }])}\,dx$`,
        `Résultat : ${answer}`,
      ],
      detaille: [
        `On cherche une primitive de $${kx}$ fois $\\ln(x)$. On ne connaît pas de primitive simple de $\\ln(x)$, mais on connaît sa **dérivée** : $\\frac{1}{x}$. C'est pour ça qu'on choisit $u = \\ln(x)$, même si d'habitude on prend le polynôme.`,
        R`Le reste est $dv = ${kx}\,dx$.`,
        R`On dérive $u$ : $du = \frac{1}{x}dx$.`,
        R`On intègre $dv$ avec la règle des puissances (on ajoute 1 à l'exposant et on divise par le nouvel exposant) : $v = ${V}$.`,
        R`On remplace dans ${PARTS} : $${integral} = ${V}\ln(x) - \int ${V}\cdot\frac{1}{x}\,dx$.`,
        R`Le $\frac{1}{x}$ enlève une puissance de $x$ : $${V}\cdot\frac{1}{x} = ${texTerms([{ c: first, body: xn }])}$. Plus de logarithme, l'intégrale est simple.`,
        R`$\int ${texTerms([{ c: first, body: xn }])}\,dx = ${texTerms([{ c: frac(k, (n + 1) * (n + 1)), body: xn1 }])}$.`,
        `On écrit tout, sans oublier le signe moins : ${answer}.`,
        CHECK,
      ],
    },
    check: {
      f: (x) => k * x ** n * Math.log(x),
      F: (x) => value(first) * x ** (n + 1) * Math.log(x) + value(second) * x ** (n + 1),
      from: 0.5,
      to: 3,
    },
  };
}

// ---------- Substitution ----------

const SUBST = "on pose $u$ égal à « l'intérieur » d'une fonction, et on vérifie que sa dérivée est aussi dans l'intégrale";

/** ∫ (ax + b)^n dx */
function substLinear(rand: () => number): Exercise {
  const a = int(rand, 2, 5);
  const b = nonZero(rand, -5, 5);
  const n = int(rand, 3, 6);
  const L = texLinear(a, b);
  const coef = frac(1, a * (n + 1));
  const answer = `$${texTerms([{ c: coef, body: `(${L})^{${n + 1}}` }])} + C$`;
  const integral = R`\int (${L})^{${n}}\,dx`;
  return {
    prompt: `Calcule $${integral}$.`,
    answer,
    solution: {
      rapide: [R`$u = ${L}$, $du = ${a}\,dx$.`, `Résultat : ${answer}`],
      standard: [
        R`Substitution : $u = ${L}$, donc $du = ${a}\,dx$ et $dx = \frac{du}{${a}}$.`,
        R`$${integral} = \frac{1}{${a}}\int u^{${n}}\,du = \frac{1}{${a}}\cdot\frac{u^{${n + 1}}}{${n + 1}}$`,
        `On remet $x$ : ${answer}`,
      ],
      detaille: [
        `Développer $(${L})^{${n}}$ serait très long. Une substitution est plus rapide : ${SUBST}.`,
        R`On pose $u = ${L}$ (l'intérieur de la puissance).`,
        R`On dérive : $\frac{du}{dx} = ${a}$, donc $du = ${a}\,dx$, ce qui donne $dx = \frac{du}{${a}}$.`,
        R`On remplace tout ce qui contient $x$ : $${integral} = \int u^{${n}}\cdot\frac{du}{${a}} = \frac{1}{${a}}\int u^{${n}}\,du$.`,
        R`Règle des puissances : $\int u^{${n}}\,du = \frac{u^{${n + 1}}}{${n + 1}}$.`,
        R`On multiplie : $\frac{1}{${a}}\cdot\frac{u^{${n + 1}}}{${n + 1}} = ${texTerms([{ c: coef, body: `u^{${n + 1}}` }])}$.`,
        `Dernière étape, on remet $u = ${L}$ : ${answer}.`,
        CHECK,
      ],
    },
    check: {
      f: (x) => (a * x + b) ** n,
      F: (x) => value(coef) * (a * x + b) ** (n + 1),
      from: -1,
      to: 1,
    },
  };
}

/** ∫ k x (x² + a)^n dx */
function substChain(rand: () => number): Exercise {
  const k = int(rand, 1, 4);
  const a = int(rand, 1, 5);
  const n = int(rand, 2, 5);
  const inside = `x^{2} + ${a}`;
  const coef = frac(k, 2 * (n + 1));
  const answer = `$${texTerms([{ c: coef, body: `(${inside})^{${n + 1}}` }])} + C$`;
  const kx = texTerms([{ c: k, body: "x" }]);
  const integral = R`\int ${kx}(${inside})^{${n}}\,dx`;
  const half = frac(k, 2);
  return {
    prompt: `Calcule $${integral}$.`,
    answer,
    solution: {
      rapide: [R`$u = ${inside}$, $du = 2x\,dx$.`, `Résultat : ${answer}`],
      standard: [
        R`Substitution : $u = ${inside}$, donc $du = 2x\,dx$ et $x\,dx = \frac{du}{2}$.`,
        R`$${integral} = ${texTerms([{ c: half, body: "" }])}\int u^{${n}}\,du = ${texTerms([{ c: half, body: "" }])}\cdot\frac{u^{${n + 1}}}{${n + 1}}$`,
        `On remet $x$ : ${answer}`,
      ],
      detaille: [
        `Le signal de la substitution : il y a une fonction « à l'intérieur » ($${inside}$) et sa dérivée ($2x$) est presque là, devant. ${SUBST[0].toUpperCase() + SUBST.slice(1)}.`,
        R`On pose $u = ${inside}$.`,
        R`On dérive : $du = 2x\,dx$. Dans l'intégrale on a $x\,dx$, pas $2x\,dx$ : on divise par 2, $x\,dx = \frac{du}{2}$.`,
        R`On remplace : $${integral} = \int ${k === 1 ? "" : k}u^{${n}}\cdot\frac{du}{2} = ${texTerms([{ c: half, body: "" }])}\int u^{${n}}\,du$.`,
        R`Règle des puissances : $\int u^{${n}}\,du = \frac{u^{${n + 1}}}{${n + 1}}$.`,
        R`On multiplie les nombres : $${texFrac(half)}\cdot\frac{1}{${n + 1}} = ${texFrac(coef)}$.`,
        `On remet $u = ${inside}$ : ${answer}.`,
        CHECK,
      ],
    },
    check: {
      f: (x) => k * x * (x * x + a) ** n,
      F: (x) => value(coef) * (x * x + a) ** (n + 1),
      from: -1,
      to: 1,
    },
  };
}

/** ∫ sin(x) cos^n(x) dx or ∫ cos(x) sin^n(x) dx */
function substTrig(rand: () => number): Exercise {
  const n = int(rand, 2, 5);
  const sinFirst = rand() < 0.5; // sin(x) cos^n(x): u = cos(x)
  const power = sinFirst ? R`\cos^{${n}}(x)` : R`\sin^{${n}}(x)`;
  const front = sinFirst ? R`\sin(x)` : R`\cos(x)`;
  const u = sinFirst ? R`\cos(x)` : R`\sin(x)`;
  const coef = frac(sinFirst ? -1 : 1, n + 1);
  const result = texTerms([{ c: coef, body: sinFirst ? R`\cos^{${n + 1}}(x)` : R`\sin^{${n + 1}}(x)` }]);
  const answer = `$${result} + C$`;
  const integral = R`\int ${front}\,${power}\,dx`;
  const du = sinFirst ? R`du = -\sin(x)\,dx` : R`du = \cos(x)\,dx`;
  const sign = sinFirst ? "-" : "";
  return {
    prompt: `Calcule $${integral}$.`,
    answer,
    solution: {
      rapide: [`$u = ${u}$, $${du}$.`, `Résultat : ${answer}`],
      standard: [
        `Substitution : $u = ${u}$, donc $${du}$.`,
        R`$${integral} = ${sign}\int u^{${n}}\,du = ${sign}\frac{u^{${n + 1}}}{${n + 1}}$`,
        `On remet $x$ : ${answer}`,
      ],
      detaille: [
        `$${power}$ veut dire $(${u})^{${n}}$. La fonction « à l'intérieur » est $${u}$, et sa dérivée est là, devant : c'est une substitution.`,
        `On pose $u = ${u}$.`,
        sinFirst
          ? R`On dérive : $du = -\sin(x)\,dx$ (la dérivée de $\cos$ est $-\sin$). Donc $\sin(x)\,dx = -du$.`
          : R`On dérive : $du = \cos(x)\,dx$. C'est exactement le $\cos(x)\,dx$ de l'intégrale.`,
        R`On remplace : $${integral} = ${sign}\int u^{${n}}\,du$.`,
        R`Règle des puissances : $${sign}\int u^{${n}}\,du = ${sign}\frac{u^{${n + 1}}}{${n + 1}}$.`,
        `On remet $u = ${u}$ : ${answer}.`,
        CHECK,
      ],
    },
    check: {
      f: (x) => (sinFirst ? Math.sin(x) * Math.cos(x) ** n : Math.cos(x) * Math.sin(x) ** n),
      F: (x) => value(coef) * (sinFirst ? Math.cos(x) : Math.sin(x)) ** (n + 1),
      from: -1.5,
      to: 1.5,
    },
  };
}

/** ∫ e^{ax} / (e^{ax} + b) dx */
function substLog(rand: () => number): Exercise {
  const a = int(rand, 1, 3);
  const b = int(rand, 1, 6);
  const E = exp(a);
  const inside = `${E} + ${b}`;
  const coef = frac(1, a);
  const answer = `$${texTerms([{ c: coef, body: R`\ln(${inside})` }])} + C$`;
  const integral = R`\int \frac{${E}}{${inside}}\,dx`;
  return {
    prompt: `Calcule $${integral}$.`,
    answer,
    solution: {
      rapide: [R`$u = ${inside}$, $du = ${a === 1 ? "" : a}${E}\,dx$.`, `Résultat : ${answer}`],
      standard: [
        R`Substitution : $u = ${inside}$, donc $du = ${a === 1 ? "" : a}${E}\,dx$.`,
        R`$${integral} = ${a === 1 ? "" : R`\frac{1}{${a}}`}\int \frac{du}{u} = ${texTerms([{ c: coef, body: R`\ln|u|` }])}$`,
        `On remet $x$ ($u$ est toujours positif, donc pas besoin de valeur absolue) : ${answer}`,
      ],
      detaille: [
        R`Une fraction où le haut ressemble à la dérivée du bas : c'est le signal d'une substitution qui donne un logarithme, car $\int \frac{du}{u} = \ln|u|$.`,
        R`On pose $u = ${inside}$ (le bas de la fraction).`,
        a === 1
          ? R`On dérive : $du = ${E}\,dx$. C'est exactement le haut de la fraction.`
          : R`On dérive : $du = ${a}${E}\,dx$ (le ${a} vient de la règle de la chaîne). Le haut n'a que $${E}\,dx$, donc $${E}\,dx = \frac{du}{${a}}$.`,
        R`On remplace : $${integral} = ${a === 1 ? "" : R`\frac{1}{${a}}`}\int \frac{du}{u}$.`,
        R`$\int \frac{du}{u} = \ln|u|$.`,
        `On remet $u = ${inside}$. Une exponentielle est toujours positive, donc $${inside}$ aussi : la valeur absolue n'est pas utile. ${answer}.`,
        CHECK,
      ],
    },
    check: {
      f: (x) => Math.exp(a * x) / (Math.exp(a * x) + b),
      F: (x) => Math.log(Math.exp(a * x) + b) / a,
      from: -1,
      to: 1,
    },
  };
}

export const PARTS_FORMS = [partsExp, partsTrig, partsLog];
export const SUBST_FORMS = [substLinear, substChain, substTrig, substLog];

export const integrationByParts: Generator = {
  id: "parties",
  subject: "Calcul 2",
  title: "Intégration par parties",
  description: "Polynôme fois exponentielle, sinus, cosinus ou logarithme.",
  make: (rand) => pick(rand, PARTS_FORMS)(rand),
};

export const substitution: Generator = {
  id: "substitution",
  subject: "Calcul 2",
  title: "Substitution",
  description: "Trouver le bon $u$ : puissances, fonctions composées, logarithmes.",
  make: (rand) => pick(rand, SUBST_FORMS)(rand),
};

// Exported for the tests (so each form can be checked on its own).
export { partsExp, partsTrig, partsLog, substLinear, substChain, substTrig, substLog };
