import { describe, expect, it } from "vitest";
import { createMemoryStorage } from "../auth/mock";
import { createMockStudyStore } from "./mock";
import { describeSlot, endTime, frTime, nextDateFor, slotsOn, sortSlots, weekdayOf, type StudySlot } from "./slots";
import { checkSlot } from "./validation";

const slot = (weekday: number, start: string, extra: Partial<StudySlot> = {}): StudySlot => ({
  id: `${weekday}-${start}`,
  courseId: null,
  weekday,
  start,
  minutes: 45,
  place: "",
  ...extra,
});

describe("study slots", () => {
  it("knows the day of the week, Monday = 1, Sunday = 7", () => {
    expect(weekdayOf("2026-12-07")).toBe(1); // Monday
    expect(weekdayOf("2026-12-08")).toBe(2);
    expect(weekdayOf("2026-12-13")).toBe(7); // Sunday
  });

  it("finds the next date for a weekday, today included", () => {
    expect(nextDateFor(2, "2026-12-08")).toBe("2026-12-08"); // Tuesday -> today
    expect(nextDateFor(1, "2026-12-08")).toBe("2026-12-14"); // next Monday
    expect(nextDateFor(7, "2026-12-08")).toBe("2026-12-13");
  });

  it("sorts Monday first, then by time, and picks one day's slots", () => {
    const list = [slot(3, "19:00"), slot(1, "16:00"), slot(3, "08:30")];
    expect(sortSlots(list).map((s) => s.id)).toEqual(["1-16:00", "3-08:30", "3-19:00"]);
    expect(slotsOn(list, "2026-12-09").map((s) => s.id)).toEqual(["3-08:30", "3-19:00"]); // a Wednesday
  });

  it("writes times the Québec way", () => {
    expect(frTime("16:00")).toBe("16 h");
    expect(frTime("09:30")).toBe("9 h 30");
    expect(endTime("16:00", 45)).toBe("16:45");
    expect(endTime("23:30", 60)).toBe("00:30");
    expect(describeSlot(slot(2, "16:00", { place: "Bibliothèque" }))).toBe("mardi, 16 h à 16 h 45 · Bibliothèque");
  });

  it("checks slots like the database does", () => {
    const ok = { courseId: null, weekday: 2, start: "16:00", minutes: 45, place: "  Biblio  " };
    expect(checkSlot(ok)).toEqual({ ok: true, value: { ...ok, place: "Biblio" } });
    expect(checkSlot({ ...ok, weekday: 0 }).ok).toBe(false);
    expect(checkSlot({ ...ok, start: "24:00" }).ok).toBe(false);
    expect(checkSlot({ ...ok, start: "4 PM" }).ok).toBe(false);
    expect(checkSlot({ ...ok, minutes: 10 }).ok).toBe(false);
    expect(checkSlot({ ...ok, minutes: 241 }).ok).toBe(false);
    expect(checkSlot({ ...ok, place: "x".repeat(61) }).ok).toBe(false);
  });

  it("the demo store saves, sorts, deletes, caps at 30, and a deleted course takes its slots", async () => {
    let n = 0;
    const store = createMockStudyStore(createMemoryStorage(), "u1", () => `id${++n}`);
    const course = await store.createCourse({ name: "Chimie", code: "" });
    await store.createSlot({ courseId: null, weekday: 4, start: "19:00", minutes: 30, place: "" });
    await store.createSlot({ courseId: course.id, weekday: 2, start: "16:00", minutes: 45, place: "Biblio" });
    expect((await store.listSlots()).map((s) => s.weekday)).toEqual([2, 4]);
    await store.deleteCourse(course.id);
    expect((await store.listSlots()).map((s) => s.weekday)).toEqual([4]);
    for (let i = 0; i < 29; i++) await store.createSlot({ courseId: null, weekday: 1, start: "08:00", minutes: 30, place: "" });
    await expect(store.createSlot({ courseId: null, weekday: 1, start: "09:00", minutes: 30, place: "" })).rejects.toThrow(/30/);
    const first = (await store.listSlots())[0];
    await store.deleteSlot(first.id);
    expect(await store.listSlots()).toHaveLength(29);
  });
});

describe("bug hunt (Dec 2026): slot times", () => {
  it("an end time past midnight wraps around, and a whole day comes back to the start", () => {
    expect(endTime("23:30", 60)).toBe("00:30");
    expect(endTime("22:00", 240)).toBe("02:00");
    expect(endTime("00:00", 15)).toBe("00:15");
  });

  it("the next date for a weekday works across the end of the year", () => {
    expect(nextDateFor(1, "2026-12-29")).toBe("2027-01-04"); // Tuesday -> next Monday
    expect(nextDateFor(2, "2026-12-29")).toBe("2026-12-29"); // today is Tuesday
  });
});
