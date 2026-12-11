// PLAN 5.6: the study slots as an .ics file, the calendar format every app
// understands (Google Calendar, Apple Calendar, Outlook). No account and no
// connection to your calendar: you download one file and open it.
//
// An .ics file is plain text, one "property" per line:
//   BEGIN:VEVENT
//   SUMMARY:Étude · Chimie
//   DTSTART:20261208T160000      <- Dec 8, 16:00, in YOUR time zone
//   RRULE:FREQ=WEEKLY;BYDAY=TU;UNTIL=20261217T235959   <- every Tuesday until the exam
//   END:VEVENT
// The rules come from the standard (RFC 5545): lines end with \r\n, a line
// longer than 75 bytes is cut and continued with a space, and the
// characters , ; \ and line breaks inside text get a backslash before them.

import { addDays } from "./sm2";
import { endTime, nextDateFor, sortSlots, type StudySlot } from "./slots";

const ICS_DAYS = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];

/** Without an exam date, slots repeat for 15 weeks: one cégep semester. */
export const DEFAULT_WEEKS = 15;

/** Text inside an .ics line: \ , ; and line breaks need a backslash. */
export function escapeText(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/**
 * Cuts a line into pieces of at most 75 BYTES (é is 2 bytes in UTF-8), each
 * piece after the first starting with a space. Never cuts a letter in half.
 */
export function foldLine(line: string): string {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = "";
  let bytes = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    const limit = parts.length === 0 ? 75 : 74; // continuation lines start with a space
    if (bytes + size > limit) {
      parts.push(current);
      current = "";
      bytes = 0;
    }
    current += char;
    bytes += size;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

/** "2026-12-08" + "16:00" -> "20261208T160000" (no Z: the calendar's own time zone). */
function localStamp(date: string, time: string): string {
  return `${date.replaceAll("-", "")}T${time.replace(":", "")}00`;
}

/** Ms since 1970 -> "20261210T013400Z" (UTC, for DTSTAMP). */
function utcStamp(ms: number): string {
  return new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/**
 * The whole file. `today` is "YYYY-MM-DD"; `lastDay` is when the slots stop
 * repeating (the last exam), or null for DEFAULT_WEEKS weeks.
 */
export function slotsToIcs(
  slots: StudySlot[],
  courseName: (id: string | null) => string | null,
  today: string,
  lastDay: string | null,
  nowMs: number,
): string {
  const until = lastDay ?? addDays(today, DEFAULT_WEEKS * 7);
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Revise//Plages d'etude//FR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  for (const slot of sortSlots(slots)) {
    const first = nextDateFor(slot.weekday, today);
    // A slot past midnight (23:30 + 60 min) ends the next day.
    const end = endTime(slot.start, slot.minutes);
    const endDate = end < slot.start ? addDays(first, 1) : first;
    const course = courseName(slot.courseId);
    lines.push(
      "BEGIN:VEVENT",
      `UID:${slot.id}@revise`,
      `DTSTAMP:${utcStamp(nowMs)}`,
      `DTSTART:${localStamp(first, slot.start)}`,
      `DTEND:${localStamp(endDate, end)}`,
      `RRULE:FREQ=WEEKLY;BYDAY=${ICS_DAYS[slot.weekday - 1]};UNTIL=${localStamp(until, "23:59")}`,
      `SUMMARY:${escapeText(course ? `Étude · ${course}` : "Étude")}`,
      ...(slot.place ? [`LOCATION:${escapeText(slot.place)}`] : []),
      // A reminder 10 minutes before: the moment you decided to start.
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      "TRIGGER:-PT10M",
      `DESCRIPTION:${escapeText(course ? `Étude · ${course} dans 10 minutes` : "Étude dans 10 minutes")}`,
      "END:VALARM",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(foldLine).join("\r\n") + "\r\n";
}
