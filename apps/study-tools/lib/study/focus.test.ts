import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createMemoryStorage } from "../auth/mock";
import {
  cleanTimer,
  endSentence,
  focusStreak,
  formatClock,
  formatDuration,
  isOver,
  minutesDone,
  minutesThisWeek,
  msLeft,
  progressFraction,
  sessionFrom,
  startSentence,
  startTimer,
  weekStart,
  type FocusSession,
} from "./focus";
import { createMockStudyStore } from "./mock";
import { checkFocusSession } from "./validation";

const MIN = 60_000;
const T0 = Date.UTC(2026, 11, 4, 15, 0, 0); // Fri 2026-12-04, 10:00 in Québec

// A session on a given day, at noon on THIS computer's clock (no "Z" = local
// time). Noon UTC was the next day in time zones like UTC+14, so the stats
// tests failed there even though the app was right.
function on(day: string, minutes = 25, courseId: string | null = "c1"): FocusSession {
  return { id: `${day}-${minutes}`, courseId, startedAt: new Date(`${day}T12:00:00`).toISOString(), minutes, completed: true };
}

describe("the timer", () => {
  it("'Juste 5 minutes' lasts 5 minutes, a pomodoro 25, 'keep going' 20", () => {
    expect(startTimer("start5", null, T0).endsAt - T0).toBe(5 * MIN);
    expect(startTimer("pomodoro", null, T0).endsAt - T0).toBe(25 * MIN);
    expect(startTimer("more20", null, T0).endsAt - T0).toBe(20 * MIN);
  });

  it("counts down and stops at zero", () => {
    const t = startTimer("start5", "c1", T0);
    expect(formatClock(msLeft(t, T0))).toBe("5:00");
    expect(formatClock(msLeft(t, T0 + 61_500))).toBe("3:59"); // rounds up: never shows 0:00 early
    expect(msLeft(t, T0 + 10 * MIN)).toBe(0);
    expect(isOver(t, T0 + 5 * MIN)).toBe(true);
    expect(formatClock(0)).toBe("0:00");
  });

  it("tells how much of the timer is done, from 0 to 1", () => {
    const t = startTimer("pomodoro", "c1", T0);
    expect(progressFraction(t, T0)).toBe(0);
    expect(progressFraction(t, T0 + 12.5 * MIN)).toBe(0.5);
    expect(progressFraction(t, T0 + 90 * MIN)).toBe(1); // never past full
    expect(progressFraction(t, T0 - MIN)).toBe(0); // a clock that went back: never below empty
  });

  it("saves whole minutes, never more than the timer, and nothing under a minute", () => {
    const t = startTimer("pomodoro", "c1", T0);
    expect(sessionFrom(t, T0 + 59_000)).toBeNull();
    expect(sessionFrom(t, T0 + 12.7 * MIN)).toEqual({ courseId: "c1", startedAt: new Date(T0).toISOString(), minutes: 12, completed: false });
    expect(sessionFrom(t, T0 + 90 * MIN)).toMatchObject({ minutes: 25, completed: true });
    expect(minutesDone(t, T0 + 90 * MIN)).toBe(25);
  });

  it("reads a saved timer back, and refuses broken or tampered ones", () => {
    const t = startTimer("pomodoro", "c1", T0);
    expect(cleanTimer(JSON.parse(JSON.stringify(t)), T0 + MIN)).toEqual(t);
    expect(cleanTimer(null, T0)).toBeNull();
    expect(cleanTimer({ ...t, kind: "nap" }, T0)).toBeNull();
    expect(cleanTimer({ ...t, endsAt: t.endsAt + 600 * MIN }, T0)).toBeNull(); // a 10-hour "pomodoro"
    expect(cleanTimer({ ...t, startedAt: "soon" }, T0)).toBeNull();
    expect(cleanTimer({ ...t, courseId: 42 }, T0)).toBeNull();
    expect(cleanTimer(startTimer("start5", null, T0 + 60 * MIN), T0)).toBeNull(); // starts in an hour
  });
});

