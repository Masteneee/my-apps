// Challenges: "52 movies this year", "12 books this year", with a progress bar.
// Pure functions, tested in challenges.test.ts. The card is components/ChallengesCard.tsx.
//
// A challenge counts DIFFERENT titles you FINISHED this year (status "completed"),
// on the day the diary puts them (diaryDate). Watching the same movie twice counts once.
// Challenges are kept on this device (localStorage), so they need no new database table.

import { diaryDate } from "./diary";
import { MEDIA_TYPES, type LogWithMedia, type MediaType } from "./types";

export const CHALLENGE_GOAL_MAX = 1000;
export const CHALLENGES_MAX = 5; // per year

export type ChallengeKind = MediaType | "any";

export type Challenge = {
  kind: ChallengeKind; // "any" = every type counts
  goal: number; // whole number, 1 to CHALLENGE_GOAL_MAX
  year: number;
};

export type ChallengeProgress = {
  done: number;
  percent: number; // 0 to 100, for the bar
  left: number;
  // Where you'd be if you went at an even pace all year, so the card can say
  // "on pace" or "2 behind". Never negative wording beyond that.
  expected: number;
};

/** The localStorage key, one list per person (like the first-steps card). */
export function challengesKey(userId: string): string {
  return `media-log.challenges.${userId}`;
}

/** Day 1 to 365 (or 366) of the year, for "YYYY-MM-DD". */
function dayOfYear(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  // Date.UTC avoids time zones: we only want to count days.
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 1)) / 86_400_000) + 1;
}

function daysInYear(year: number): number {
  return dayOfYear(`${year}-12-31`);
}

export function challengeProgress(logs: LogWithMedia[], challenge: Challenge, today: string): ChallengeProgress {
  const titles = new Set<string>(); // a Set keeps each title once
  for (const log of logs) {
    if (log.status !== "completed") continue;
    if (challenge.kind !== "any" && log.media.type !== challenge.kind) continue;
    if (!diaryDate(log).startsWith(`${challenge.year}-`)) continue;
    titles.add(log.media_item_id);
  }
  const done = titles.size;
  // A past year counts as fully elapsed, a future one as not started.
  const thisYear = Number(today.slice(0, 4));
  const share =
    challenge.year < thisYear ? 1 : challenge.year > thisYear ? 0 : dayOfYear(today) / daysInYear(challenge.year);
  return {
    done,
    percent: Math.min(100, Math.round((100 * done) / challenge.goal)),
    left: Math.max(0, challenge.goal - done),
    expected: Math.floor(challenge.goal * share),
  };
}

/** "Movies", "Books"... or "Titles" for the any-type challenge. */
export function challengeLabel(kind: ChallengeKind, labels: Record<MediaType, { many: string }>): string {
  return kind === "any" ? "Titles" : labels[kind].many;
}

/** One calm line under the bar. */
export function challengeSentence(p: ChallengeProgress): string {
  if (p.left === 0) return "Done. Anything more is a bonus.";
  const gap = p.done - p.expected;
  if (gap >= 0) return `${p.left} to go, and you're on pace.`;
  return `${p.left} to go, ${-gap} behind an even pace.`;
}

/**
 * Turns whatever was in localStorage back into clean challenges.
 * Anything broken or edited by hand is dropped, never trusted.
 */
export function cleanChallenges(raw: unknown): Challenge[] {
  if (!Array.isArray(raw)) return [];
  const kinds: readonly string[] = ["any", ...MEDIA_TYPES];
  const out: Challenge[] = [];
  for (const item of raw) {
    if (typeof item !== "object" || item === null) continue;
    const { kind, goal, year } = item as Record<string, unknown>;
    if (typeof kind !== "string" || !kinds.includes(kind)) continue;
    if (!Number.isInteger(goal) || (goal as number) < 1 || (goal as number) > CHALLENGE_GOAL_MAX) continue;
    if (!Number.isInteger(year) || (year as number) < 1900 || (year as number) > 3000) continue;
    // Same kind twice in one year would just be a duplicate bar: keep the first.
    if (out.some((c) => c.kind === kind && c.year === year)) continue;
    // At most CHALLENGES_MAX per YEAR (the card shows one year at a time). A limit
    // over every year locked people out on January 1: last year's full list hid the form.
    if (out.filter((c) => c.year === year).length === CHALLENGES_MAX) continue;
    out.push({ kind: kind as ChallengeKind, goal: goal as number, year: year as number });
  }
  return out;
}
