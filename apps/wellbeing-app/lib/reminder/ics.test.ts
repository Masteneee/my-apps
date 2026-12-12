import { describe, expect, it } from "vitest";
import { cleanReminderTime, reminderIcs } from "./ics";

describe("cleanReminderTime", () => {
  it("accepts 24-hour times only", () => {
    expect(cleanReminderTime("21:00")).toBe("21:00");
    expect(cleanReminderTime(" 07:30 ")).toBe("07:30");
    expect(cleanReminderTime("24:00")).toBeNull();
    expect(cleanReminderTime("9:00")).toBeNull();
    expect(cleanReminderTime("21:60")).toBeNull();
  });
});

describe("reminderIcs", () => {
  const text = reminderIcs("21:30", "2026-12-11", "https://example.com/checkin", Date.UTC(2026, 11, 11, 7, 0, 0));

  it("is a daily event at the picked local time, with an alert", () => {
    expect(text).toContain("DTSTART:20261211T213000\r\n");
    expect(text).toContain("RRULE:FREQ=DAILY\r\n");
    expect(text).toContain("DTSTAMP:20261211T070000Z\r\n");
    expect(text).toContain("BEGIN:VALARM\r\nACTION:DISPLAY");
    expect(text).toContain("URL:https://example.com/checkin\r\n");
  });

  it("uses \\r\\n line endings and opens and closes cleanly", () => {
    expect(text.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(text.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(text.replace(/\r\n/g, "")).not.toMatch(/\n/);
  });
});

describe("reminderIcs long lines", () => {
  // A long preview address (like a Vercel branch URL) makes the URL line longer than 75.
  const longUrl = "https://wellbeing-app-git-marathon-someone-projects-abc123.vercel.app/checkin";
  const text = reminderIcs("21:30", "2026-12-11", longUrl, Date.UTC(2026, 11, 11, 7, 0, 0));

  it("folds lines so none is longer than 75 characters (RFC 5545)", () => {
    for (const line of text.split("\r\n")) expect(line.length).toBeLessThanOrEqual(75);
  });

  it("unfolds back to the same URL (a calendar removes \\r\\n + space)", () => {
    expect(text.replace(/\r\n /g, "")).toContain(`URL:${longUrl}\r\n`);
  });
});
