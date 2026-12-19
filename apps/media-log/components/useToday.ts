"use client";
// Today's local date ("YYYY-MM-DD") that CHANGES at midnight while the page is
// open. Before (bug hunt 3, Dec 2026), screens read localToday() once per draw,
// so a stats page left open overnight kept yesterday as "today" until something
// else made it draw again. The timing is msUntilNextDay() in lib/ui/today.ts (tested).

import { useSyncExternalStore } from "react";
import { msUntilNextDay } from "@/lib/ui/today";
import { localToday } from "@/lib/media/validation";

function subscribe(wake: () => void) {
  let timer: ReturnType<typeof setTimeout>;
  // +1 second, so we're safely past midnight when we look at the clock again.
  const schedule = () => {
    timer = setTimeout(() => {
      wake();
      schedule();
    }, msUntilNextDay(new Date()) + 1000);
  };
  schedule();
  // A sleeping laptop can fire the timer late; coming back to the tab checks right away.
  document.addEventListener("visibilitychange", wake);
  return () => {
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", wake);
  };
}

/** "2026-12-19". React only draws again when the text actually changes. */
export function useToday(): string {
  return useSyncExternalStore(subscribe, () => localToday(), () => localToday());
}
