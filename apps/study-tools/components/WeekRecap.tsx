"use client";
// "La semaine passée": a small card on the home page, Monday to Wednesday.
// The numbers and the rules are in lib/study/recap.ts; this only draws them.

import { useEffect, useState } from "react";
import type { Course, FocusSession, Review, StudyStore } from "@/lib/study";
import { formatDuration } from "@/lib/study/focus";
import { isRecapDay, lastWeek, weekRecap } from "@/lib/study/recap";
import { card } from "./ui";

export function WeekRecap({ store, courses, reviews, today }: { store: StudyStore; courses: Course[]; reviews: Review[]; today: string }) {
  const [sessions, setSessions] = useState<FocusSession[] | null>(null);
  const show = isRecapDay(today);

  useEffect(() => {
    if (!show) return;
    let cancelled = false;
    // No "Z" after the time: midnight on YOUR clock, not in London.
    const since = new Date(`${lastWeek(today).from}T00:00:00`).toISOString();
    store
      .listFocusSessions(since)
      .then((list) => !cancelled && setSessions(list))
      .catch(() => {}); // the recap is a bonus: without it the page still works
    return () => {
      cancelled = true;
    };
  }, [store, today, show]);

  const recap = show && sessions ? weekRecap(reviews, sessions, today) : null;
  if (!recap) return null;

  const total = recap.minutes.reduce((sum, m) => sum + m.minutes, 0);
  const courseName = (id: string | null) => courses.find((c) => c.id === id)?.name ?? "Sans cours";
  const figures = [
    ...(total === 0 ? [] : [{ value: formatDuration(total), label: "d'étude" }]),
    { value: String(recap.learned), label: recap.learned > 1 ? "cartes acquises" : "carte acquise" },
    // No card came back last week: no percentage, rather than a made-up 0 %.
    ...(recap.remembered === null ? [] : [{ value: `${recap.remembered}\u00a0%`, label: "retenu" }]),
  ];

  return (
    <section className={`${card} space-y-3`} aria-labelledby="recap-title">
      <h2 id="recap-title" className="font-semibold">La semaine passée</h2>
      <ul className="grid grid-cols-3 gap-3">
        {figures.map((f) => (
          <li key={f.label}>
            <span className="block font-display text-2xl font-bold tabular-nums">{f.value}</span>{" "}
            <span className="text-sm text-muted">{f.label}</span>
          </li>
        ))}
      </ul>
      {recap.minutes.length > 0 && (
        <p className="text-sm text-muted">{recap.minutes.map((m) => `${courseName(m.courseId)} ${formatDuration(m.minutes)}`).join(" · ")}</p>
      )}
    </section>
  );
}
