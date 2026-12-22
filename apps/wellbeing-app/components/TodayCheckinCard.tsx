"use client";
// The "Today's check-in" card on the home page: start it, or see that it's
// done with a short summary (the words are in checkinCardWords, steps.ts).

import Link from "next/link";
import { useEffect, useState } from "react";
import { getCheckinStore } from "@/lib/checkin";
import { todayKey } from "@/lib/checkin/date";
import { fieldsOf } from "@/lib/checkin/merge";
import { savesSettled } from "@/lib/checkin/save-tracker";
import { answeredCount, checkinCardWords, moodFor } from "@/lib/checkin/steps";
import { buttonPrimary, buttonSecondary, card } from "./ui";
import { SkeletonLines } from "@/components/Skeleton";

type Summary = { started: boolean; answered: number; moodValue: number | null; waiting: number };

async function loadSummary(): Promise<Summary> {
  await savesSettled(); // the check-in you just left may still be saving
  const store = getCheckinStore();
  const date = todayKey();
  const checkin = await store.getCheckin(date); // also sends anything waiting from offline
  const entries = await store.getHabitEntries(date);
  const fields = fieldsOf(checkin);
  return {
    started: checkin !== null || entries.length > 0,
    answered: answeredCount(fields, entries.length),
    moodValue: fields.mood,
    waiting: await store.pendingSyncCount(),
  };
}

export function TodayCheckinCard() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [failed, setFailed] = useState(false);

  // Empty dependency list []: load once, after the card first appears.
  useEffect(() => {
    let cancelled = false;
    loadSummary()
      .then((result) => !cancelled && setSummary(result))
      // Can't load (e.g. the database tables don't exist yet): still offer the button.
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  const mood = moodFor(summary?.moodValue ?? null);
  // Not loaded yet, or it failed: the same words as a check-in you haven't started.
  const started = summary?.started ?? false;
  const words = checkinCardWords(started, summary?.answered ?? 0);

  return (
    <section className={card}>
      {/* Once something is saved the title itself says so (with the same
          seedling as the end of the check-in), so "done" shows at a glance. */}
      <h2 className="font-semibold">
        {started ? (
          <>
            <span aria-hidden="true">🌱 </span>Checked in today
          </>
        ) : (
          "Today's check-in"
        )}
      </h2>

      {!summary && !failed && <SkeletonLines />}
      {(failed || summary) && (
        <p className="mt-1 text-sm text-muted">
          {mood && <span aria-hidden="true">{mood.emoji} </span>}
          {words.text}
        </p>
      )}
      {summary !== null && summary.waiting > 0 && (
        <p className="mt-1 text-xs text-muted">
          {summary.waiting} {summary.waiting === 1 ? "change is" : "changes are"} saved on this device and will sync
          when you&apos;re online.
        </p>
      )}

      <Link href="/checkin" className={`mt-4 ${started ? buttonSecondary : buttonPrimary}`}>
        {words.button}
      </Link>
      <Link href="/habits" className="mt-2 inline-flex min-h-11 items-center text-sm text-muted underline-offset-4 hover:underline">
        Manage habits
      </Link>
    </section>
  );
}
