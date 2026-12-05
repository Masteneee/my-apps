// The three explanation levels (PLAN.md 5.7). Rules from Mastene:
// - never named with grades, percentiles or words about the student;
// - "Je n'ai pas compris" opens the next, more detailed version, with no
//   comment and no penalty;
// - the last choice is remembered per subject, privately (only in this
//   browser), and nothing counts how often someone asked for more detail.

import type { Level } from "./types";

/** From the least to the most detailed. */
export const LEVELS: readonly Level[] = ["rapide", "standard", "detaille"];

export const LEVEL_LABELS: Record<Level, string> = {
  rapide: "Rapide",
  standard: "Standard",
  detaille: "Pas à pas",
};

/** What each level is: it describes the explanation, never the reader. */
export const LEVEL_HINTS: Record<Level, string> = {
  rapide: "Juste les étapes clés.",
  standard: "Les étapes habituelles, comme dans un corrigé.",
  detaille: "Chaque petite étape, avec le pourquoi. Rien de sauté.",
};

export const DEFAULT_LEVEL: Level = "standard";

/** The next, more detailed level, or null if this is already the most detailed. */
export function moreDetail(level: Level): Level | null {
  const i = LEVELS.indexOf(level);
  return i >= 0 && i < LEVELS.length - 1 ? LEVELS[i + 1] : null;
}

/** A level read back from storage, checked. Anything else gives the default. */
export function cleanLevel(value: unknown): Level {
  return LEVELS.includes(value as Level) ? (value as Level) : DEFAULT_LEVEL;
}

export function levelKey(subject: string): string {
  return `study-tools:explain-level:${subject}`;
}
