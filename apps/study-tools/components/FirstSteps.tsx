"use client";
// "Trois choses pour commencer": a small checklist on the home screen for
// new people. The rules (what ticks a step, when the card hides) are in
// lib/study/first-steps.ts. This file only draws it and remembers "Masquer".

import Link from "next/link";
import { useState } from "react";
import type { Course } from "@/lib/study";
import { firstSteps, firstStepsKey, showFirstSteps } from "@/lib/study/first-steps";
import type { Overview } from "@/lib/study/overview";
import { card } from "./ui";
import { focusSoon } from "./useAnnounce";

function readHidden(userId: string): boolean {
  try {
    return window.localStorage.getItem(firstStepsKey(userId)) === "1";
  } catch {
    return false; // private mode can block localStorage: just show the card
  }
}

export function FirstSteps({ userId, courses, overview }: { userId: string; courses: Course[]; overview: Overview }) {
  // Read once when the card first appears. (CoursesView only draws this after
  // the data loaded in the browser, so `window` exists here.)
  const [hidden, setHidden] = useState(() => readHidden(userId));
  const steps = firstSteps(courses, overview);
  if (!showFirstSteps(steps, hidden)) return null;

  function hide() {
    // The card (and this button) disappear: the focus goes to "Mes cours" just below.
    focusSoon("mes-cours");
    setHidden(true);
    try {
      window.localStorage.setItem(firstStepsKey(userId), "1");
    } catch {
      // can't remember it: it just comes back next visit
    }
  }

  const left = steps.filter((step) => !step.done).length;

  return (
    <section aria-labelledby="first-steps" className={card}>
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="first-steps" className="text-xl font-semibold">Trois choses pour commencer</h2>
        <button type="button" onClick={hide} className="rounded-md px-2 py-1 text-sm text-muted hover:text-ink">
          Masquer
        </button>
      </div>
      <p className="mt-1 text-sm text-muted">{left === 1 ? "Plus qu'une." : `Encore ${left}.`}</p>
      <ol className="mt-4 grid gap-3 sm:grid-cols-3">
        {steps.map((step, index) => (
          <li key={step.id} className="flex gap-3">
            {/* The number circled in blue ink, like in a notebook; a tick once done. */}
            <span
              aria-hidden="true"
              className={`grid size-7 shrink-0 place-items-center rounded-full border-2 font-display text-sm font-bold ${
                step.done ? "border-line text-muted" : "border-accent text-accent"
              }`}
            >
              {step.done ? "✓" : index + 1}
            </span>
            <div className="min-w-0">
              {step.done ? (
                <span className="text-sm text-muted line-through">
                  {step.label}
                  <span className="sr-only"> (fait)</span>
                </span>
              ) : (
                <Link href={step.href} className="text-sm font-medium text-ink hover:text-accent">
                  {step.label}
                </Link>
              )}
              {!step.done && <p className="mt-1 text-xs text-muted">{step.hint}</p>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
