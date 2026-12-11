// The "three things to start" card on the home screen for new people.
// Each step ticks itself off from what you've already done, and the card
// goes away by itself once all three are done (or when you press Hide).
// No React here, so first-steps.test.ts can check the rules directly.

export type FirstStep = { id: "log" | "follow" | "three"; label: string; hint: string; href: string; done: boolean };

export function firstSteps({ logCount, followingCount }: { logCount: number; followingCount: number }): FirstStep[] {
  return [
    {
      id: "log",
      label: "Log something you finished",
      hint: "A movie, a show, a book, a game. Rate it if you like.",
      href: "/search",
      done: logCount >= 1,
    },
    {
      id: "follow",
      label: "Follow someone",
      hint: "Their logs and reviews fill the strip at the top.",
      href: "/feed",
      done: followingCount >= 1,
    },
    {
      id: "three",
      label: "Log three titles",
      hint: "After three, the picks below start to fit your taste.",
      href: "/search",
      done: logCount >= 3,
    },
  ];
}

/** Show the card while a step is left, unless the person hid it. */
export function showFirstSteps(steps: FirstStep[], hidden: boolean): boolean {
  return !hidden && steps.some((step) => !step.done);
}

/** Where "Hide" is remembered (per person, so a second account on the same computer still sees it). */
export function firstStepsKey(userId: string): string {
  return `media-log:first-steps-hidden:${userId}`;
}
