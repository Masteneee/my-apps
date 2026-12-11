// "Trois choses pour commencer": a small checklist on the home screen for
// new people. Each step ticks itself off from what's already in the
// notebook, and the card goes away once all three are done (or on Masquer).
// No React here, so first-steps.test.ts can check the rules directly.
// Same idea as apps/media-log/lib/ui/first-steps.ts.

import type { Overview } from "./overview";
import type { Course } from "./types";

export type FirstStep = { id: "course" | "cards" | "review"; label: string; hint: string; href: string; done: boolean };

export function firstSteps(courses: Course[], overview: Overview): FirstStep[] {
  // Add up every course's progress: total = cards written, seen = cards answered.
  let total = 0;
  let seen = 0;
  for (const p of Object.values(overview.progress)) {
    total += p.total;
    seen += p.seen;
  }
  const firstCourse = courses[0] ? `/cours/${courses[0].id}` : "#ajouter-cours";
  const firstDeck = overview.decks[0];
  return [
    {
      id: "course",
      label: "Ajoute un cours",
      hint: "Par exemple « Chimie générale ». Le formulaire est en bas de la page.",
      href: "#ajouter-cours",
      done: courses.length >= 1,
    },
    {
      id: "cards",
      label: "Écris tes premières cartes",
      hint: "Ouvre ton cours, crée un paquet, puis une question par carte.",
      href: firstCourse,
      done: total >= 1,
    },
    {
      id: "review",
      label: "Fais ta première révision",
      hint: "Réponds à quelques cartes : Révise te les remontre juste avant que tu les oublies.",
      href: firstDeck ? `/paquet/${firstDeck.deckId}/reviser` : firstCourse,
      done: seen >= 1,
    },
  ];
}

/** Show the card while a step is left, unless the person hid it. */
export function showFirstSteps(steps: FirstStep[], hidden: boolean): boolean {
  return !hidden && steps.some((step) => !step.done);
}

/** Where "Masquer" is remembered (per person, so a second account on the same computer still sees it). */
export function firstStepsKey(userId: string): string {
  return `revise:first-steps-hidden:${userId}`;
}
