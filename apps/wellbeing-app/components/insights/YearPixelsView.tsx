"use client";
// The /insights/year page: "year in pixels". Twelve columns (months), 31 rows
// (days), each square coloured by that day's mood, like a cross-stitch
// sampler you fill in one stitch a day. Tap a mood in the key to light up
// only those days: "when were my great days?" at a glance.
// The grid itself comes from lib/year-pixels.ts (pure, tested).
// It reuses the streaks' loader: only dates and moods, never the journal.

import Link from "next/link";
import { useState } from "react";
import { RANGE_OFFLINE_MESSAGE } from "@/lib/checkin/offline";
import { moodFor } from "@/lib/checkin/steps";
import { pixelYears, yearPixels, type Pixel } from "@/lib/year-pixels";
import { MOOD_COLOURS } from "../streaks/CalendarHeatmap";
import { useStreakData, type StreakData } from "../streaks/useStreakData";
import { buttonSecondary, card } from "../ui";
import { useRequireAccount } from "../useRequireAccount";
import { SkeletonPage } from "@/components/Skeleton";
import { useAnnounce } from "../useAnnounce";

const LEVELS = [5, 4, 3, 2, 1] as const;

export function YearPixelsView() {
  const { ready } = useRequireAccount();
  const { loaded, retry } = useStreakData(ready);
  if (!ready || !loaded) return <SkeletonPage />;
  if (loaded.error !== null) {
    return (
      <div className={card}>
        <p>{loaded.error === RANGE_OFFLINE_MESSAGE ? "You're offline. Your year will load when you're back online." : loaded.error}</p>
        <button type="button" onClick={retry} className={`mt-4 ${buttonSecondary}`}>
          Try again
        </button>
      </div>
    );
  }
  return <Pixels data={loaded.data} />;
}

function Pixels({ data }: { data: StreakData }) {
  const years = pixelYears(data.checkinDays, data.today);
  const [year, setYear] = useState(years[0]);
  // The mood being highlighted from the key, or null = show every mood.
  const [only, setOnly] = useState<number | null>(null);
  const grid = yearPixels(data.checkinDays, year, data.today);
  // The dimming is only visual: say what the key did, in words (accessibility pass 2).
  const { announce, region } = useAnnounce();

  function pickMood(level: (typeof LEVELS)[number], on: boolean) {
    setOnly(on ? null : level);
    const count = grid.counts[level];
    announce(on ? "Showing every mood." : `Showing only ${moodFor(level)?.label ?? level} days: ${count} day${count === 1 ? "" : "s"}.`);
  }

  const label = (p: Pixel) => {
    if (!p.date) return "";
    // Noon, not midnight: a safe time on every date, even on the night a
    // daylight-saving change skips an hour in some time zones.
    const day = new Date(`${p.date}T12:00:00`).toLocaleDateString("en-CA", { month: "short", day: "numeric" });
    if (p.future) return `${day}: still to come`;
    return `${day}: ${p.mood === null ? "no mood" : (moodFor(p.mood)?.label ?? p.mood)}`;
  };
  const cellClass = (p: Pixel) => {
    // motion-safe: the fade only happens if the device allows motion.
    const base = "block h-[11px] w-full rounded-[3px] motion-safe:transition-opacity";
    if (!p.date) return `${base} invisible`; // Feb 30: no square at all
    if (p.future) return `${base} border border-dashed border-line opacity-60`;
    if (p.mood === null) return `${base} border border-line`;
    const dim = only !== null && p.mood !== only ? " opacity-15" : "";
    return `${base} ${MOOD_COLOURS[p.mood] ?? MOOD_COLOURS[1]}${dim}`;
  };

  return (
    <div className="space-y-5">
      {region}
      <header>
        <p className="text-sm">
          <Link href="/insights" className="-my-3 inline-block py-3 text-accent underline-offset-4 hover:underline">
            ← This week
          </Link>
        </p>
        <h1 className="mt-1 text-2xl font-semibold">{year} in pixels</h1>
        <p className="mt-1 text-sm text-muted">
          {grid.moodDays === 0
            ? "No moods logged this year yet. Each check-in fills in one square."
            : `${grid.moodDays} day${grid.moodDays === 1 ? "" : "s"} with a mood. One square per day.`}
        </p>
      </header>

      {years.length > 1 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Pick a year">
          {years.map((y) => (
            <button
              key={y}
              type="button"
              aria-pressed={y === year}
              onClick={() => {
                setYear(y);
                announce(`${y} in pixels.`);
              }}
              className={`min-h-11 rounded-full border px-4 text-sm ${y === year ? "border-accent bg-accent-soft text-accent" : "border-line"}`}
            >
              {y}
            </button>
          ))}
        </div>
      )}

      <section className={`${card} sampler`} aria-labelledby="pixels-title">
        <h2 id="pixels-title" className="sr-only">
          Mood for each day of {year}
        </h2>
        <table className="w-full table-fixed border-separate border-spacing-[2px]">
          <caption className="sr-only">One column per month, one row per day of the month.</caption>
          <thead>
            <tr>
              <th scope="col" className="w-6">
                <span className="sr-only">Day</span>
              </th>
              {grid.months.map((m) => (
                <th key={m.label} scope="col" className="text-[10px] font-normal text-muted">
                  {m.label.slice(0, 1)}
                  <span className="sr-only">{m.label.slice(1)}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 31 }, (_, d) => (
              <tr key={d}>
                <th scope="row" className="pr-1 text-right text-[9px] font-normal leading-none text-muted">
                  {/* Every fifth day gets a number, so the eye can count without clutter. */}
                  {(d + 1) % 5 === 0 || d === 0 ? d + 1 : <span className="sr-only">{d + 1}</span>}
                </th>
                {grid.months.map((m) => {
                  const p = m.pixels[d];
                  return (
                    <td key={m.label} className="p-0">
                      <span className={cellClass(p)} title={label(p) || undefined}>
                        {p.date && <span className="sr-only">{label(p)}</span>}
                      </span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-4">
          <p className="text-xs text-muted" id="key-help">
            Tap a mood to see only those days.
          </p>
          <ul className="mt-2 flex flex-wrap gap-2" aria-describedby="key-help">
            {LEVELS.map((level) => {
              const mood = moodFor(level);
              const on = only === level;
              return (
                <li key={level}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => pickMood(level, on)}
                    className={`flex min-h-11 items-center gap-2 rounded-full border px-3 text-sm ${on ? "border-accent bg-accent-soft" : "border-line"}`}
                  >
                    <span aria-hidden="true" className={`inline-block h-3 w-3 rounded-[3px] ${MOOD_COLOURS[level]}`} />
                    {mood?.label ?? level}
                    <span className="tabular-nums text-muted">{grid.counts[level]}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </section>
    </div>
  );
}
