import { describe, expect, it } from "vitest";
import { createMemoryStorage } from "../auth/mock";
import { cardMastery } from "./mastery";
import { createMockStudyStore } from "./mock";
import { loadOverview } from "./overview";
import { addProgress, describeProgress, deckProgress, learnedShare, NO_PROGRESS } from "./progress";
import type { Grade, Review } from "./types";

let n = 0;
const review = (cardId: string, grade: Grade, day: number): Review => ({
  id: `r${++n}`,
  cardId,
  grade,
  reviewedAt: new Date(Date.UTC(2026, 11, day, 15)).toISOString(),
});

describe("deckProgress", () => {
  it("counts a card as learned after two good answers in a row", () => {
    const reviews = [review("a", 3, 1), review("a", 4, 2), review("b", 3, 1)];
    expect(deckProgress(["a", "b", "c"], reviews)).toEqual({ learned: 1, seen: 2, total: 3 });
  });

  it("a forgotten card leaves the learned count, but stays seen", () => {
    const reviews = [review("a", 3, 1), review("a", 3, 2), review("a", 1, 8)];
    expect(deckProgress(["a"], reviews)).toEqual({ learned: 0, seen: 1, total: 1 });
  });

  it("a card whose last answer was Difficile isn't learned, same as on the mastery map", () => {
    const reviews = [review("a", 3, 1), review("a", 3, 2), review("a", 2, 8)];
    expect(deckProgress(["a"], reviews).learned).toBe(0);
    expect(cardMastery(reviews)).toBe("fragile");
  });

  it("ignores reviews of cards that are no longer in the deck", () => {
    expect(deckProgress(["a"], [review("gone", 4, 1), review("gone", 4, 2)])).toEqual({ learned: 0, seen: 0, total: 1 });
  });
});

describe("helpers", () => {
  it("adds two decks and never divides by zero", () => {
    const sum = addProgress({ learned: 1, seen: 2, total: 4 }, { learned: 3, seen: 3, total: 4 });
    expect(sum).toEqual({ learned: 4, seen: 5, total: 8 });
    expect(learnedShare(sum)).toBe(0.5);
    expect(learnedShare(NO_PROGRESS)).toBe(0);
  });

  it("describes progress in French, with the plural only when needed", () => {
    expect(describeProgress(NO_PROGRESS)).toBe("Aucune carte");
    expect(describeProgress({ learned: 1, seen: 1, total: 9 })).toBe("1 / 9 acquise");
    expect(describeProgress({ learned: 0, seen: 0, total: 9 })).toBe("0 / 9 acquise");
    expect(describeProgress({ learned: 5, seen: 6, total: 9 })).toBe("5 / 9 acquises");
  });
});

describe("loadOverview", () => {
  it("loads the plan and each course's progress in one pass", async () => {
    let id = 0;
    let t = 0;
    let day = 4;
    const store = createMockStudyStore(createMemoryStorage(), "u1", () => `id${++id}`, () => new Date(Date.UTC(2026, 11, day, 12, 0, t++)).toISOString());
    const chimie = await store.createCourse({ name: "Chimie", code: "" });
    const vide = await store.createCourse({ name: "Vide", code: "" });
    await store.setExamDates(chimie.id, ["2026-12-18"]);
    const deck = await store.createDeck(chimie.id, "Moles");
    const c1 = await store.createCard(deck.id, { front: "1", back: "1" });
    await store.createCard(deck.id, { front: "2", back: "2" });
    await store.createDeck(vide.id, "Rien"); // an empty deck is skipped
    await store.recordReview(c1.id, 3);
    day = 5; // the second good answer, a day later
    await store.recordReview(c1.id, 4);

    const o = await loadOverview(store, await store.listCourses(), "2026-12-04");
    expect(o.progress[chimie.id]).toEqual({ learned: 1, seen: 1, total: 2 });
    expect(o.progress[vide.id]).toEqual(NO_PROGRESS);
    expect(o.decks).toHaveLength(1);
    expect(o.decks[0]).toMatchObject({ deckName: "Moles", courseName: "Chimie", fresh: 1 });
  });
});
