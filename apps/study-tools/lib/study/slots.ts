// Study slots. "Tuesday 4 PM, at the library" is a plan; "I'll
// study this week" is a wish. Deciding WHEN and WHERE in advance makes
// starting much more likely (psychologists call it an "implementation
// intention"). A slot repeats every week.
// Pure functions only; the dates are passed in.

import { addDays } from "./sm2";

export type StudySlot = {
  id: string;
  courseId: string | null; // null = "no course in particular"
  weekday: number; // 1 = lundi ... 7 = dimanche (like the ISO standard, weeks start Monday)
  start: string; // "16:00", 24-hour clock
  minutes: number; // 15 to 240
  place: string; // "Bibliothèque", can be ""
};

export type StudySlotInput = Omit<StudySlot, "id">;

export const WEEKDAYS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
export const MAX_SLOTS = 30; // same limit as the database
export const MIN_SLOT_MINUTES = 15;
export const MAX_SLOT_MINUTES = 240;
export const MAX_PLACE_LENGTH = 60;

/** "2026-12-08" (a Tuesday) -> 2. */
export function weekdayOf(date: string): number {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  return day === 0 ? 7 : day;
}

/** Monday first, then by start time. */
export function sortSlots(slots: StudySlot[]): StudySlot[] {
  return [...slots].sort((a, b) => a.weekday - b.weekday || a.start.localeCompare(b.start));
}

/** The slots of one day, in order. */
export function slotsOn(slots: StudySlot[], date: string): StudySlot[] {
  return sortSlots(slots.filter((s) => s.weekday === weekdayOf(date)));
}

/** The first date on or after `from` that falls on `weekday`. */
export function nextDateFor(weekday: number, from: string): string {
  // Days to wait: Tuesday (2) from Friday (5) is (2 - 5 + 7) % 7 = 4. The "+ 7"
  // keeps the number positive; "% 7" turns a full week (7) into 0 (today).
  return addDays(from, (weekday - weekdayOf(from) + 7) % 7);
}

/** "16:00" -> "16 h", "16:30" -> "16 h 30" (the Québec way). */
export function frTime(start: string): string {
  const [h, m] = start.split(":");
  return m === "00" ? `${Number(h)} h` : `${Number(h)} h ${m}`;
}

/** Adds minutes to "16:00": "16:45". Past midnight wraps around (23:30 + 60 = "00:30"). */
export function endTime(start: string, minutes: number): string {
  const [h, m] = start.split(":").map(Number);
  const total = (h * 60 + m + minutes) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/** "16 h à 16 h 45 · Bibliothèque" */
export function describeTime(slot: StudySlot): string {
  const when = `${frTime(slot.start)} à ${frTime(endTime(slot.start, slot.minutes))}`;
  return slot.place ? `${when} · ${slot.place}` : when;
}

/** "mardi, 16 h à 16 h 45 · Bibliothèque" */
export function describeSlot(slot: StudySlot): string {
  return `${WEEKDAYS[slot.weekday - 1]}, ${describeTime(slot)}`;
}
