// Anatomie: position terms (proximal, latéral...) and joint movements
// (flexion, abduction...). You pick one of four answers.
//
// Each question is built from a small table. The rule for the wrong choices:
// they must be wrong for sure. The elbow is "distal" to the shoulder, but it's
// also lower, so "inférieure" is never offered there. That's what `other` is for.
//
// Checked against OpenStax Anatomy & Physiology 1.6 (position terms) and
// TeachMeAnatomy, "Termes de mouvement" (movements).
// \u00a0 in the texts is a space that never breaks: « and » stay with their word.

import { pick, int } from "./random";
import { shuffle } from "../study/review";
import type { Exercise, Generator } from "./types";

/** Two opposite terms. */
type Pair = [string, string];
const LIMB: Pair = ["proximale", "distale"];
const DEPTH: Pair = ["superficielle", "profonde"];

type Axis = {
  terms: Pair;
  /** What each term means, same order as `terms`. */
  means: Pair;
  /** Two terms that can't be right for these body parts. */
  other: Pair;
  /** The body parts in order, from the first term to the second. */
  parts: string[];
  tip: string;
};

const LIMB_MEANS: Pair = ["plus près de l'attache du membre au tronc", "plus loin de l'attache du membre au tronc"];
const SIDE_MEANS: Pair = ["plus près de la ligne du milieu du corps", "plus loin de la ligne du milieu du corps"];
const LIMB_TIP = "Proximal et distal servent surtout pour les bras et les jambes. Pense à «\u00a0proximité\u00a0» et à «\u00a0distance\u00a0».";

export const AXES: Axis[] = [
  { terms: LIMB, means: LIMB_MEANS, other: DEPTH, parts: ["l'épaule", "le coude", "le poignet", "les doigts"], tip: LIMB_TIP },
  { terms: LIMB, means: LIMB_MEANS, other: DEPTH, parts: ["la hanche", "le genou", "la cheville", "les orteils"], tip: LIMB_TIP },
  {
    terms: ["supérieure", "inférieure"], means: ["plus haut, vers la tête", "plus bas, vers les pieds"], other: LIMB,
    parts: ["le front", "le nez", "le menton", "le nombril", "le pubis"],
    tip: "Le corps est toujours décrit debout, même si la personne est couchée.",
  },
  {
    terms: ["médiale", "latérale"], means: SIDE_MEANS, other: LIMB, parts: ["le nez", "l'œil", "l'oreille"],
    tip: "La ligne du milieu coupe le corps en une moitié gauche et une moitié droite. Elle passe par le nez et le nombril.",
  },
  {
    terms: ["médiale", "latérale"], means: SIDE_MEANS, other: DEPTH, parts: ["l'auriculaire", "le majeur", "le pouce"],
    tip: "Le piège : les paumes sont vers l'avant, donc le pouce pointe vers l'extérieur et l'auriculaire (le petit doigt) est du côté du corps.",
  },
  {
    terms: DEPTH, means: ["plus près de la surface du corps", "plus loin de la surface du corps"], other: LIMB,
    parts: ["la peau du bras", "le biceps", "l'humérus"],
    tip: "Imagine une aiguille qui entre dans le bras : elle traverse la peau, puis le muscle, puis touche l'os.",
  },
  {
    terms: ["antérieure", "postérieure"], means: ["plus vers l'avant du corps", "plus vers l'arrière du corps"], other: LIMB,
    parts: ["le sternum", "le cœur", "l'œsophage", "la colonne vertébrale"],
    tip: "Le sternum est l'os plat au milieu de la poitrine, et la colonne vertébrale est dans le dos.",
  },
];

/** "le poignet" -> "au poignet", "les doigts" -> "aux doigts", "l'œil" -> "à l'œil". */
export function withA(part: string): string {
  if (part.startsWith("les ")) return `aux ${part.slice(4)}`;
  if (part.startsWith("le ")) return `au ${part.slice(3)}`;
  return `à ${part}`;
}