describe("stats", () => {
  it("weeks start on Monday", () => {
    expect(weekStart("2026-12-04")).toBe("2026-11-30"); // Friday -> Monday
    expect(weekStart("2026-11-30")).toBe("2026-11-30"); // Monday stays
    expect(weekStart("2026-12-06")).toBe("2026-11-30"); // Sunday -> the Monday before
  });

  it("adds up this week's minutes per course, biggest first", () => {
    const sessions = [on("2026-11-29", 60), on("2026-11-30", 25), on("2026-12-02", 50, "c2"), on("2026-12-04", 5), on("2026-12-04", 35, null)];
    expect(minutesThisWeek(sessions, "2026-12-04")).toEqual([
      { courseId: "c2", minutes: 50 },
      { courseId: null, minutes: 35 },
      { courseId: "c1", minutes: 30 }, // 25 + 5; Sunday's 60 was last week
    ]);
  });

  it("formats durations the way people say them", () => {
    expect(formatDuration(25)).toBe("25 min");
    expect(formatDuration(60)).toBe("1 h");
    expect(formatDuration(85)).toBe("1 h 25");
    expect(formatDuration(125)).toBe("2 h 05");
  });

  it("streak: days in a row, still alive until today is over, best never lost", () => {
    const sessions = [on("2026-11-20"), on("2026-11-21"), on("2026-11-22"), on("2026-11-23"), on("2026-12-02"), on("2026-12-03"), on("2026-12-03", 5)];
    expect(focusStreak(sessions, "2026-12-03")).toEqual({ current: 2, best: 4, today: true });
    // Not studied yet on the 4th: yesterday's streak still counts.
    expect(focusStreak(sessions, "2026-12-04")).toEqual({ current: 2, best: 4, today: false });
    // A day missed: the current streak is 0, the best stays.
    expect(focusStreak(sessions, "2026-12-05")).toEqual({ current: 0, best: 4, today: false });
    expect(focusStreak([], "2026-12-05")).toEqual({ current: 0, best: 0, today: false });
  });
});

describe("saving sessions", () => {
  it("checks minutes and the start time like the database does", () => {
    const now = Date.parse("2026-12-04T15:00:00Z");
    expect(checkFocusSession({ courseId: null, startedAt: "2026-12-04T14:00:00Z", minutes: 25, completed: true }, now).ok).toBe(true);
    expect(checkFocusSession({ courseId: null, startedAt: "2026-12-04T14:00:00Z", minutes: 0, completed: true }, now).ok).toBe(false);
    expect(checkFocusSession({ courseId: null, startedAt: "2026-12-04T14:00:00Z", minutes: 2.5, completed: true }, now).ok).toBe(false);
    expect(checkFocusSession({ courseId: null, startedAt: "2026-12-04T14:00:00Z", minutes: 181, completed: true }, now).ok).toBe(false);
    expect(checkFocusSession({ courseId: null, startedAt: "2026-12-05T14:00:00Z", minutes: 25, completed: true }, now).ok).toBe(false);
  });

  it("the demo store saves, lists newest first, and deleting a course removes its sessions", async () => {
    let n = 0;
    const store = createMockStudyStore(createMemoryStorage(), "u1", () => `id${++n}`, () => "2026-12-04T15:00:00.000Z");
    const course = await store.createCourse({ name: "Chimie", code: "" });
    await store.recordFocusSession({ courseId: course.id, startedAt: "2026-12-04T13:00:00.000Z", minutes: 25, completed: true });
    await store.recordFocusSession({ courseId: null, startedAt: "2026-12-04T14:00:00.000Z", minutes: 5, completed: true });
    await expect(store.recordFocusSession({ courseId: "nope", startedAt: "2026-12-04T14:00:00.000Z", minutes: 5, completed: true })).rejects.toThrow();
    expect((await store.listFocusSessions("2026-12-01T00:00:00Z")).map((s) => s.minutes)).toEqual([5, 25]);
    expect(await store.listFocusSessions("2026-12-05T00:00:00Z")).toEqual([]);
    await store.deleteCourse(course.id);
    expect((await store.listFocusSessions("2026-12-01T00:00:00Z")).map((s) => s.courseId)).toEqual([null]);
  });
});

