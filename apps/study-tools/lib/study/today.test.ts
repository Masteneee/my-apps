import { describe, expect, it } from "vitest";
import { addDays, newStartedToday, planDeck } from "./sm2";
import { DAILY_CAP, planToday, type DeckToday } from "./today";
import type { Review } from "./types";

const deck = (deckName: string, courseName: string, exam: string | null, due: number, fresh: number): DeckToday => ({
  deckId: deckName,
  deckName,
  courseName,
  exam,
  due,
  fresh,
});

describe("today's plan across courses", () => {
  it("puts the soonest exam first, decks without an exam last", () => {
    const plan = planToday([deck("Atomes", "Chimie", null, 5, 0), deck("Intégrales", "Calcul", "2026-12-18", 3, 0), deck("Kant", "Philo", "2026-12-10", 1, 0)]);
    expect(plan.items.map((d) => d.deckName)).toEqual(["Kant", "Intégrales", "Atomes"]);
    expect(plan.total).toBe(9);
    expect(plan.waiting).toBe(0);
  });

  it("spends the daily cap on due cards first, then new ones", () => {
    const plan = planToday([deck("A", "Chimie", "2026-12-10", 10, 20), deck("B", "Calcul", "2026-12-18", 30, 20)], 50);
    // Due: 10 (A) + 30 (B) = 40, then 10 new cards from A (soonest exam).
    expect(plan.items.map((d) => [d.deckName, d.take])).toEqual([["A", 20], ["B", 30]]);
    expect(plan.total).toBe(50);
    expect(plan.waiting).toBe(30);
  });

  it("a 300-card import never becomes a 300-card day", () => {
    const plan = planToday([deck("Import", "Bio", null, 0, 300)]);
    expect(plan.total).toBe(80);
    expect(plan.waiting).toBe(220);
  });

  it("nothing to do gives an empty plan", () => {
    expect(planToday([deck("A", "Chimie", null, 0, 0)])).toEqual({ items: [], total: 0, waiting: 0 });
    expect(planToday([])).toEqual({ items: [], total: 0, waiting: 0 });
  });
});

describe("the last days before an exam (Dec 2026)", () => {
  it("doesn't cut the course whose exam is close, and the other courses get what's left", () => {
    const decks = [deck("Atomes", "Chimie", "2026-12-24", 67, 33), deck("Kant", "Philo", null, 70, 5)];
    const plan = planToday(decks, 80, "2026-12-23");
    expect(plan.items.map((d) => [d.deckName, d.take])).toEqual([["Atomes", 100], ["Kant", 13]]);
    expect(plan.waiting).toBe(62);
  });

  it("the cap holds when the exam is more than a week away, or today", () => {
    const decks = [deck("Atomes", "Chimie", "2026-12-24", 60, 40)];
    expect(planToday(decks, 80, "2026-12-16").total).toBe(80); // 8 days
    expect(planToday(decks, 80, "2026-12-17").total).toBe(100); // 7 days
    expect(planToday(decks, 80, "2026-12-24").total).toBe(80); // exam day
  });

  // Plays every day until the exam, doing exactly what the home screen offers.
  it.each([[100, 3], [100, 1], [300, 10], [40, 30]])("%i new cards, exam in %i days: every card is seen before the exam", (count, days) => {
    const start = "2026-12-01";
    const exam = addDays(start, days);
    const ids = Array.from({ length: count }, (_, i) => `c${i}`);
    const reviews: Review[] = [];
    for (let day = start; day < exam; day = addDays(day, 1)) {
      const p = planDeck(ids, reviews, day, exam, newStartedToday(reviews, day));
      const { items } = planToday([deck("A", "Chimie", exam, p.dueIds.length, p.newIds.length)], DAILY_CAP, day);
      const queue = [...p.dueIds, ...p.newIds].slice(0, items[0]?.take ?? 0); // like ?max= in ReviewView
      for (const cardId of queue) {
        reviews.push({ id: `${day}-${cardId}`, cardId, grade: 3, reviewedAt: new Date(`${day}T12:00:00`).toISOString() });
      }
    }
    expect(new Set(reviews.map((r) => r.cardId)).size).toBe(count);
  });
});

describe("bug hunt (Dec 2026): today's plan edges", () => {
  it("nothing to do gives an empty plan, not an error", () => {
    expect(planToday([])).toEqual({ items: [], total: 0, waiting: 0 });
    expect(planToday([deck("Vide", "Chimie", null, 0, 0)])).toEqual({ items: [], total: 0, waiting: 0 });
  });

  it("the cap is spent on due cards everywhere before any new card", () => {
    const plan = planToday([deck("A", "Calcul", "2026-12-10", 0, 50), deck("B", "Chimie", "2026-12-20", 70, 0)], 80);
    expect(plan.items.map((d) => [d.deckName, d.take])).toEqual([
      ["A", 10],
      ["B", 70],
    ]);
    expect(plan.waiting).toBe(40);
  });

  it("a cap of exactly the number of cards takes them all, a negative cap takes none", () => {
    expect(planToday([deck("A", "Calcul", null, 3, 2)], 5).total).toBe(5);
    expect(planToday([deck("A", "Calcul", null, 3, 2)], -1).total).toBe(0);
  });

  it("same exam and same due count: the order is stable (course, then deck name)", () => {
    const plan = planToday([deck("B", "Chimie", null, 2, 0), deck("A", "Chimie", null, 2, 0), deck("Z", "Bio", null, 2, 0)]);
    expect(plan.items.map((d) => d.deckName)).toEqual(["Z", "A", "B"]);
  });
});