const capital = (text: string) => text[0].toUpperCase() + text.slice(1);

/** Where is body part A, compared with body part B? */
function position(rand: () => number): Exercise {
  const axis = pick(rand, AXES);
  // Two different spots in the list: j skips over i.
  const i = int(rand, 0, axis.parts.length - 1);
  let j = int(rand, 0, axis.parts.length - 2);
  if (j >= i) j += 1;
  const a = axis.parts[i];
  const b = axis.parts[j];
  const right = i < j ? 0 : 1; // earlier in the list = the first term
  const answer = axis.terms[right];
  const is = a.startsWith("les ") ? "sont" : "est";
  const why = `${capital(a)} ${is} ${axis.means[right]} que ${b}.`;
  return {
    prompt: `En position anatomique, ${a} ${is} en position **…** par rapport ${withA(b)}.`,
    answer,
    choices: shuffle([...axis.terms, ...axis.other], rand),
    solution: {
      rapide: [`${why} Position **${answer}**.`],
      standard: [why, `«\u00a0En position ${answer}\u00a0» veut dire : ${axis.means[right]}. Le contraire est «\u00a0${axis.terms[1 - right]}\u00a0».`],
      detaille: [
        "On se place en **position anatomique** : debout, les bras le long du corps, les paumes et les pieds vers l'avant.",
        `On place les deux repères. ${axis.tip}`,
        `On compare. ${why}`,
        `On choisit entre les deux contraires : «\u00a0${axis.terms[0]}\u00a0» (${axis.means[0]}) ou «\u00a0${axis.terms[1]}\u00a0» (${axis.means[1]}). Ici, c'est **${answer}**.`,
        `On vérifie en inversant : ${b} ${b.startsWith("les ") ? "sont" : "est"} en position ${axis.terms[1 - right]} par rapport ${withA(a)}.`,
      ],
    },
  };
}

type Movement = {
  terms: Pair;
  /** What you do, for each term. */
  cues: Pair;
  /** What each term means. */
  means: Pair;
  /** Two movements that can't describe these gestures. */
  other: Pair;
  tip: string;
};

const BEND: Pair = ["flexion", "extension"];
const SIDE: Pair = ["abduction", "adduction"];
const FOOT: Pair = ["inversion", "éversion"];
const SHOULDER: Pair = ["élévation", "dépression"];
const BEND_MEANS: Pair = ["l'angle entre les deux os devient plus petit", "l'angle entre les deux os devient plus grand"];
const BEND_TIP = "Flexion, c'est fléchir, donc plier. Extension, c'est étendre, donc déplier.";

