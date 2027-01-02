import { describe, expect, it } from "vitest";
import type { FocusSession } from "./focus";
import { isRecapDay, lastWeek, weekRecap } from "./recap";
import type { Grade, Review } from "./types";

// Monday January 11, 2027. Last week = January 4 to 10.
const TODAY = "2027-01-11";
let n = 0;
const review = (cardId: string, grade: Grade, day: number, minute = 0): Review => ({
  id: `r${++n}`, cardId, grade, reviewedAt: new Date(2027, 0, day, 15, minute).toISOString(),
});
const focus = (courseId: string | null, minutes: number, day: number): FocusSession => ({
  id: `f${++n}`, courseId, minutes, completed: true, startedAt: new Date(2027, 0, day, 15).toISOString(),
});

describe("which days", () => {
  it("last week runs from Monday to Sunday, across the new year too", () => {
    expect(lastWeek(TODAY)).toEqual({ from: "2027-01-04", to: "2027-01-10" });
    expect(lastWeek("2027-01-10")).toEqual({ from: "2026-12-28", to: "2027-01-03" });
  });

  it("shows Monday to Wednesday", () => {
    const days = ["2027-01-10", "2027-01-11", "2027-01-13", "2027-01-14"];
    expect(days.map(isRecapDay)).toEqual([false, true, true, false]);
  });
});

describe("weekRecap", () => {
  it("is null when last week was empty", () => {
    expect(weekRecap([], [], TODAY)).toBeNull();
    expect(weekRecap([review("a", 3, 3), review("a", 3, 11)], [focus("c", 25, 11)], TODAY)).toBeNull();
  });

  it("counts a card learned last week, not one learned before or since", () => {
    const reviews = [
      review("last week", 3, 4), review("last week", 3, 5),
      review("before", 3, 1), review("before", 3, 2), review("before", 3, 8),
      review("since", 3, 10), review("since", 3, 11),
    ];
    expect(weekRecap(reviews, [], TODAY)?.learned).toBe(1);
  });

  it("remembered: only the first answer of a day, on a card seen on an earlier day", () => {
    const reviews = [
      review("a", 3, 4), // first time ever: not a memory test
      review("a", 1, 6), review("a", 3, 6, 5), // forgot; the retry 5 minutes later doesn't count
      review("b", 3, 2), review("b", 2, 7), // hard, but remembered
      review("c", 3, 3), review("c", 4, 9),
    ];
    expect(weekRecap(reviews, [], TODAY)?.remembered).toBe(67); // 2 out of 3
    expect(weekRecap([review("a", 3, 4)], [], TODAY)?.remembered).toBeNull();
  });

  it("adds up focus time per course, only for last week", () => {
    const sessions = [focus("calcul", 25, 4), focus("chimie", 50, 6), focus("calcul", 5, 10), focus("calcul", 90, 3), focus("calcul", 90, 11)];
    expect(weekRecap([], sessions, TODAY)?.minutes).toEqual([{ courseId: "chimie", minutes: 50 }, { courseId: "calcul", minutes: 30 }]);
  });
});
