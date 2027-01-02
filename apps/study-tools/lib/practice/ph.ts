// Chimie: pH and pOH at 25 °C, for strong acids and strong bases only.
// "Strong" = it separates completely in water, so its concentration IS the
// concentration of H3O+ (acid) or OH- (base). We also stay at 1.0e-4 mol/L or
// more: under about 1e-6, the ions that water makes by itself (1e-7) would count.

import { int, pick } from "./random";
import type { Exercise, Generator } from "./types";

const R = String.raw;
const H3O = R`[\mathrm{H_3O^+}]`;
const OH = R`[\mathrm{OH^-}]`;
const UNIT = R`\,\mathrm{mol/L}`;

const SOLUTES = [
  { acid: true, name: "acide chlorhydrique", tex: R`\mathrm{HCl}`, water: R`\mathrm{HCl} + \mathrm{H_2O} \rightarrow \mathrm{H_3O^+} + \mathrm{Cl^-}` },
  { acid: true, name: "acide nitrique", tex: R`\mathrm{HNO_3}`, water: R`\mathrm{HNO_3} + \mathrm{H_2O} \rightarrow \mathrm{H_3O^+} + \mathrm{NO_3^-}` },
  { acid: false, name: "hydroxyde de sodium", tex: R`\mathrm{NaOH}`, water: R`\mathrm{NaOH} \rightarrow \mathrm{Na^+} + \mathrm{OH^-}` },
  { acid: false, name: "hydroxyde de potassium", tex: R`\mathrm{KOH}`, water: R`\mathrm{KOH} \rightarrow \mathrm{K^+} + \mathrm{OH^-}` },
];

// ---------- Writing numbers ----------

/** A fixed number of decimals: (3, 2) -> "3,00". A pH keeps its zeros, they are significant. */
const decimals = (x: number, n: number) => x.toFixed(n).replace(".", ",");
const texDecimals = (x: number, n: number) => decimals(x, n).replace(",", "{,}");

