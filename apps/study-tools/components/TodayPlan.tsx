"use client";
// Home screen: what to review today in every course, soonest exam
// first, at most DAILY_CAP cards (more only right before an exam). Each line opens that deck's review
// with ?max=N so the session stops at its share of the day.

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Course, StudySlot, StudyStore } from "@/lib/study";
import { describeTime, slotsOn } from "@/lib/study/slots";
import { daysBetween } from "@/lib/study/sm2";
import { DAILY_CAP, planToday, type DeckToday, type TodayPlan as Plan } from "@/lib/study/today";
import { card } from "./ui";

// `today` comes from CoursesView, the same day the decks were planned for: two
// separate clock readings could disagree after midnight ("Examen dans -1 jours").
export function TodayPlan({ store, courses, decks, today }: { store: StudyStore; courses: Course[]; decks: DeckToday[]; today: string }) {
  // The decks come from CoursesView (lib/study/overview.ts loads them once,
  // for this plan and for the progress rings). This only orders them.
  const plan = useMemo<Plan>(() => planToday(decks, DAILY_CAP, today), [decks, today]);
  const [slots, setSlots] = useState<StudySlot[]>([]);

  useEffect(() => {
    let cancelled = false;
    store
      .listSlots()
      .then((all) => !cancelled && setSlots(slotsOn(all, today)))
      .catch(() => {}); // the slots are a reminder; the plan still works without them
    return () => {
      cancelled = true;
    };
  }, [store, today]);

  if (courses.length === 0) return null;
  const courseName = (id: string | null) => courses.find((c) => c.id === id)?.name;

  return (
    <section className={`${card} space-y-3`} aria-labelledby="today-title">
      <h2 id="today-title" className="font-semibold">
        Aujourd&apos;hui
        {plan.total > 0 && (
          <>
            {" : "}
            {/* The highlighter goes on the one number that matters on this screen. */}
            <span className="mark">{plan.total} carte{plan.total === 1 ? "" : "s"}</span>
          </>
        )}
      </h2>
      {plan.total === 0 ? (
        <p className="text-sm text-muted">Rien à réviser aujourd&apos;hui. Tes cartes reviendront au bon moment.</p>
      ) : (
        <ul className="divide-y divide-line">
          {plan.items.map((item) => {
            const days = item.exam ? daysBetween(today, item.exam) : null;
            return (
              <li key={item.deckId}>
                <Link href={`/paquet/${item.deckId}/reviser?max=${item.take}`} className="flex items-center justify-between gap-3 py-3 hover:text-accent">
                  <span className="min-w-0">
                    {/* The deck name first and whole (it wraps instead of being cut):
                        it is what tells two rows of the same course apart. */}
                    <span className="block font-medium wrap-anywhere">{item.deckName}</span>
                    <span className="block text-sm text-muted">
                      {item.courseName}
                      {days !== null && (days === 0 ? " · Examen aujourd'hui" : ` · Examen dans ${days} jour${days === 1 ? "" : "s"}`)}
                    </span>
                  </span>
                  <span className="shrink-0 tabular-nums">{item.take} →</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {/* Today's planned study slots, as a reminder of the plan you made. */}
      {slots.length > 0 && (
        <p className="text-sm">
          <span className="text-muted">Prévu aujourd&apos;hui : </span>
          {slots.map((s) => [describeTime(s), courseName(s.courseId)].filter(Boolean).join(" · ")).join(" ; ")}
        </p>
      )}
      {plan.waiting > 0 && (
        <p className="text-sm text-muted">
          {plan.waiting} autre{plan.waiting === 1 ? " attend" : "s attendent"} les prochains jours : {plan.total > DAILY_CAP ? "ton examen passe d'abord." : `${DAILY_CAP} cartes par jour, c'est assez.`}
        </p>
      )}
    </section>
  );
}
