"use client";
// Today's date key ("2026-12-19", this phone's time zone), kept up to date
// while the app stays open. Bug hunt 3: Home read the date once. Left open
// overnight (or kept in memory by the phone), the next morning it still said
// "All done for today" and "Done today" about YESTERDAY.

import { useEffect, useState } from "react";
import { todayKey } from "@/lib/checkin/date";

export function useTodayKey(): string {
  const [today, setToday] = useState(() => todayKey());
  useEffect(() => {
    // Setting the same text again doesn't redraw anything (React compares it),
    // so checking often is cheap. Only a NEW day changes the screen.
    const check = () => setToday(todayKey());
    // Once a minute: simpler than working out when midnight is in your time zone.
    const id = window.setInterval(check, 60_000);
    // Coming back to the app (phone unlocked) after a night: check right away,
    // because timers are paused while the app sleeps.
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);
  return today;
}
