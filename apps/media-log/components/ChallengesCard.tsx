"use client";
// Your challenges on your own stats page: "52 movies this year" with a bar.
// The counting is in lib/media/challenges.ts (tested). This file draws the
// bars, the small "add" form, and remembers the list on this device.

import { useEffect, useRef, useState } from "react";
import {
  challengeLabel,
  challengeProgress,
  challengesKey,
  challengeSentence,
  CHALLENGE_GOAL_MAX,
  CHALLENGES_MAX,
  cleanChallenges,
  type Challenge,
  type ChallengeKind,
} from "@/lib/media/challenges";
import { TYPE_LABELS } from "@/lib/media/display";
import { MEDIA_TYPES, type LogWithMedia } from "@/lib/media/types";
import { focusAfterRemoval } from "@/lib/ui/a11y";
import { useToday } from "./useToday";

function readChallenges(userId: string): Challenge[] {
  try {
    // JSON.parse can throw on a broken value: the catch below handles that too.
    return cleanChallenges(JSON.parse(window.localStorage.getItem(challengesKey(userId)) ?? "[]"));
  } catch {
    return [];
  }
}

function saveChallenges(userId: string, list: Challenge[]) {
  try {
    window.localStorage.setItem(challengesKey(userId), JSON.stringify(list));
  } catch {
    // private mode can block localStorage: the list just won't survive a reload
  }
}

export function ChallengesCard({ userId, logs }: { userId: string; logs: LogWithMedia[] }) {
  const today = useToday(); // on January 1 the card moves to the new year by itself
  const year = Number(today.slice(0, 4));
  const [list, setList] = useState(() => readChallenges(userId));
  const [kind, setKind] = useState<ChallengeKind>("movie");
  const [goal, setGoal] = useState("");
  // Accessibility pass 2: what to read out after add/remove, and where focus
  // goes when the button you pressed disappears (the effect does the focusing).
  const [said, setSaid] = useState("");
  // Review fix: the "already have one" message was screen-reader only, so a
  // sighted user pressed Add and saw nothing happen. It now shows under the form.
  const [problem, setProblem] = useState("");
  const focusNext = useRef<string | null>(null);
  useEffect(() => {
    if (!focusNext.current) return;
    document.getElementById(focusNext.current)?.focus();
    focusNext.current = null;
  });

  const mine = list.filter((c) => c.year === year);

  function update(next: Challenge[]) {
    setList(next);
    saveChallenges(userId, next);
  }

  function add(event: React.FormEvent) {
    event.preventDefault(); // stay on the page instead of reloading it
    // cleanChallenges does the checking: a bad number or a duplicate just doesn't stick.
    const next = cleanChallenges([...list, { kind, goal: Number(goal), year }]);
    // Before, a duplicate or a bad number just didn't appear, with no word why.
    if (next.length === list.length) {
      setProblem(`You already have a ${challengeLabel(kind, TYPE_LABELS).toLowerCase()} challenge this year. Remove it first to change the goal.`);
      setSaid(""); // the visible alert below reads it; don't read it twice
      return;
    }
    update(next);
    setGoal("");
    setProblem("");
    // Review fix: name the kind. A status is only re-read when its text changes,
    // so a second "Challenge added." in a row was silent.
    setSaid(`Added the ${challengeLabel(kind, TYPE_LABELS).toLowerCase()} challenge.`);
    // The form hides at the limit, taking the button you pressed with it.
    if (next.filter((c) => c.year === year).length >= CHALLENGES_MAX) focusNext.current = "challenges-title";
  }

  function remove(challenge: Challenge) {
    const kinds = mine.map((c) => c.kind);
    const neighbour = focusAfterRemoval(kinds, kinds.indexOf(challenge.kind));
    update(list.filter((c) => c !== challenge));
    setProblem("");
    setSaid(`Removed the ${challengeLabel(challenge.kind, TYPE_LABELS).toLowerCase()} challenge.`);
    focusNext.current = neighbour ? `challenge-remove-${neighbour}` : "challenges-title";
  }

  return (
    <section className="rounded-lg border border-line bg-card p-4 sm:p-5">
      <h2 id="challenges-title" tabIndex={-1} className="mb-4 text-lg font-semibold outline-none">
        Your {year} challenges
      </h2>
      <p role="status" className="sr-only">
        {said}
      </p>

      {mine.length === 0 && <p className="text-sm text-muted">Set a goal, like 52 movies this year, and watch the bar fill up.</p>}

      <ul className="space-y-4">
        {mine.map((challenge) => {
          const p = challengeProgress(logs, challenge, today);
          const label = challengeLabel(challenge.kind, TYPE_LABELS);
          return (
            <li key={challenge.kind}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-semibold">
                  {challenge.goal} {label.toLowerCase()}
                </span>
                <span className="tabular-nums text-sm text-muted">
                  {p.done} / {challenge.goal}
                </span>
              </div>
              <div
                className="mt-1 h-3 overflow-hidden rounded-full bg-raised"
                role="progressbar"
                aria-label={`${label} challenge`}
                aria-valuemin={0}
                aria-valuemax={challenge.goal}
                aria-valuenow={Math.min(p.done, challenge.goal)}
              >
                <div className="h-full rounded-full bg-accent" style={{ width: `${p.percent}%` }} />
              </div>
              <div className="mt-1 flex items-baseline justify-between gap-3 text-sm text-muted">
                <span>{challengeSentence(p)}</span>
                <button
                  id={`challenge-remove-${challenge.kind}`}
                  type="button"
                  className="min-h-11 text-xs underline hover:text-ink"
                  onClick={() => remove(challenge)}
                >
                  Remove<span className="sr-only"> the {label.toLowerCase()} challenge</span>
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      {mine.length < CHALLENGES_MAX && (
        <form onSubmit={add} className="mt-4 flex flex-wrap items-end gap-2">
          <label className="text-sm">
            <span className="block text-muted">Goal</span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={CHALLENGE_GOAL_MAX}
              required
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              className="mt-1 w-24 rounded-md border border-line bg-raised px-2 py-2"
            />
          </label>
          <label className="text-sm">
            <span className="block text-muted">What</span>
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as ChallengeKind)}
              className="mt-1 rounded-md border border-line bg-raised px-2 py-2"
            >
              {MEDIA_TYPES.map((type) => (
                <option key={type} value={type}>
                  {TYPE_LABELS[type].many}
                </option>
              ))}
              <option value="any">Anything</option>
            </select>
          </label>
          <button type="submit" className="min-h-11 rounded-md bg-accent px-4 font-medium text-accent-ink hover:bg-accent-hover">
            Add challenge
          </button>
        </form>
      )}
      {/* Always on the page (empty most of the time) so screen readers notice when text appears in it. */}
      <p role="alert" className="mt-2 text-sm text-danger empty:hidden">
        {problem}
      </p>
      <p className="mt-3 text-xs text-muted">Counts different titles you finished this year. Kept on this device.</p>
    </section>
  );
}