/** 0.00032 with 2 significant figures -> { m: "3,2", e: -4 }. toExponential does the rounding. */
function scientific(x: number, digits: number): { m: string; e: number } {
  const [m, e] = x.toExponential(digits - 1).split("e");
  return { m: m.replace(".", ","), e: Number(e) };
}
function texScientific(x: number, digits: number): string {
  const { m, e } = scientific(x, digits);
  return R`${m.replace(",", "{,}")} \times 10^{${e}}`;
}
/** The same without LaTeX ("3,2 × 10⁻⁴"): the "Bonne réponse" line shows plain text. */
function plainScientific(x: number, digits: number): string {
  const { m, e } = scientific(x, digits);
  const small = String(e).replace(/[-\d]/g, (c) => (c === "-" ? "⁻" : "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(c)]));
  return `${m} × 10${small}`;
}

/**
 * How many digits to show before the last rounding: two more than asked,
 * usually. But 11,41496 written "11,4150" looks like it rounds to 11,42, when
 * the right answer is 11,41. So while it ends in 50, show one more digit.
 */
function enoughDigits(asked: number, write: (n: number) => string): number {
  let n = asked + 2;
  while (/50+$/.test(write(n)) && n < asked + 6) n += 1;
  return n;
}

// ---------- The two kinds of questions ----------

/** The concentration of a strong acid or base is given: find the pH or the pOH. */
function fromConcentration(rand: () => number): Exercise {
  const solute = pick(rand, SOLUTES);
  const ask = pick(rand, ["pH", "pOH"] as const);
  // An acid gives the pH directly, a base gives the pOH directly.
  // The other one comes from pH + pOH = 14.
  const first = solute.acid ? "pH" : "pOH";
  const direct = ask === first;
  // 14 is really 14,00 (two decimals), so going through it keeps 2 digits only.
  const digits = direct ? pick(rand, [2, 3]) : 2;
  // From 1,0 × 10⁻⁴ to 9,9 × 10⁻² mol/L. Number("32e-4") is exact, 32 * 10 ** -4 may not be.
  const c = Number(`${int(rand, 10 ** (digits - 1), 10 ** digits - 1)}e${int(rand, -4, -2) - (digits - 1)}`);
  const firstValue = -Math.log10(c);
  const x = direct ? firstValue : 14 - firstValue;

  const answer = decimals(x, digits);
  const final = texDecimals(x, digits);
  const conc = texScientific(c, digits);
  const ion = solute.acid ? H3O : OH;
  const firstTex = R`\mathrm{${first}}`;
  const askTex = R`\mathrm{${ask}}`;
  const shown = Math.max(
    enoughDigits(digits, (n) => decimals(firstValue, n)),
    enoughDigits(digits, (n) => decimals(x, n)),
  );
  const long = texDecimals(firstValue, shown); // not rounded yet
  const kind = solute.acid ? "acide fort" : "base forte";
  const a = solute.acid ? "un" : "une";
  return {
    prompt: `Une solution d'${solute.name} ($${solute.tex}$) a une concentration de $${conc}${UNIT}$. Quel est son ${ask} à 25 °C ? Donne ta réponse avec ${digits} décimales.`,
    answer,
    // A pH is a logarithm, so a relative tolerance makes no sense: 1 % of pH 12
    // is 0,12, which is 30 % off in concentration. We accept up to one unit of the
    // last decimal asked (0,01 for 2 decimals): enough for rounding on the
    // way, and a real mistake is never that close.
    numeric: { value: x, tolerance: 10 ** -digits, absolute: true },
    solution: {
      rapide: direct
        ? [R`$${askTex} = -\log${ion} = -\log(${conc}) = ${final}$`]
        : [R`$${firstTex} = -\log${ion} = -\log(${conc}) = ${long}$`, `$${askTex} = 14 - ${long} = ${final}$`],
      standard: [
        `$${solute.tex}$ est ${a} ${kind}, donc $${ion} = ${conc}${UNIT}$.`,
        R`$${firstTex} = -\log${ion} = -\log(${conc}) = ${long}$`,
        ...(direct ? [] : [R`À 25 °C, $\mathrm{pH} + \mathrm{pOH} = 14$, donc $${askTex} = 14 - ${long} = ${texDecimals(x, shown)}$.`]),
        `La concentration a ${digits} chiffres significatifs, donc on garde ${digits} décimales : **${answer}**.`,
      ],
      detaille: [
        `$${solute.tex}$ est ${a} **${kind}** : dans l'eau, ${solute.acid ? "il" : "elle"} se sépare complètement. L'équation est $${solute.water}$.`,
        `Chaque mole de $${solute.tex}$ donne une mole ${solute.acid ? R`de $\mathrm{H_3O^+}$` : R`d'$\mathrm{OH^-}$`}, donc $${ion} = ${conc}${UNIT}$.`,
        R`On connaît $${ion}$, donc on calcule ${direct ? "" : "d'abord "}le ${first} : $${firstTex} = -\log${ion}$.`,
        R`À la calculatrice, utilise la touche **log** (pas ln) : $${firstTex} = -\log(${conc}) = ${long}$.`,
        ...(direct ? [] : [R`On cherche le ${ask}. À 25 °C, $\mathrm{pH} + \mathrm{pOH} = 14$, donc $${askTex} = 14 - ${long} = ${texDecimals(x, shown)}$.`]),
        `**Combien de décimales ?** Autant que de chiffres significatifs dans la concentration, donc ${digits}. Les chiffres avant la virgule ne comptent pas : ils disent seulement la puissance de 10. Réponse : **${answer}**.`,
        `**Vérification :** la solution est ${solute.acid ? "acide, donc son pH est plus petit que 7 et son pOH est plus grand que 7" : "basique, donc son pH est plus grand que 7 et son pOH est plus petit que 7"}.`,
      ],
    },
  };
}

/** The pH is given: find [H3O+]. */
function fromPH(rand: () => number): Exercise {
  const digits = pick(rand, [2, 3]);
  // Acidic (1 to 4) or basic (10 to 13): not near 7, where water itself counts.
  const low = pick(rand, [1, 10]);
  const pH = int(rand, low * 10 ** digits, (low + 3) * 10 ** digits) / 10 ** digits;
  const c = 10 ** -pH;
  const pHTex = texDecimals(pH, digits);
  const result = `${texScientific(c, digits)}${UNIT}`;
  const answer = `${plainScientific(c, digits)} mol/L`;
  const formula = `${H3O} = 10^{-\\mathrm{pH}}`;
  return {
    prompt: `Une solution a un pH de $${pHTex}$ à 25 °C. Quelle est la concentration $${H3O}$ en $\\mathrm{mol/L}$ ? Donne ta réponse avec ${digits} chiffres significatifs.`,
    answer,
    // Accept up to one unit of the last digit asked: 1,5e-3 or 1,6e-3 for 1,549e-3.
    // The usual 1 % would refuse 1,5e-3, which is correctly rounded.
    numeric: { value: c, unit: "mol/L", tolerance: 10 ** (Math.floor(-pH) + 1 - digits), absolute: true, powerOfTen: true },
    solution: {
      rapide: [`$${formula} = 10^{-${pHTex}} = ${result}$`],
      standard: [
        R`$\mathrm{pH} = -\log${H3O}$, donc $${formula}$.`,
        `$${H3O} = 10^{-${pHTex}} = ${result}$`,
        `Le pH a ${digits} décimales, donc la concentration a ${digits} chiffres significatifs.`,
      ],
      detaille: [
        R`On part de la définition : $\mathrm{pH} = -\log${H3O}$. Ici, on connaît le pH et on cherche ce qu'il y a dans le log.`,
        R`On change le signe des deux côtés : $\log${H3O} = -\mathrm{pH} = -${pHTex}$.`,
        `Le contraire du log, c'est « 10 exposant » : $${formula}$.`,
        `À la calculatrice (touche $10^x$, souvent au-dessus de log), sans oublier le signe moins : $10^{-${pHTex}} = ${texScientific(c, enoughDigits(digits, (n) => scientific(c, n).m))}$.`,
        `**Combien de chiffres ?** Autant que de décimales dans le pH, donc ${digits} chiffres significatifs : $${H3O} = ${result}$.`,
        R`**Vérification :** calcule $-\log(${texScientific(c, digits)})$, tu dois retomber très près de $${pHTex}$.`,
      ],
    },
  };
}

// fromConcentration is there twice: it makes four different questions (pH or pOH, acid or base).
export const PH_FORMS = [fromConcentration, fromConcentration, fromPH];

export const phGenerator: Generator = {
  id: "ph",
  subject: "Chimie",
  title: "pH et pOH",
  description: "Acides forts et bases fortes à 25 °C : pH, pOH et concentration en ions.",
  make: (rand) => pick(rand, PH_FORMS)(rand),
};

// Exported for the tests (so each form can be checked on its own).
export { fromConcentration, fromPH };
