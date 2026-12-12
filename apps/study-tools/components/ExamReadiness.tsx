// "Prêt pour l'examen ?" and "Calendrier de révision", on a course's page.
// All the maths is in lib/study/readiness.ts (tested); this file only draws.

import type { Mastery } from "@/lib/study/mastery";
import { calendarSummary, examReadiness, readinessSentence, reviewCalendar, reviewStreak, streakSentence } from "@/lib/study/readiness";
import type { Review } from "@/lib/study";
import { card } from "./ui";

const WEEKDAY_LETTERS = ["L", "M", "M", "J", "V", "S", "D"]; // lundi first

export function ExamReadiness({
  counts,
  reviews,
  today,
  exam,
}: {
  counts: Record<Mastery, number>;
  reviews: Review[];
  today: string;
  exam: string | null;
}) {
  const r = examReadiness(counts, today, exam);
  const grid = reviewCalendar(reviews, today);
  const streak = streakSentence(reviewStreak(reviews, today));
  if (r.total === 0) return null; // nothing to measure yet: the empty page already says what to do

  return (
    <section className={`${card} space-y-5`} aria-label="Préparation à l'examen">
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-semibold">{exam ? "Prêt pour l'examen ?" : "Où tu en es"}</h2>
          {r.daysLeft !== null && (
            <span className="text-sm text-muted">
              {r.daysLeft === 0 ? "aujourd'hui" : `dans ${r.daysLeft} jour${r.daysLeft === 1 ? "" : "s"}`}
            </span>
          )}
        </div>
        <p className="mt-2 flex items-baseline gap-2">
          <span className="text-3xl font-bold tabular-nums text-accent">{r.percent} %</span>
          <span className="text-sm text-muted">
            {r.acquired} sur {r.total} acquises
          </span>
        </p>
        <div className="ruler mt-2" aria-hidden="true">
          <span style={{ width: `${r.percent}%` }} />
        </div>
        <p className="mt-2 text-sm">{readinessSentence(r)}</p>
      </div>

      <div>
        <h3 className="text-sm font-semibold">Calendrier de révision</h3>
        <p className="text-xs text-muted">{calendarSummary(grid)}</p>
        {/* The gentle streak for this course: one free day per week, so one missed day never wipes it. */}
        {streak && <p className="mt-1 text-sm">{streak}</p>}
        {/* Columns are weeks (oldest on the left), rows are days, lundi on top. The
            numbers are in each square's title and in the summary line, so the
            colour is never the only way to read it. */}
        <div className="mt-2 flex gap-[3px] overflow-x-auto" aria-hidden="true">
          <div className="flex flex-col gap-[3px] pr-1 text-[10px] leading-3 text-muted">
            {WEEKDAY_LETTERS.map((l, i) => (
              // h-3 = 12px, the height of one day square. Without it the empty
              // labels shrink to 0px and "D" ends up beside Thursday, not Sunday.
              <span key={i} className="h-3">{i % 2 === 0 ? l : ""}</span>
            ))}
          </div>
          {grid.map((week) => (
            <div key={week[0].date} className="flex flex-col gap-[3px]">
              {week.map((day) => (
                <span
                  key={day.date}
                  title={day.future ? undefined : `${day.date} : ${day.count} réponse${day.count === 1 ? "" : "s"}`}
                  className={`ink ${day.future ? "ink-future" : day.level > 0 ? `ink-${day.level}` : ""}`}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
