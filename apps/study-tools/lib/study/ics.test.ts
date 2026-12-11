import { describe, expect, it } from "vitest";
import { escapeText, foldLine, slotsToIcs } from "./ics";
import type { StudySlot } from "./slots";

const NOW = Date.UTC(2026, 11, 10, 1, 34, 0);
const tuesday: StudySlot = { id: "s1", courseId: "c1", weekday: 2, start: "16:00", minutes: 45, place: "Bibliothèque, 2e étage" };
const names = (id: string | null) => (id === "c1" ? "Chimie" : null);

describe("study slots as a calendar file (5.6)", () => {
  it("escapes commas, semicolons, backslashes and line breaks", () => {
    expect(escapeText("a, b; c\\d\ne")).toBe("a\\, b\\; c\\\\d\\ne");
  });

  it("folds lines at 75 bytes without cutting an accented letter", () => {
    const long = "SUMMARY:" + "é".repeat(60);
    const folded = foldLine(long);
    for (const piece of folded.split("\r\n")) expect(new TextEncoder().encode(piece).length).toBeLessThanOrEqual(75);
    expect(folded.split("\r\n").map((p, i) => (i === 0 ? p : p.slice(1))).join("")).toBe(long);
    expect(foldLine("SHORT")).toBe("SHORT");
  });

  it("makes one weekly event per slot, starting on the next matching day", () => {
    // Dec 10, 2026 is a Thursday: the next Tuesday is Dec 15.
    const ics = slotsToIcs([tuesday], names, "2026-12-10", "2026-12-18", NOW);
    expect(ics.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("DTSTART:20261215T160000\r\n");
    expect(ics).toContain("DTEND:20261215T164500\r\n");
    expect(ics).toContain("RRULE:FREQ=WEEKLY;BYDAY=TU;UNTIL=20261218T235900\r\n");
    expect(ics).toContain("SUMMARY:Étude · Chimie\r\n");
    expect(ics).toContain("LOCATION:Bibliothèque\\, 2e étage\r\n");
    expect(ics).toContain("UID:s1@revise\r\n");
    expect(ics).toContain("DTSTAMP:20261210T013400Z\r\n");
    expect(ics).toContain("TRIGGER:-PT10M");
    // Every line ends with \r\n: no lone \n anywhere.
    expect(ics.replace(/\r\n/g, "")).not.toContain("\n");
  });

  it("without an exam, repeats for 15 weeks; a slot past midnight ends the next day", () => {
    const late: StudySlot = { id: "s2", courseId: null, weekday: 4, start: "23:30", minutes: 60, place: "" };
    const ics = slotsToIcs([late], names, "2026-12-10", null, NOW);
    expect(ics).toContain("DTSTART:20261210T233000"); // today is Thursday: starts today
    expect(ics).toContain("DTEND:20261211T003000");
    expect(ics).toContain("UNTIL=20270325T235900"); // 105 days later
    expect(ics).toContain("SUMMARY:Étude\r\n");
    expect(ics).not.toContain("LOCATION");
  });

  it("an empty list is still a valid calendar", () => {
    expect(slotsToIcs([], names, "2026-12-10", null, NOW)).toContain("BEGIN:VCALENDAR");
  });
});
