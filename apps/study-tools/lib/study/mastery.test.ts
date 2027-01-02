import { describe, expect, it } from "vitest";
import { cardMastery, deckMastery, describeMastery, mistakeNotebook } from "./mastery";
import type { Card, Grade, Review } from "./types";

const card = (id: string): Card => ({
  id,
  deckId: "d1",
  front: `Question ${id}`,
  back: "Réponse",
  explain: { rapide: "", standard: "", detaille: "" },
  createdAt: "2026-11-01T12:00:00.000Z",
  updatedAt: "2026-11-01T12:00:00.000Z",
});

let n = 0;
/** A review of `cardId` on day `day` of November (noon, so the local day is the same everywhere nearby). */
const review = (cardId: string, grade: Grade, day: number): Review => ({
  id: `r${++n}`,
  cardId,
  grade,
  reviewedAt: `2026-11-${String(day).padStart(2, "0")}T12:00:00.000Z`,
});

describe("cardMastery", () => {
  it("is 'nouvelle' with no answers", () => {
    expect(cardMastery([])).toBe("nouvelle");
  });
  it("is 'fragile' when the last answer was À revoir or Difficile, whatever came before", () => {
    expect(cardMastery([review("a", 3, 1), review("a", 4, 2), review("a", 1, 9)])).toBe("fragile");
    expect(cardMastery([review("a", 2, 1)])).toBe("fragile");
  });
  it("two good answers the same evening aren't enough: it takes a later day", () => {
    const evening = (id: string, grade: Grade, hour: number): Review => ({ id, cardId: "a", grade, reviewedAt: new Date(2026, 10, 1, hour).toISOString() });
    const tonight = [evening("1", 3, 19), evening("2", 4, 21)];
    expect(cardMastery(tonight)).toBe("en-cours");
    expect(cardMastery([...tonight, review("a", 3, 3)])).toBe("acquise");
    // A miss in between starts the count over.
    expect(cardMastery([review("a", 3, 1), review("a", 1, 2), review("a", 3, 3)])).toBe("en-cours");
  });

  it("is 'en-cours' after one good answer, 'acquise' after two in a row", () => {
    expect(cardMastery([review("a", 3, 1)])).toBe("en-cours");
    expect(cardMastery([review("a", 3, 1), review("a", 4, 2)])).toBe("acquise");
  });
  it("doesn't care about the order the reviews arrive in", () => {
    expect(cardMastery([review("a", 1, 9), review("a", 3, 1)])).toBe("fragile");
  });
});

describe("deckMastery and describeMastery", () => {
  it("gives one square per card, in the deck's order, and counts them", () => {
    const cards = [card("a"), card("b"), card("c"), card("d")];
    const reviews = [review("a", 1, 1), review("b", 3, 1), review("c", 3, 1), review("c", 3, 2)];
    const result = deckMastery(cards, reviews);
    expect(result.cards.map((c) => c.state)).toEqual(["fragile", "en-cours", "acquise", "nouvelle"]);
    expect(describeMastery(result.counts)).toBe("1 fragile, 1 en cours, 1 acquise, 1 jamais vue");
  });
  it("uses plurals in the words", () => {
    expect(describeMastery({ fragile: 2, "en-cours": 3, acquise: 0, nouvelle: 4 })).toBe("2 fragiles, 3 en cours, 4 jamais vues");
    expect(describeMastery({ fragile: 0, "en-cours": 0, acquise: 0, nouvelle: 0 })).toBe("Aucune carte");
  });
});

describe("mistakeNotebook", () => {
  const cards = [card("ok"), card("fixed"), card("shaky"), card("often"), card("recovering")];
  const reviews = [
    review("ok", 3, 1), // never wrong: not in the notebook
    review("fixed", 1, 1), review("fixed", 3, 2), review("fixed", 4, 3), // wrong once, then learned: left the notebook
    review("shaky", 1, 5), // wrong once, still shaky
    review("often", 1, 1), review("often", 1, 2), review("often", 2, 3), // wrong 3 times, still shaky
    review("recovering", 1, 1), review("recovering", 3, 6), // wrong, then one good answer
  ];
  const list = mistakeNotebook([{ deckId: "d1", cards, reviews }]);

  it("keeps only cards you got wrong and haven't learned since", () => {
    expect(list.map((m) => m.card.id).sort()).toEqual(["often", "recovering", "shaky"]);
  });
  it("puts the shaky ones first, the most missed first among them", () => {
    expect(list.map((m) => m.card.id)).toEqual(["often", "shaky", "recovering"]);
  });
  it("counts misses and hard answers and remembers the last one", () => {
    const often = list[0];
    expect(often).toMatchObject({ misses: 2, hard: 1, state: "fragile", deckId: "d1" });
    expect(often.lastMiss).toBe("2026-11-03T12:00:00.000Z");
  });
});