describe("database rules (focus migration)", () => {
  const sql = readFileSync(new URL("../../supabase/migrations/20261204300000_study_focus.sql", import.meta.url), "utf8").toLowerCase();
  it("turns RLS on, every rule is about YOUR rows, nothing for logged-out visitors, no update", () => {
    expect(sql).toContain("alter table public.study_focus_sessions enable row level security");
    const policies = [...sql.matchAll(/create policy[^;]+;/g)].map((m) => m[0]);
    expect(policies.length).toBe(3);
    for (const policy of policies) expect(policy).toContain("auth.uid()) = user_id");
    expect(sql).not.toContain("using (true)");
    expect(sql).not.toMatch(/grant[^;]*update/);
    expect(sql).not.toMatch(/grant[^;]*to anon/);
  });
});

describe("bug hunt (Dec 2026): focus timer edges", () => {
  it("a session that crosses midnight counts for the day it started", () => {
    const late: FocusSession = { id: "x", courseId: "c1", startedAt: new Date("2026-12-03T23:50:00").toISOString(), minutes: 25, completed: true };
    expect(minutesThisWeek([late], "2026-12-04")).toEqual([{ courseId: "c1", minutes: 25 }]);
    expect(focusStreak([late], "2026-12-04")).toEqual({ current: 1, best: 1, today: false });
  });

  it("weeks start on Monday, even on a Sunday and across a new year", () => {
    expect(weekStart("2026-12-06")).toBe("2026-11-30"); // Sunday
    expect(weekStart("2026-11-30")).toBe("2026-11-30"); // Monday
    expect(weekStart("2027-01-01")).toBe("2026-12-28"); // Friday
  });

  it("a stopped timer saves at most MAX_SESSION_MINUTES, and nothing under a minute", () => {
    const t = startTimer("pomodoro", null, T0);
    expect(sessionFrom(t, T0 + 59_000)).toBeNull();
    expect(sessionFrom(t, T0 + 10 * 60 * MIN)?.minutes).toBe(25); // never past the end of the timer
  });

  it("a timer saved by an older version, or edited by hand, is refused instead of crashing", () => {
    expect(cleanTimer(null, T0)).toBeNull();
    expect(cleanTimer({ kind: "pomodoro", courseId: null, startedAt: "x", endsAt: 1 }, T0)).toBeNull();
    expect(cleanTimer({ kind: "start5", courseId: null, startedAt: T0, endsAt: T0 + 25 * MIN }, T0)).toBeNull();
    expect(cleanTimer({ kind: "start5", startedAt: T0, endsAt: T0 + 5 * MIN }, T0)).toBeNull(); // no courseId at all
  });
});

describe("timer sentences for screen readers (accessibility pass 2)", () => {
  it("says the length when a timer starts", () => {
    expect(startSentence("start5")).toBe("Minuterie lancée : 5 minutes.");
    expect(startSentence("pomodoro")).toContain("25 minutes");
  });
  it("offers 20 more minutes after the first 5", () => {
    expect(endSentence({ kind: "start5", minutes: 5, completed: true })).toContain("continuer 20 minutes");
  });
  it("names the break after a full pomodoro", () => {
    expect(endSentence({ kind: "pomodoro", minutes: 25, completed: true })).toContain("pause de 5 minutes");
  });
  it("says what was kept when stopped early, singular and plural", () => {
    expect(endSentence({ kind: "pomodoro", minutes: 1, completed: false })).toContain("1 minute de faite,");
    expect(endSentence({ kind: "pomodoro", minutes: 7, completed: false })).toContain("7 minutes de faites");
    expect(endSentence({ kind: "pomodoro", minutes: 0, completed: false })).toContain("rien d'enregistré");
  });
});
