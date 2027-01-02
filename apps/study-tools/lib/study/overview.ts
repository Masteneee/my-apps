// Everything the home screen needs, loaded in ONE pass over the courses:
// today's plan for each deck (TodayPlan) and each course's progress (the ring).
// Before, TodayPlan loaded the decks by itself; the rings would have loaded
// them a second time. One pass = half the requests to the database.

import { deckProgress, addProgress, NO_PROGRESS, type Progress } from "./progress";
import { nextExam, newStartedToday, planDeck } from "./sm2";
import type { DeckToday } from "./today";
import type { Course, Review, StudyStore } from "./types";

export type Overview = {
  decks: DeckToday[]; // for planToday (lib/study/today.ts)
  progress: Record<string, Progress>; // course id -> its progress
  /** Every answer, for last week's recap (recap.ts). null = loading failed, so no recap rather than a false 0. */
  reviews: Review[] | null;
};

export async function loadOverview(store: StudyStore, courses: Course[], today: string): Promise<Overview> {
  const decks: DeckToday[] = [];
  const progress: Record<string, Progress> = {};
  const allReviews: Review[] = [];
  // One course at a time keeps the number of requests at once small.
  for (const course of courses) {
    const exam = nextExam(course.examDates, today);
    let sum = NO_PROGRESS;
    for (const deck of await store.listDecks(course.id)) {
      if (deck.cardCount === 0) continue;
      const [cards, reviews] = await Promise.all([store.listCards(deck.id), store.listReviews(deck.id)]);
      for (const r of reviews) allReviews.push(r);
      const ids = cards.map((c) => c.id);
      const p = planDeck(ids, reviews, today, exam, newStartedToday(reviews, today));
      decks.push({ deckId: deck.id, deckName: deck.name, courseName: course.name, exam, due: p.dueIds.length, fresh: p.newIds.length });
      sum = addProgress(sum, deckProgress(ids, reviews));
    }
    progress[course.id] = sum;
  }
  return { decks, progress, reviews: allReviews };
}
