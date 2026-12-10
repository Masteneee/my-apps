import { describe, expect, it } from "vitest";
import { planToday, type DeckToday } from "./today";

const deck = (deckName: string, courseName: string, exam: string | null, due: number, fresh: number): DeckToday => ({
  deckId: deckName,
  deckName,
  courseName,
  exam,
  due,
  fresh,
});

describe("today's plan across courses (5.3)", () => {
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
