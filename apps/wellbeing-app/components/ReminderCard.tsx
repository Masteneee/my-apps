"use client";
// "Daily reminder" on the profile page. You pick a time and download a small
// calendar file; your calendar app then reminds you every day. Why a file?
// A web app can't wake your phone at a set time without a push server, but
// your calendar already can. The file is built by lib/reminder/ics.ts (tested).

import { useState } from "react";
import { freshMessage } from "@/lib/a11y";
import { todayKey } from "@/lib/checkin/date";
import { cleanReminderTime, reminderIcs } from "@/lib/reminder/ics";
import { downloadText } from "./ExportCard";
import { buttonSecondary, card, input, label } from "./ui";

export function ReminderCard() {
  const [time, setTime] = useState("21:00");
  const [message, setMessage] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);

  function download() {
    const clean = cleanReminderTime(time);
    if (!clean) {
      // Tied to the time box (aria-invalid + aria-describedby), and the focus goes there.
      // Review fix: shown in its own line, not in the live status line, so
      // it's read once (by the focused box), not twice.
      setMessage(null);
      setInvalid(true);
      document.getElementById("reminder-time")?.focus();
      return;
    }
    const text = reminderIcs(clean, todayKey(), `${window.location.origin}/checkin`, Date.now());
    downloadText(text, "daily-checkin-reminder.ics", "text/calendar");
    setInvalid(false);
    // freshMessage: a second download is announced again, not skipped as "no change".
    setMessage((prev) => freshMessage(prev ?? "", `Open the file to add a reminder at ${clean} every day.`));
  }

  return (
    <section className={`${card} space-y-3`} aria-labelledby="reminder-title">
      <h2 id="reminder-title" className="text-lg font-semibold">Daily reminder</h2>
      <p className="text-sm text-muted">
        A gentle nudge from your own calendar, once a day. No notifications from this app, nothing sent anywhere.
      </p>
      <label className={label}>
        Time
        <input
          id="reminder-time"
          type="time"
          className={input}
          aria-invalid={invalid ? true : undefined}
          aria-describedby={invalid ? "reminder-error" : undefined}
          value={time}
          onChange={(e) => setTime(e.target.value)}
        />
      </label>
      <button type="button" className={buttonSecondary} onClick={download}>
        Download the reminder
      </button>
      {invalid && <p id="reminder-error" className="text-sm text-danger">Pick a time, like 21:00.</p>}
      <p id="reminder-message" className="text-sm" role="status" aria-live="polite">{message}</p>
      <p className="text-xs text-muted">
        To change the time, download a new one (most calendars replace the old one). To stop it, delete the event in your calendar.
      </p>
    </section>
  );
}
