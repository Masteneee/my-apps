// Chimie: stoichiometry and unit conversions with random values.
// Answers are typed in; "close enough" is 1 % (rounding along the way is
// normal). Molar masses are rounded to 2 decimals, like a cégep table.

import { int, pick } from "./random";
import { frNumber, texNumber } from "./tex";
import type { Exercise, Generator } from "./types";

const R = String.raw;
const TOLERANCE = 0.01;
const SIG = "Donne ta réponse avec 3 chiffres significatifs.";
// Answers are written with frNumber(x, 3, true): "3 chiffres significatifs" keeps
// the zeros at the end (10,0 m/s, not 10 m/s), like the question asks.

type Species = { tex: string; name: string; M: number };
const S: Record<string, Species> = {
  H2: { tex: R`\mathrm{H_2}`, name: "dihydrogène", M: 2.02 },
  O2: { tex: R`\mathrm{O_2}`, name: "dioxygène", M: 32.0 },
  H2O: { tex: R`\mathrm{H_2O}`, name: "eau", M: 18.02 },
  CH4: { tex: R`\mathrm{CH_4}`, name: "méthane", M: 16.05 },
  CO2: { tex: R`\mathrm{CO_2}`, name: "dioxyde de carbone", M: 44.01 },
  N2: { tex: R`\mathrm{N_2}`, name: "diazote", M: 28.02 },
  NH3: { tex: R`\mathrm{NH_3}`, name: "ammoniac", M: 17.04 },
  Na: { tex: R`\mathrm{Na}`, name: "sodium", M: 22.99 },
  Cl2: { tex: R`\mathrm{Cl_2}`, name: "dichlore", M: 70.9 },
  NaCl: { tex: R`\mathrm{NaCl}`, name: "chlorure de sodium", M: 58.44 },
  CaCO3: { tex: R`\mathrm{CaCO_3}`, name: "carbonate de calcium", M: 100.09 },
  CaO: { tex: R`\mathrm{CaO}`, name: "oxyde de calcium", M: 56.08 },
  C3H8: { tex: R`\mathrm{C_3H_8}`, name: "propane", M: 44.11 },
};

/** Balanced equations: [coefficient, species] on each side. */
type Side = [number, keyof typeof S][];
const REACTIONS: { left: Side; right: Side }[] = [
  { left: [[2, "H2"], [1, "O2"]], right: [[2, "H2O"]] },
  { left: [[1, "CH4"], [2, "O2"]], right: [[1, "CO2"], [2, "H2O"]] },
  { left: [[1, "N2"], [3, "H2"]], right: [[2, "NH3"]] },
  { left: [[2, "Na"], [1, "Cl2"]], right: [[2, "NaCl"]] },
  { left: [[1, "CaCO3"]], right: [[1, "CaO"], [1, "CO2"]] },
  { left: [[1, "C3H8"], [5, "O2"]], right: [[3, "CO2"], [4, "H2O"]] },
];

/** "de sodium", but "d'eau" and "d'ammoniac" (French elision before a vowel). */
const de = (name: string) => (/^[aeiouhéè]/i.test(name) ? `d'${name}` : `de ${name}`);

const side = (s: Side) => s.map(([c, k]) => (c === 1 ? "" : `${c}\\,`) + S[k].tex).join(" + ");
const equation = (r: { left: Side; right: Side }) => `${side(r.left)} \\rightarrow ${side(r.right)}`;

