// The focus timer. Pure functions only: the time "now" is always
// passed in (in milliseconds), so the tests can jump 25 minutes in one line.
//
// Two ways to start:
// - "Juste 5 minutes": the hardest part of studying is starting. Five minutes
//   feels easy, and once you've started, keeping going is much easier. At the
//   end, the page offers 20 more minutes (5 + 20 = one pomodoro).
// - "Pomodoro": 25 minutes of focus, then a 5-minute break.

import { addDays, daysBetween, localDate } from "./sm2";

export const STARTER_MINUTES = 5;
export const POMODORO_MINUTES = 25;
export const KEEP_GOING_MINUTES = 20; // after "Juste 5 minutes"
export const BREAK_MINUTES = 5;
export const MAX_SESSION_MINUTES = 180; // same limit as the database

export type TimerKind = "start5" | "pomodoro" | "more20";

/** A timer in progress. Kept in the browser (localStorage) until it ends. */
export type FocusTimer = {
  kind: TimerKind;
  courseId: string | null;
  startedAt: number; // ms since 1970
  endsAt: number;
};

/** A finished session, as the database keeps it. */
export type FocusSession = {
  id: string;
  courseId: string | null;
  startedAt: string; // ISO
  minutes: number;
  completed: boolean; // went to the end of the timer
};

export type FocusSessionInput = Omit<FocusSession, "id">;

const MINUTE = 60_000;

export function lengthOf(kind: TimerKind): number {
  return kind === "start5" ? STARTER_MINUTES : kind === "more20" ? KEEP_GOING_MINUTES : POMODORO_MINUTES;
}

export function startTimer(kind: TimerKind, courseId: string | null, nowMs: number): FocusTimer {
  return { kind, courseId, startedAt: nowMs, endsAt: nowMs + lengthOf(kind) * MINUTE };
}

export function msLeft(timer: FocusTimer, nowMs: number): number {
  return Math.max(0, timer.endsAt - nowMs);
}

export function isOver(timer: FocusTimer, nowMs: number): boolean {
  return nowMs >= timer.endsAt;
}

/**
 * How much of the timer is done, from 0 (just started) to 1 (finished).
 * Drives the red progress line under the clock. Clamped, so a clock that
 * jumps (a sleeping laptop) never draws a bar past either end.
 */
export function progressFraction(timer: FocusTimer, nowMs: number): number {
  const length = timer.endsAt - timer.startedAt;
  if (length <= 0) return 1;
  return Math.min(1, Math.max(0, (nowMs - timer.startedAt) / length));
}

