"use client";
// "Three things to start": a small checklist on the home screen for new
// people. The rules (what ticks a step, when the card hides) are in
// lib/ui/first-steps.ts. This file only draws it and remembers "Hide".

import Link from "next/link";
import { useState } from "react";
import { firstSteps, firstStepsKey, showFirstSteps } from "@/lib/ui/first-steps";

type Props = { userId: string; logCount: number; followingCount: number };

function readHidden(userId: string): boolean {
  try {
    return window.localStorage.getItem(firstStepsKey(userId)) === "1";
  } catch {
    return false; // private mode can block localStorage: just show the card
  }
}

export function FirstSteps({ userId, logCount, followingCount }: Props) {
  // Read once when the card first appears. (The home screen only draws after
  // the profile loaded in the browser, so `window` exists here.)
  const [hidden, setHidden] = useState(() => readHidden(userId));
  const steps = firstSteps({ logCount, followingCount });
  if (!showFirstSteps(steps, hidden)) return null;

  function hide() {
    // This whole card (and the Hide button with focus) disappears, so move
    // focus to the page's title first instead of losing it.
    document.getElementById("home-title")?.focus();
    setHidden(true);
    try {
      window.localStorage.setItem(firstStepsKey(userId), "1");
    } catch {
      // can't remember it: it just comes back next visit
    }
  }

  const left = steps.filter((step) => !step.done).length;

  return (
    <section aria-labelledby="first-steps" className="rounded-lg border border-line bg-card p-5 sm:p-6">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="first-steps" className="text-2xl">
          Three things to start
        </h2>
        <button type="button" onClick={hide} className="rounded-md px-2 py-1 text-sm text-muted hover:text-ink">
          Hide<span className="sr-only"> these first steps</span>
        </button>
      </div>
      <p className="mt-1 text-sm text-muted">{left === 1 ? "One left." : `${left} left.`}</p>
      <ol className="mt-4 grid gap-3 sm:grid-cols-3">
        {steps.map((step, index) => (
          <li key={step.id} className={`rounded-md border p-3 ${step.done ? "border-line" : "border-line-strong"}`}>
            <div className="flex items-center gap-2">
              {/* The number in the marquee font, or a tick once done. */}
              <span
                aria-hidden="true"
                className={`font-display grid size-7 shrink-0 place-items-center rounded-full text-base font-extrabold ${
                  step.done ? "bg-ok/15 text-ok" : "bg-accent-soft text-accent"
                }`}
              >
                {step.done ? "✓" : index + 1}
              </span>
              {step.done ? (
                <span className="text-sm text-muted line-through">
                  {step.label}
                  <span className="sr-only"> (done)</span>
                </span>
              ) : (
                <Link href={step.href} className="text-sm font-medium text-ink hover:text-accent">
                  {step.label}
                </Link>
              )}
            </div>
            {!step.done && <p className="mt-1.5 text-xs text-muted">{step.hint}</p>}
          </li>
        ))}
      </ol>
    </section>
  );
}
