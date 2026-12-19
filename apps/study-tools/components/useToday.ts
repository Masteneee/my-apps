"use client";
// Today's date ("YYYY-MM-DD", this computer's clock), kept up to date while
// the page stays open. Before (bug hunt 3), pages read the date once: left
// open past midnight, the home plan kept yesterday's cards and exam ("Examen
// dans -1 jours"), and the focus stats kept yesterday's week and streak.

import { useEffect, useState } from "react";
import { msUntilTomorrow } from "@/lib/study/clock";
import { localDate } from "@/lib/study/sm2";

const now = () => localDate(new Date().toISOString());

export function useToday(): string {
  const [today, setToday] = useState(now);
  useEffect(() => {
    // Setting the same string again doesn't re-draw anything (React compares it).
    const check = () => setToday(now());
    let id = 0;
    const wait = () => {
      // + 1 s: wake up just after midnight, never just before.
      id = window.setTimeout(() => {
        check();
        wait();
      }, msUntilTomorrow(Date.now()) + 1000);
    };
    wait();
    // A sleeping laptop pauses timers, so also check when the tab comes back.
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearTimeout(id);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);
  return today;
}
