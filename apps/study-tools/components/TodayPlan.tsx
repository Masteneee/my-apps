"use client";
// Home screen, PLAN 5.3: what to review today in every course, soonest exam
// first, never more than DAILY_CAP cards. Each line opens that deck's review
// with ?max=N so the session stops at its share of the day.

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Course, StudySlot, StudyStore } from "@/lib/study";
import { describeTime, slotsOn } from "@/lib/study/slots";
import { daysBetween, localDate, newStartedToday, nextExam, planDeck } from "@/lib/study/sm2";
import { DAILY_CAP, planToday, type DeckToday, type TodayPlan as Plan } from "@/lib/study/today";
import { card } from "./ui";

export function TodayPlan({ store, courses }: { store: StudyStore; courses: Course[] }) {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [slots, setSlots] = useState<StudySlot[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const today = localDate(new Date().toISOString());
      const allSlots = await store.listSlots();
      if (!cancelled) setSlots(slotsOn(allSlots, today));
      const decks: DeckToday[] = [];
      // One course at a time keeps the number of requests at once small.
      for (const course of courses) {
        const exam = nextExam(course.examDates, today);
        for (const deck of await store.listDecks(course.id)) {
          if (deck.cardCount === 0) continue;
          const [cards, reviews] = await Promise.all([store.listCards(deck.id), store.listReviews(deck.id)]);
          const p = planDeck(cards.map((c) => c.id), reviews, today, exam, newStartedToday(reviews, today));
          decks.push({ deckId: deck.id, deckName: deck.name, courseName: course.name, exam, due: p.dueIds.length, fresh: p.newIds.length });
        }
      }
      if (!cancelled) setPlan(planToday(decks));
    })().catch(() => !cancelled && setPlan({ items: [], total: 0, waiting: 0 }));
    return () => {
      cancelled = true;
    };
  }, [store, courses]);

  if (!plan || courses.length === 0) return null;
  const today = localDate(new Date().toISOString());
  const courseName = (id: string | null) => courses.find((c) => c.id === id)?.name;

  return (
    <section className={`${card} space-y-3`} aria-labelledby="today-title">
      <h2 id="today-title" className="font-semibold">
        Aujourd&apos;hui{plan.total > 0 && ` : ${plan.total} carte${plan.total === 1 ? "" : "s"}`}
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
                    <span className="block truncate font-medium">{item.courseName} · {item.deckName}</span>
                    {days !== null && (
                      <span className="text-sm text-muted">{days === 0 ? "Examen aujourd'hui" : `Examen dans ${days} jour${days === 1 ? "" : "s"}`}</span>
                    )}
                  </span>
                  <span className="shrink-0 tabular-nums">{item.take} →</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {/* 5.5: today's planned study slots, as a reminder of the plan you made. */}
      {slots.length > 0 && (
        <p className="text-sm">
          <span className="text-muted">Prévu aujourd&apos;hui : </span>
          {slots.map((s) => [describeTime(s), courseName(s.courseId)].filter(Boolean).join(" · ")).join(" ; ")}
        </p>
      )}
      {plan.waiting > 0 && (
        <p className="text-sm text-muted">
          {plan.waiting} autre{plan.waiting === 1 ? "" : "s"} attendent les prochains jours : {DAILY_CAP} cartes par jour, c&apos;est assez.
        </p>
      )}
    </section>
  );
}