/** Mass of a product from the mass of a reactant (the reactant is limiting). */
function stoichiometry(rand: () => number): Exercise {
  const reaction = pick(rand, REACTIONS);
  const [cx, x] = pick(rand, reaction.left);
  const [cy, y] = pick(rand, reaction.right);
  const X = S[x];
  const Y = S[y];
  const m = int(rand, 50, 1000) / 10; // 5,0 g to 100,0 g
  const nX = m / X.M;
  const nY = (nX * cy) / cx;
  const mY = nY * Y.M;
  const answer = `${frNumber(mY, 3, true)} g`;
  const others = reaction.left.length > 1 ? " (les autres réactifs sont en excès)" : "";
  return {
    prompt: `On fait réagir $${texNumber(m, 4)}\\,\\mathrm{g}$ ${de(X.name)} ($${X.tex}$)${others} :\n$$${equation(reaction)}$$\nQuelle masse ${de(Y.name)} ($${Y.tex}$) obtient-on ? ${SIG}`,
    answer,
    numeric: { value: mY, unit: "g", tolerance: TOLERANCE },
    solution: {
      rapide: [
        R`$n = \frac{m}{M}$, puis le rapport ${cy}:${cx} de l'équation, puis $m = n \times M$.`,
        R`$m = ${texNumber(m, 4)} \div ${texNumber(X.M, 4)} \times \frac{${cy}}{${cx}} \times ${texNumber(Y.M, 4)} = ${texNumber(mY, 3, true)}\,\mathrm{g}$`,
      ],
      standard: [
        R`Moles de $${X.tex}$ : $n = \frac{m}{M} = \frac{${texNumber(m, 4)}\,\mathrm{g}}{${texNumber(X.M, 4)}\,\mathrm{g/mol}} = ${texNumber(nX, 4)}\,\mathrm{mol}$`,
        R`Rapport de l'équation : ${cx} mol de $${X.tex}$ donnent ${cy} mol de $${Y.tex}$, donc $n_{${Y.tex}} = ${texNumber(nX, 4)} \times \frac{${cy}}{${cx}} = ${texNumber(nY, 4)}\,\mathrm{mol}$`,
        R`Masse : $m = n \times M = ${texNumber(nY, 4)} \times ${texNumber(Y.M, 4)} = ${texNumber(mY, 3, true)}\,\mathrm{g}$`,
      ],
      detaille: [
        `L'équation compte des **moles**, pas des grammes. Le plan est donc toujours le même : grammes → moles, moles → moles (avec l'équation), moles → grammes.`,
        R`**Grammes → moles.** La masse molaire de $${X.tex}$ est $${texNumber(X.M, 4)}\,\mathrm{g/mol}$ (la masse d'une mole). On divise : $n = \frac{m}{M} = \frac{${texNumber(m, 4)}\,\mathrm{g}}{${texNumber(X.M, 4)}\,\mathrm{g/mol}} = ${texNumber(nX, 4)}\,\mathrm{mol}$. Les grammes s'annulent, il reste des moles.`,
        R`**Moles → moles.** Les nombres devant les formules disent : ${cx} mol de $${X.tex}$ donnent ${cy} mol de $${Y.tex}$. On multiplie par $\frac{${cy}}{${cx}}$ (ce qu'on cherche en haut, ce qu'on a en bas) : $${texNumber(nX, 4)} \times \frac{${cy}}{${cx}} = ${texNumber(nY, 4)}\,\mathrm{mol}$.`,
        R`**Moles → grammes.** On multiplie par la masse molaire de $${Y.tex}$ : $${texNumber(nY, 4)}\,\mathrm{mol} \times ${texNumber(Y.M, 4)}\,\mathrm{g/mol} = ${texNumber(mY, 5)}\,\mathrm{g}$.`,
        `On arrondit à 3 chiffres significatifs : **${answer}**. On garde plus de chiffres pendant le calcul et on arrondit seulement à la fin, sinon les erreurs d'arrondi s'additionnent.`,
      ],
    },
  };
}

