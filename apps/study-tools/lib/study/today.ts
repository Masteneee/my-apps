// PLAN 5.3: today's plan across every course, on the home screen.
// Each deck already knows what's due (planDeck in sm2.ts). This file puts
// all decks together: the course with the soonest exam first, and a daily
// cap so a big import never turns into a wall of 300 cards.

/**
 * At most this many cards a day across all courses. About 25 minutes at
 * 15 to 20 seconds a card: a realistic daily session next to homework.
 */
export const DAILY_CAP = 80;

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
  total: number; // cards in today's plan (never more than the cap)
  waiting: number; // cards left for the next days because of the cap
};

/**
 * Order: soonest exam first (decks without an exam last), then the deck with
 * the most due cards. The cap is spent on due cards first (they're the ones
 * you'd forget), then on new cards.
 */
export function planToday(decks: DeckToday[], cap = DAILY_CAP): TodayPlan {
  const ordered = [...decks].sort(
    (a, b) =>
      (a.exam ?? "9999").localeCompare(b.exam ?? "9999") || b.due - a.due || a.courseName.localeCompare(b.courseName) || a.deckName.localeCompare(b.deckName),
  );
  let left = Math.max(0, cap);
  const takeDue = ordered.map((d) => {
    const n = Math.min(d.due, left);
    left -= n;
    return n;
  });
  const takeNew = ordered.map((d) => {
    const n = Math.min(d.fresh, left);
    left -= n;
    return n;
  });
  const items = ordered.map((d, i) => ({ ...d, take: takeDue[i] + takeNew[i] })).filter((d) => d.take > 0);
  const total = items.reduce((sum, d) => sum + d.take, 0);
  const all = decks.reduce((sum, d) => sum + d.due + d.fresh, 0);
  return { items, total, waiting: all - total };
}