export const MOVEMENTS: Movement[] = [
  {
    terms: BEND, means: BEND_MEANS, other: SIDE, tip: BEND_TIP,
    cues: ["Tu plies le coude pour amener la main vers l'épaule.", "Ton coude est plié, et tu le déplies pour tendre le bras."],
  },
  {
    terms: BEND, means: BEND_MEANS, other: SIDE, tip: BEND_TIP,
    cues: ["Tu plies le genou pour amener le talon vers la fesse.", "Assis, tu tends la jambe pour déplier le genou."],
  },
  {
    terms: SIDE, other: BEND,
    means: ["le membre s'éloigne de la ligne du milieu du corps", "le membre se rapproche de la ligne du milieu du corps"],
    tip: "Abduction : penser à «\u00a0enlever\u00a0» (le bras s'en va). Adduction : penser à «\u00a0additionner\u00a0» (le bras revient au corps).",
    cues: ["Debout, tu écartes le bras du corps, sur le côté.", "Ton bras est écarté sur le côté, et tu le ramènes contre ton corps."],
  },
  {
    terms: ["pronation", "supination"], other: FOOT,
    means: ["l'avant-bras tourne et la paume va vers le bas", "l'avant-bras tourne et la paume va vers le haut"],
    tip: "En supination, la main peut tenir un bol de soupe.",
    cues: ["Coude plié, tu tournes l'avant-bras pour mettre la paume vers le bas.", "Coude plié, tu tournes l'avant-bras pour mettre la paume vers le haut."],
  },
  {
    terms: ["flexion dorsale", "flexion plantaire"], other: FOOT,
    means: ["à la cheville, le dessus du pied se rapproche du tibia", "à la cheville, la pointe du pied va vers le bas"],
    tip: "Le dos du pied, c'est le dessus. La plante, c'est le dessous.",
    cues: ["Tu lèves la pointe du pied en gardant le talon au sol.", "Tu te mets sur la pointe des pieds."],
  },
  {
    terms: FOOT, other: ["flexion dorsale", "flexion plantaire"],
    means: ["la plante du pied tourne vers la ligne du milieu", "la plante du pied tourne vers l'extérieur"],
    tip: "Inversion : vers l'intérieur. Éversion : vers l'extérieur.",
    cues: ["Tu tournes la plante du pied vers l'autre pied.", "Tu tournes la plante du pied vers l'extérieur."],
  },
  {
    terms: ["rotation médiale", "rotation latérale"], other: SIDE,
    means: ["l'os tourne sur lui-même vers la ligne du milieu", "l'os tourne sur lui-même vers l'extérieur"],
    tip: "La jambe ne change pas de place, elle pivote comme une poignée de porte.",
    cues: ["Jambe tendue, tu pivotes toute la jambe à la hanche : les orteils pointent vers l'intérieur.", "Jambe tendue, tu pivotes toute la jambe à la hanche : les orteils pointent vers l'extérieur."],
  },
  {
    terms: SHOULDER, other: ["protraction", "rétraction"],
    means: ["la partie du corps monte", "la partie du corps descend"],
    tip: "On regarde la scapula (l'omoplate) : elle glisse vers le haut ou vers le bas.",
    cues: ["Tu hausses les épaules vers les oreilles.", "Tes épaules sont haussées, et tu les abaisses."],
  },
  {
    terms: ["protraction", "rétraction"], other: SHOULDER,
    means: ["la scapula glisse vers l'avant", "la scapula glisse vers l'arrière"],
    tip: "La scapula, c'est l'omoplate.",
    cues: ["Tu avances les épaules, comme pour attraper un objet loin devant.", "Tu serres les omoplates l'une vers l'autre, dans le dos."],
  },
];

/** Which movement is this? */
function movement(rand: () => number): Exercise {
  const m = pick(rand, MOVEMENTS);
  const right = int(rand, 0, 1);
  const answer = m.terms[right];
  const why = `Ici, ${m.means[right]}.`;
  return {
    prompt: `${m.cues[right]} Quel est ce mouvement ?`,
    answer,
    choices: shuffle([...m.terms, ...m.other], rand),
    solution: {
      rapide: [`${why} C'est : **${answer}**.`],
      standard: [why, `C'est la définition de : **${answer}**. Le mouvement contraire : ${m.terms[1 - right]}.`],
      detaille: [
        "On fait le geste soi-même, lentement, et on regarde ce qui bouge.",
        why,
        `Deux mouvements contraires existent ici. **${capital(m.terms[0])}** : ${m.means[0]}. **${capital(m.terms[1])}** : ${m.means[1]}.`,
        `Le geste correspond à : **${answer}**.`,
        m.tip,
      ],
    },
  };
}

export const positionGenerator: Generator = {
  id: "position",
  subject: "Anatomie",
  title: "Termes de position",
  description: "Proximal, latéral, profond : situer une partie du corps.",
  make: position,
};

export const movementGenerator: Generator = {
  id: "mouvements",
  subject: "Anatomie",
  title: "Mouvements",
  description: "Flexion, abduction, supination : nommer le geste.",
  make: movement,
};
