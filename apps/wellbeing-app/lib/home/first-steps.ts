// "Three things to start": a small checklist on the home page for new
// people. Each step ticks itself off from what you've already done, and the
// card goes away once all three are done (or when you press Hide).
// No React here, so first-steps.test.ts can check the rules directly.
// Same idea as apps/media-log/lib/ui/first-steps.ts.

export type FirstStep = { id: "checkin" | "habit" | "three"; label: string; hint: string; href: string; done: boolean };

export function firstSteps({ checkinCount, habitCount }: { checkinCount: number; habitCount: number }): FirstStep[] {
  return [
    {
      id: "checkin",
      label: "Do today's check-in",
      hint: "A mood, three good things, a line or two. About five minutes.",
      href: "/checkin",
      done: checkinCount >= 1,
    },
    {
      id: "habit",
      label: "Add a habit to track",
      hint: "Something small, like water or a walk. You tick it in the check-in.",
      href: "/habits",
      done: habitCount >= 1,
    },
    {
      id: "three",
      label: "Check in on three days",
      hint: "That's when your streak and this week's mood start to show.",
      href: "/checkin",
      done: checkinCount >= 3,
    },
  ];
}

/** Show the card while a step is left, unless the person hid it. */
export function showFirstSteps(steps: FirstStep[], hidden: boolean): boolean {
  return !hidden && steps.some((step) => !step.done);
}

/** Where "Hide" is remembered (per person, so a second account on the same phone still sees it). */
export function firstStepsKey(userId: string): string {
  return `wellbeing:first-steps-hidden:${userId}`;
}
