// Today's plan across every course, on the home screen.
// Each deck already knows what's due (planDeck in sm2.ts). This file puts
// all decks together: the course with the soonest exam first, and a daily
// cap so a big import never turns into a wall of 300 cards.

import { daysBetween } from "./sm2";

/**
 * At most this many cards a day across all courses. About 25 minutes at
 * 15 to 20 seconds a card: a realistic daily session next to homework.
 */
export const DAILY_CAP = 80;

/**
 * In the last days before an exam, that course's cards are never cut by the cap:
 * a card cut then would never be seen before the exam. Earlier, a cut card
 * just moves to the next day, so the cap still holds.
 */
export const EXAM_RUSH_DAYS = 7;

/** What one deck has for today (from planDeck). */
export type DeckToday = {
  deckId: string;
  deckName: string;
  courseName: string;
  exam: string | null; // the course's next exam, "YYYY-MM-DD"
  due: number; // cards seen before and due today
  fresh: number; // new cards allowed today
};

export type TodayItem = DeckToday & { take: number };

export type TodayPlan = {
  items: TodayItem[]; // only decks with something to do today, in order
  total: number; // cards in today's plan (more than the cap only in an exam's last days)
  waiting: number; // cards left for the next days because of the cap
};

/**
 * Order: soonest exam first (decks without an exam last), then the deck with
 * the most due cards. The cap is spent on due cards first (they're the ones
 * you'd forget), then on new cards. `today` is only needed to know which
 * exams are close (EXAM_RUSH_DAYS); without it, every deck shares the cap.
 */
export function planToday(decks: DeckToday[], cap = DAILY_CAP, today?: string): TodayPlan {
  const ordered = [...decks].sort(
    (a, b) =>
      (a.exam ?? "9999").localeCompare(b.exam ?? "9999") || b.due - a.due || a.courseName.localeCompare(b.courseName) || a.deckName.localeCompare(b.deckName),
  );
  const examIsClose = (d: DeckToday) => {
    if (!today || !d.exam) return false;
    const days = daysBetween(today, d.exam);
    return days >= 1 && days <= EXAM_RUSH_DAYS;
  };
  let left = Math.max(0, cap);
  // Takes up to `wanted` cards from what's left of the day (all of them when the exam is close).
  const take = (d: DeckToday, wanted: number) => {
    const n = examIsClose(d) ? wanted : Math.min(wanted, left);
    left = Math.max(0, left - n);
    return n;
  };
  const takeDue = ordered.map((d) => take(d, d.due));
  const takeNew = ordered.map((d) => take(d, d.fresh));
  const items = ordered.map((d, i) => ({ ...d, take: takeDue[i] + takeNew[i] })).filter((d) => d.take > 0);
  const total = items.reduce((sum, d) => sum + d.take, 0);
  const all = decks.reduce((sum, d) => sum + d.due + d.fresh, 0);
  return { items, total, waiting: all - total };
}