/** Concentration (mol/L), the mass to weigh, or km/h to m/s. */
function conversion(rand: () => number): Exercise {
  const kind = pick(rand, ["concentration", "masse", "vitesse"] as const);
  if (kind === "vitesse") {
    const v = int(rand, 20, 130);
    const ms = (v * 1000) / 3600;
    const answer = `${frNumber(ms, 3, true)} m/s`;
    return {
      prompt: `Une voiture roule à $${v}\\,\\mathrm{km/h}$. Quelle est sa vitesse en $\\mathrm{m/s}$ ? ${SIG}`,
      answer,
      numeric: { value: ms, unit: "m/s", tolerance: TOLERANCE },
      solution: {
        rapide: [R`$${v} \times \frac{1000}{3600} = ${texNumber(ms, 3, true)}\,\mathrm{m/s}$`],
        standard: [
          R`$1\,\mathrm{km} = 1000\,\mathrm{m}$ et $1\,\mathrm{h} = 3600\,\mathrm{s}$.`,
          R`$${v}\,\frac{\mathrm{km}}{\mathrm{h}} \times \frac{1000\,\mathrm{m}}{1\,\mathrm{km}} \times \frac{1\,\mathrm{h}}{3600\,\mathrm{s}} = ${texNumber(ms, 3, true)}\,\mathrm{m/s}$`,
        ],
        detaille: [
          `On utilise des **facteurs de conversion** : des fractions qui valent 1, parce que le haut et le bas sont la même quantité écrite autrement.`,
          R`Pour les kilomètres : $\frac{1000\,\mathrm{m}}{1\,\mathrm{km}}$. On met les km en bas pour qu'ils s'annulent avec les km du départ.`,
          R`Pour les heures : $\frac{1\,\mathrm{h}}{3600\,\mathrm{s}}$ (60 min × 60 s). Les h sont en haut, pour s'annuler avec les h en bas du départ.`,
          R`On multiplie tout : $${v}\,\frac{\mathrm{km}}{\mathrm{h}} \times \frac{1000\,\mathrm{m}}{1\,\mathrm{km}} \times \frac{1\,\mathrm{h}}{3600\,\mathrm{s}} = \frac{${v} \times 1000}{3600}\,\frac{\mathrm{m}}{\mathrm{s}} = ${texNumber(ms, 5)}\,\mathrm{m/s}$.`,
          `Arrondi à 3 chiffres significatifs : **${answer}**. Astuce pour vérifier : diviser par 3,6 donne la même chose.`,
        ],
      },
    };
  }

  const solute = pick(rand, [S.NaCl, { tex: R`\mathrm{KCl}`, name: "chlorure de potassium", M: 74.55 }, { tex: R`\mathrm{C_6H_{12}O_6}`, name: "glucose", M: 180.18 }]);
  const V = pick(rand, [100, 150, 200, 250, 500, 750]);
  const VL = V / 1000;
  if (kind === "concentration") {
    const m = int(rand, 10, 300) / 10;
    const n = m / solute.M;
    const c = n / VL;
    const answer = `${frNumber(c, 3, true)} mol/L`;
    return {
      prompt: `On dissout $${texNumber(m, 4)}\\,\\mathrm{g}$ ${de(solute.name)} ($${solute.tex}$, $M = ${texNumber(solute.M, 5)}\\,\\mathrm{g/mol}$) dans assez d'eau pour faire $${V}\\,\\mathrm{mL}$ de solution. Quelle est la concentration en $\\mathrm{mol/L}$ ? ${SIG}`,
      answer,
      numeric: { value: c, unit: "mol/L", tolerance: TOLERANCE },
      solution: {
        rapide: [R`$c = \frac{n}{V} = \frac{${texNumber(m, 4)} \div ${texNumber(solute.M, 5)}}{${texNumber(VL, 3)}} = ${texNumber(c, 3, true)}\,\mathrm{mol/L}$`],
        standard: [
          R`$n = \frac{m}{M} = \frac{${texNumber(m, 4)}}{${texNumber(solute.M, 5)}} = ${texNumber(n, 4)}\,\mathrm{mol}$`,
          R`$V = ${V}\,\mathrm{mL} = ${texNumber(VL, 3)}\,\mathrm{L}$`,
          R`$c = \frac{n}{V} = \frac{${texNumber(n, 4)}}{${texNumber(VL, 3)}} = ${texNumber(c, 3, true)}\,\mathrm{mol/L}$`,
        ],
        detaille: [
          R`Une concentration en $\mathrm{mol/L}$, c'est des **moles divisées par des litres** : $c = \frac{n}{V}$. Il faut donc des moles et des litres.`,
          R`**Les moles.** On a des grammes ; on divise par la masse molaire : $n = \frac{${texNumber(m, 4)}\,\mathrm{g}}{${texNumber(solute.M, 5)}\,\mathrm{g/mol}} = ${texNumber(n, 4)}\,\mathrm{mol}$.`,
          R`**Les litres.** $1\,\mathrm{L} = 1000\,\mathrm{mL}$, donc on divise par 1000 : $${V}\,\mathrm{mL} = ${texNumber(VL, 3)}\,\mathrm{L}$. (Piège fréquent : oublier cette conversion donne une réponse 1000 fois trop petite.)`,
          R`**On divise :** $c = \frac{${texNumber(n, 4)}\,\mathrm{mol}}{${texNumber(VL, 3)}\,\mathrm{L}} = ${texNumber(c, 5)}\,\mathrm{mol/L}$.`,
          `Arrondi à 3 chiffres significatifs : **${answer}**.`,
        ],
      },
    };
  }

  // kind === "masse": the mass to weigh for a solution
  const c = pick(rand, [0.05, 0.1, 0.15, 0.2, 0.25, 0.5]);
  const n = c * VL;
  const m = n * solute.M;
  const answer = `${frNumber(m, 3, true)} g`;
  return {
    prompt: `Quelle masse ${de(solute.name)} ($${solute.tex}$, $M = ${texNumber(solute.M, 5)}\\,\\mathrm{g/mol}$) faut-il peser pour préparer $${V}\\,\\mathrm{mL}$ d'une solution à $${texNumber(c)}\\,\\mathrm{mol/L}$ ? ${SIG}`,
    answer,
    numeric: { value: m, unit: "g", tolerance: TOLERANCE },
    solution: {
      rapide: [R`$m = c \times V \times M = ${texNumber(c)} \times ${texNumber(VL, 3)} \times ${texNumber(solute.M, 5)} = ${texNumber(m, 3, true)}\,\mathrm{g}$`],
      standard: [
        R`$V = ${V}\,\mathrm{mL} = ${texNumber(VL, 3)}\,\mathrm{L}$`,
        R`$n = c \times V = ${texNumber(c)} \times ${texNumber(VL, 3)} = ${texNumber(n, 4)}\,\mathrm{mol}$`,
        R`$m = n \times M = ${texNumber(n, 4)} \times ${texNumber(solute.M, 5)} = ${texNumber(m, 3, true)}\,\mathrm{g}$`,
      ],
      detaille: [
        `On part de ce qu'on veut obtenir, la solution, et on remonte jusqu'aux grammes à peser : litres → moles → grammes.`,
        R`**Les litres.** $${V}\,\mathrm{mL} = ${texNumber(VL, 3)}\,\mathrm{L}$ (on divise par 1000).`,
        R`**Les moles.** $c = \frac{n}{V}$, donc $n = c \times V = ${texNumber(c)}\,\mathrm{mol/L} \times ${texNumber(VL, 3)}\,\mathrm{L} = ${texNumber(n, 4)}\,\mathrm{mol}$. Les litres s'annulent.`,
        R`**Les grammes.** $m = n \times M = ${texNumber(n, 4)}\,\mathrm{mol} \times ${texNumber(solute.M, 5)}\,\mathrm{g/mol} = ${texNumber(m, 5)}\,\mathrm{g}$.`,
        `Arrondi à 3 chiffres significatifs : **${answer}**.`,
      ],
    },
  };
}

export const stoichiometryGenerator: Generator = {
  id: "stoechiometrie",
  subject: "Chimie",
  title: "Stœchiométrie",
  description: "Grammes → moles → moles → grammes, avec une équation équilibrée.",
  make: stoichiometry,
};

export const conversionGenerator: Generator = {
  id: "conversions",
  subject: "Chimie",
  title: "Concentrations et conversions",
  description: "mol/L, masse à peser, km/h en m/s : les facteurs de conversion.",
  make: conversion,
};
