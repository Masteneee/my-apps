"use client";
// "Three things to start": a small checklist on the home page for new
// people. The rules (what ticks a step, when the card hides) are in
// lib/home/first-steps.ts. This file only draws it and remembers "Hide".

import Link from "next/link";
import { useState } from "react";
import { focusSoon } from "./useAnnounce";
import { firstSteps, firstStepsKey, showFirstSteps } from "@/lib/home/first-steps";
import { card } from "./ui";

type Props = { userId: string; checkinCount: number; habitCount: number };

function readHidden(userId: string): boolean {
  try {
    return window.localStorage.getItem(firstStepsKey(userId)) === "1";
  } catch {
    return false; // private mode can block localStorage: just show the card
  }
}

export function FirstSteps({ userId, checkinCount, habitCount }: Props) {
  // Read once when the card first appears. (The home page only draws this
  // after your data loaded in the browser, so `window` exists here.)
  const [hidden, setHidden] = useState(() => readHidden(userId));
  const steps = firstSteps({ checkinCount, habitCount });
  if (!showFirstSteps(steps, hidden)) return null;

  function hide() {
    // The card (and this button) disappear: the focus goes to the page title.
    focusSoon("home-title");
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
        <h2 id="first-steps" className="font-semibold">Three things to start</h2>
        <button type="button" onClick={hide} className="min-h-11 rounded-md px-2 text-sm text-muted hover:text-ink">
          Hide
        </button>
      </div>
      <p className="text-sm text-muted">{left === 1 ? "One left." : `${left} left.`}</p>
      <ol className="mt-3 space-y-3">
        {steps.map((step, index) => (
          <li key={step.id} className="flex gap-3">
            {/* A small round pebble with the number, or a tick once done. */}
            <span
              aria-hidden="true"
              className={`grid size-7 shrink-0 place-items-center rounded-full text-sm font-semibold ${
                step.done ? "bg-accent-soft text-accent" : "border border-accent text-accent"
              }`}
            >
              {step.done ? "✓" : index + 1}
            </span>
            <div className="min-w-0">
              {step.done ? (
                <span className="text-sm text-muted line-through">
                  {step.label}
                  <span className="sr-only"> (done)</span>
                </span>
              ) : (
                <Link href={step.href} className="-my-3 inline-block py-3 text-sm font-medium text-ink underline-offset-4 hover:underline">
                  {step.label}
                </Link>
              )}
              {!step.done && <p className="mt-0.5 text-xs text-muted">{step.hint}</p>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
