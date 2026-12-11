"use client";
// "Daily reminder" on the profile page. You pick a time and download a small
// calendar file; your calendar app then reminds you every day. Why a file?
// A web app can't wake your phone at a set time without a push server, but
// your calendar already can. The file is built by lib/reminder/ics.ts (tested).

import { useState } from "react";
import { todayKey } from "@/lib/checkin/date";
import { cleanReminderTime, reminderIcs } from "@/lib/reminder/ics";
import { downloadText } from "./ExportCard";
import { buttonSecondary, card, input, label } from "./ui";

export function ReminderCard() {
  const [time, setTime] = useState("21:00");
  const [message, setMessage] = useState<string | null>(null);

  function download() {
    const clean = cleanReminderTime(time);
    if (!clean) {
      setMessage("Pick a time, like 21:00.");
      return;
    }
    const text = reminderIcs(clean, todayKey(), `${window.location.origin}/checkin`, Date.now());
    downloadText(text, "daily-checkin-reminder.ics", "text/calendar");
    setMessage(`Open the file to add a reminder at ${clean} every day.`);
  }

  return (
    <section className={`${card} space-y-3`} aria-labelledby="reminder-title">
      <h2 id="reminder-title" className="text-lg font-semibold">Daily reminder</h2>
      <p className="text-sm text-muted">
        A gentle nudge from your own calendar, once a day. No notifications from this app, nothing sent anywhere.
      </p>
      <label className={label}>
        Time
        <input type="time" className={input} value={time} onChange={(e) => setTime(e.target.value)} />
      </label>
      <button type="button" className={buttonSecondary} onClick={download}>
        Download the reminder
      </button>
      <p className="text-sm" role="status" aria-live="polite">{message}</p>
      <p className="text-xs text-muted">
        To change the time, download a new one (most calendars replace the old one). To stop it, delete the event in your calendar.
      </p>
    </section>
  );
}