/** 754_000 ms -> "12:34". Rounds UP, so the clock shows 0:00 only at the very end. */
export function formatClock(ms: number): string {
  const total = Math.ceil(Math.max(0, ms) / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** Whole minutes of focus so far (never past the end of the timer). */
export function minutesDone(timer: FocusTimer, nowMs: number): number {
  return Math.floor((Math.min(nowMs, timer.endsAt) - timer.startedAt) / MINUTE);
}

/**
 * The session to save when a timer stops, or null if there's nothing worth
 * saving (less than a minute). completed = it went to the end.
 */
export function sessionFrom(timer: FocusTimer, nowMs: number): FocusSessionInput | null {
  const minutes = Math.min(MAX_SESSION_MINUTES, minutesDone(timer, nowMs));
  if (minutes < 1) return null;
  return {
    courseId: timer.courseId,
    startedAt: new Date(timer.startedAt).toISOString(),
    minutes,
    completed: isOver(timer, nowMs),
  };
}

/**
 * A timer read back from localStorage, checked: anything odd gives null
 * (a broken value must never block the page).
 */
export function cleanTimer(value: unknown, nowMs: number): FocusTimer | null {
  if (!value || typeof value !== "object") return null;
  const t = value as Record<string, unknown>;
  if (t.kind !== "start5" && t.kind !== "pomodoro" && t.kind !== "more20") return null;
  if (t.courseId !== null && typeof t.courseId !== "string") return null;
  if (typeof t.startedAt !== "number" || typeof t.endsAt !== "number") return null;
  if (!Number.isFinite(t.startedAt) || !Number.isFinite(t.endsAt)) return null;
  if (t.startedAt > nowMs + 5 * MINUTE) return null; // starts in the future
  // A real timer always lasts exactly its kind's length. Any other gap means the
  // saved value was edited by hand (or is from an old version), so we drop it.
  if (t.endsAt - t.startedAt !== lengthOf(t.kind) * MINUTE) return null;
  return { kind: t.kind, courseId: t.courseId as string | null, startedAt: t.startedAt, endsAt: t.endsAt };
}

/**
 * True if `stored` (what localStorage holds right now) is still `timer`.
 * Why: the focus page can be open in two tabs, both showing the same timer.
 * The first tab to finish it saves the session and removes it from storage;
 * the other tab then sees "not there any more" and must not save it again.
 */
export function sameTimer(stored: unknown, timer: FocusTimer): boolean {
  if (!stored || typeof stored !== "object") return false;
  const s = stored as Record<string, unknown>;
  return s.kind === timer.kind && s.startedAt === timer.startedAt && s.endsAt === timer.endsAt;
}

/**
 * What a tab does when its timer reaches the end, given what localStorage
 * holds right now (`stored`) and whether this timer was saved there.
 * - save: record the session. Skipped ONLY when the timer was in storage and
 *   storage is now empty: another tab finished it, saved it and cleared it.
 *   (Bug hunt, Dec 2026: before, a session was also skipped when another tab
 *   had merely STARTED a different timer, so it was never recorded at all.)
 * - clear: remove the timer from storage, but only if it's still this one,
 *   so we never delete the new timer another tab just started.
 */
export function finishPlan(stored: unknown, timer: FocusTimer, persisted: boolean): { save: boolean; clear: boolean } {
  return { save: !(persisted && stored === null), clear: sameTimer(stored, timer) };
}

// ---------- Stats ----------

/** The Monday of the week of `today` ("YYYY-MM-DD"). Weeks start on Monday, like at the cégep. */
export function weekStart(today: string): string {
  const day = new Date(`${today}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  // How many days since Monday: Monday (1) -> 0, Tuesday (2) -> 1, ... Sunday (0) -> 6.
  // "+ 6" then "% 7" is what turns Sunday's 0 into 6 instead of -1.
  return addDays(today, -((day + 6) % 7));
}

/** Minutes per course this week (Monday to today), biggest first. Null = no course. */
export function minutesThisWeek(sessions: FocusSession[], today: string): { courseId: string | null; minutes: number }[] {
  const monday = weekStart(today);
  const totals = new Map<string | null, number>();
  for (const s of sessions) {
    const day = localDate(s.startedAt);
    if (day < monday || day > today) continue;
    totals.set(s.courseId, (totals.get(s.courseId) ?? 0) + s.minutes);
  }
  return [...totals].map(([courseId, minutes]) => ({ courseId, minutes })).sort((a, b) => b.minutes - a.minutes);
}

/** 25 -> "25 min", 60 -> "1 h", 85 -> "1 h 25". */
export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, "0")}`;
}

/**
 * Days in a row with at least one focus session.
 * current: the streak still alive. If you haven't studied YET today, a streak
 * that ended yesterday still counts: the day isn't over.
 * best: the longest streak ever (so a break never erases what you did).
 */
export function focusStreak(sessions: FocusSession[], today: string): { current: number; best: number; today: boolean } {
  const days = [...new Set(sessions.map((s) => localDate(s.startedAt)))].filter((d) => d <= today).sort();
  let best = 0;
  let run = 0;
  for (let i = 0; i < days.length; i++) {
    // The day right after the previous one: the streak grows. A gap: start again at 1.
    run = i > 0 && daysBetween(days[i - 1], days[i]) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
  }
  const last = days.at(-1);
  const alive = last !== undefined && (last === today || last === addDays(today, -1));
  return { current: alive ? run : 0, best, today: last === today };
}

// ---------- What a screen reader hears (accessibility pass 2, Dec 2026) ----------
// The clock itself is silent (reading it every second would be unbearable), so
// the start and the end of a timer are said once, in these words.

/** Said when a timer starts. */
export function startSentence(kind: TimerKind): string {
  return `Minuterie lancée : ${lengthOf(kind)} minutes.`;
}

/** Said when a timer stops, by itself at 0:00 or with "Arrêter". */
export function endSentence(ended: { kind: TimerKind; minutes: number; completed: boolean }): string {
  if (ended.completed && ended.kind === "start5") return "Minuterie terminée. 5 minutes de faites. Tu peux continuer 20 minutes.";
  if (ended.completed) return `Minuterie terminée. Bravo, ${ended.minutes} minutes de concentration. Prends une pause de ${BREAK_MINUTES} minutes.`;
  if (ended.minutes > 0) return `Minuterie arrêtée. ${ended.minutes} minute${ended.minutes === 1 ? "" : "s"} de faite${ended.minutes === 1 ? "" : "s"}, c'est compté.`;
  return "Minuterie arrêtée. Moins d'une minute : rien d'enregistré.";
}
