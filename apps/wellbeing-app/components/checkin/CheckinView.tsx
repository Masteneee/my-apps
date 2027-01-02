"use client";
// The /checkin page: checks you're logged in, works out TODAY (in your time
// zone), loads what's already saved for today, then shows the flow.

import { useEffect, useState } from "react";
import { getCheckinStore, type Checkin, type Habit, type HabitEntry } from "@/lib/checkin";
import { isCheckinOutdated, todayKey } from "@/lib/checkin/date";
import { savesSettled } from "@/lib/checkin/save-tracker";
import { buttonSecondary, card } from "../ui";
import { useRequireAccount } from "../useRequireAccount";
import { CheckinFlow } from "./CheckinFlow";
import { SkeletonPage } from "@/components/Skeleton";

type Day = { date: string; checkin: Checkin | null; entries: HabitEntry[]; habits: Habit[] };
type Loaded = { day: Day; error: null } | { day: null; error: string };

async function loadToday(): Promise<Day> {
  await savesSettled(); // a check-in you just left may still be saving
  // Worked out in the browser, never on the server: only the phone knows its time zone.
  const date = todayKey();
  const store = getCheckinStore();
  // One after the other: the first call also sends anything waiting from offline.
  const checkin = await store.getCheckin(date);
  const entries = await store.getHabitEntries(date);
  const habits = await store.listHabits();
  return { date, checkin, entries, habits };
}

export function CheckinView() {
  const { ready } = useRequireAccount();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [attempt, setAttempt] = useState(0); // bumping it re-runs the effect ("Try again")

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    loadToday()
      .then((day) => !cancelled && setLoaded({ day, error: null }))
      .catch((err) => {
        if (cancelled) return;
        setLoaded({ day: null, error: err instanceof Error ? err.message : "Couldn't load today's check-in." });
      });
    return () => {
      cancelled = true;
    };
  }, [ready, attempt]);

  // Left open overnight, this page kept yesterday's date, and the next morning's
  // mood replaced yesterday's. So while it's open we check if a new day started
  // (see isCheckinOutdated) and load that day instead. The old flow saves what
  // was typed as it goes away (useCheckinSaver).
  const openDay = loaded?.day?.date;
  useEffect(() => {
    if (!openDay) return;
    const check = () => {
      if (document.visibilityState !== "visible" || !isCheckinOutdated(openDay)) return;
      setLoaded(null); // yesterday's screen goes away now: a quick tap can't land on it
      setAttempt((n) => n + 1);
    };
    const id = window.setInterval(check, 60_000);
    // Phones pause timers while the app sleeps, so check again when you come back.
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", check);
    };
  }, [openDay]);

  if (!ready || !loaded) return <SkeletonPage />;

  if (loaded.error !== null) {
    return (
      <div className={card}>
        <p>Couldn&apos;t load today&apos;s check-in: {loaded.error}</p>
        <button type="button" onClick={() => setAttempt((n) => n + 1)} className={`mt-4 ${buttonSecondary}`}>
          Try again
        </button>
      </div>
    );
  }

  const { day } = loaded;
  // key={day.date}: a different day = a fresh flow with fresh state.
  return <CheckinFlow key={day.date} date={day.date} checkin={day.checkin} entries={day.entries} habits={day.habits} />;
}
