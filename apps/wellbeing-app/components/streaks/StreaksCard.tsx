"use client";
// The "Streaks" card on the home page: your check-in streak and your best
// three habit streaks, with a link to the full page (/streaks).
// Also this week's average mood, with a link to the weekly insights
// (/insights). Same data, so no second load.

import Link from "next/link";
import { formatMood, weeklyMoods } from "@/lib/insights";
import { streakHint } from "@/lib/streaks";
import { card, link } from "../ui";
import type { Loaded } from "./useStreakData";
import { SkeletonLines } from "@/components/Skeleton";

// The home page loads the data once (useStreakData) and passes it here and
// to the "Three things to start" card. null = still loading.
export function StreaksCard({ loaded }: { loaded: Loaded | null }) {

  return (
    <section className={card}>
      <h2 className="font-semibold">Streaks</h2>

      {!loaded && <SkeletonLines />}
      {loaded?.error && <p className="mt-1 text-sm text-muted">{loaded.error}</p>}

      {loaded?.data && (
        <>
          <p className="mt-1 text-sm">
            {/* The flame only shows while a streak is alive: at 0 there is nothing burning. */}
            {loaded.data.summary.checkin.current > 0 && <span aria-hidden="true">🔥 </span>}
            <strong className="tabular-nums">{loaded.data.summary.checkin.current}</strong> check-in{" "}
            {loaded.data.summary.checkin.current === 1 ? "day" : "days"} in a row.{" "}
            <span className="text-muted">{streakHint(loaded.data.summary.checkin)}</span>
          </p>

          {/* Your 3 longest current habit streaks. [...list] copies it: sort() would change the original. */}
          <ul className="mt-2 space-y-1 text-sm text-muted">
            {[...loaded.data.summary.habits]
              .filter((h) => h.streak.current > 0)
              .sort((a, b) => b.streak.current - a.streak.current)
              .slice(0, 3)
              .map(({ habit, streak }) => (
                <li key={habit.id} className="flex">
                  {/* Always the same width, with or without an emoji, so the names line up. */}
                  <span aria-hidden="true" className="w-6 shrink-0">{habit.icon ?? ""}</span>
                  <span className="min-w-0">{habit.name}: {streak.current} {streak.current === 1 ? "day" : "days"}</span>
                </li>
              ))}
          </ul>
          <ThisWeekMood checkinDays={loaded.data.checkinDays} today={loaded.data.today} />
        </>
      )}

      {/* These three links are how you reach the other screens, so each one
          gets its own full-width row (44px tall) instead of a wrapped line. */}
      <div className="mt-3 grid divide-y divide-line border-t border-line">
        {[
          { href: "/insights", label: "Weekly insights" },
          { href: "/streaks", label: "Streaks and calendar" },
          { href: "/breathe", label: "Breathing exercise" },
        ].map((item) => (
          <Link key={item.href} href={item.href} className={`${link} flex min-h-11 items-center justify-between text-sm`}>
            {item.label}
            <span aria-hidden="true">→</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

/** "This week: average mood 3.8 (4 days)." Nothing until there's a mood this week. */
function ThisWeekMood({ checkinDays, today }: { checkinDays: { date: string; mood: number | null }[]; today: string }) {
  // weeklyMoods(..., 1) = just the current week (Monday to today).
  const [week] = weeklyMoods(checkinDays, today, 1);
  if (week.average === null) return null;
  return (
    <p className="mt-2 text-sm">
      This week: average mood <strong className="tabular-nums">{formatMood(week.average)}</strong>{" "}
      <span className="text-muted">
        ({week.moodDays} {week.moodDays === 1 ? "day" : "days"})
      </span>
    </p>
  );
}
