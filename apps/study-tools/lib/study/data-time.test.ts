// Bug hunt 3 (Dec 2026): data and time.
// A year of use (thousands of cards and reviews), a full browser storage,
// the page left open across midnight, exams that pass, and odd CSV files.
// Each "bug" test failed before its fix.

import { describe, expect, it } from "vitest";
import { createMemoryStorage } from "../auth/mock";
import { msUntilTomorrow } from "./clock";
import { parseCardsCsv } from "./csv";
import { focusStreak, minutesThisWeek, type FocusSession } from "./focus";
import { createMockStudyStore, dataKey } from "./mock";
import { loadOverview } from "./overview";
import { examReadiness, reviewCalendar, reviewStreak } from "./readiness";
import { NEW_PER_DAY, dueDate, localDate, nextExam, planDeck, stateFromReviews } from "./sm2";
import { planToday } from "./today";
import type { Review } from "./types";

/** A storage that refuses to grow past `limit` characters, like a full browser. */
function smallStorage(limit: number) {
  const inner = createMemoryStorage();
  return {
    getItem: inner.getItem,
    removeItem: inner.removeItem,
    setItem(key: string, value: string) {
      // Chrome and Firefox throw a DOMException named "QuotaExceededError".
      if (value.length > limit) throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
      inner.setItem(key, value);
    },
  };
}

describe("bug hunt 3: a full browser storage (demo mode)", () => {
  it("bug: a full storage gives a clear French message, and nothing is half-saved", async () => {
    const storage = smallStorage(250);
    let n = 0;
    const store = createMockStudyStore(storage, "u", () => `id-${n++}`, () => "2026-12-19T12:00:00.000Z");
    const course = await store.createCourse({ name: "Chimie", code: "" });
    // Before the fix, this showed the browser's own English error
    // ("The quota has been exceeded."), which doesn't say what to do.
    await expect(store.createCourse({ name: "x".repeat(79), code: "" })).rejects.toThrow(/stockage.*plein/i);
    expect(await store.listCourses()).toEqual([course]); // the old data is still there
  });

  it("any other storage error is passed on unchanged", async () => {
    const storage = { getItem: () => null, setItem: () => { throw new Error("autre chose"); } };
    const store = createMockStudyStore(storage, "u");
    await expect(store.createCourse({ name: "A", code: "" })).rejects.toThrow("autre chose");
  });

  it("measured: a heavy year (5,000 cards, 30,000 reviews) is more than 5 MB of text", async () => {
    // Why the message above matters: about 170 characters per review.
    const storage = createMemoryStorage();
    const store = createMockStudyStore(storage, "u", undefined, () => "2026-01-01T12:00:00.000Z");
    const course = await store.createCourse({ name: "Calcul", code: "" });
    const deck = await store.createDeck(course.id, "Tout");
    await store.createCards(deck.id, Array.from({ length: 5000 }, (_, i) => ({ front: `Question ${i}`, back: `Réponse ${i}` })));
    const data = JSON.parse(storage.getItem(dataKey("u"))!);
    for (let i = 0; i < 30000; i++) {
      data.reviews.push({ id: crypto.randomUUID(), cardId: data.cards[i % 5000].id, grade: 3, reviewedAt: new Date(Date.UTC(2026, 0, 1) + i * 1_000_000).toISOString(), intervalDays: 6, ease: 2.5 });
    }
    expect(JSON.stringify(data).length).toBeGreaterThan(5_000_000);
  });
});

describe("bug hunt 3: a year of use", () => {
  const ids = Array.from({ length: 5000 }, (_, i) => `c${i}`);

  it("a 5,000-card deck never gives more than the daily new cards", () => {
    const plan = planDeck(ids, [], "2026-12-19", null);
    expect(plan.newIds).toHaveLength(NEW_PER_DAY);
    expect(plan.newLeft).toBe(5000 - NEW_PER_DAY);
  });

  it("a card answered every day for a year still has a sane schedule", () => {
    const reviews: Review[] = Array.from({ length: 365 }, (_, i) => ({
      id: `r${i}`,
      cardId: "c",
      grade: 4,
      reviewedAt: new Date(Date.UTC(2026, 0, 1, 15) + i * 86_400_000).toISOString(),
    }));
    const state = stateFromReviews(reviews);
    expect(state.intervalDays).toBeLessThanOrEqual(3650);
    expect(state.ease).toBeLessThanOrEqual(5);
    expect(dueDate(state, null)! > state.lastReviewed!).toBe(true);
  });

  it("the home plan stays capped with hundreds of due cards in many decks", () => {
    const decks = Array.from({ length: 30 }, (_, i) => ({ deckId: `d${i}`, deckName: `D${i}`, courseName: "C", exam: null, due: 200, fresh: 20 }));
    const plan = planToday(decks);
    expect(plan.total).toBe(80);
    expect(plan.waiting).toBe(30 * 220 - 80);
  });

  it("the review calendar counts a busy day of 300 answers at the darkest level", () => {
    const reviews: Review[] = Array.from({ length: 300 }, (_, i) => ({ id: `r${i}`, cardId: "c", grade: 3, reviewedAt: "2026-12-19T12:00:00Z" }));
    const today = reviewCalendar(reviews, "2026-12-19", 12, (iso) => iso.slice(0, 10)).flat().find((d) => d.date === "2026-12-19")!;
    expect(today).toMatchObject({ count: 300, level: 4 });
  });

  it("a streak can cover a whole year of daily reviews", () => {
    const reviews: Review[] = Array.from({ length: 365 }, (_, i) => ({ id: `r${i}`, cardId: "c", grade: 3, reviewedAt: new Date(Date.UTC(2025, 11, 20) + i * 86_400_000).toISOString() }));
    expect(reviewStreak(reviews, "2026-12-19", (iso) => iso.slice(0, 10)).days).toBe(365);
  });
});

describe("bug hunt 3: time passing", () => {
  it("msUntilTomorrow lands exactly on the next local midnight", () => {
    for (const iso of ["2026-12-19T23:59:59", "2026-12-31T00:00:00", "2026-03-07T12:00:00", "2026-11-01T01:30:00"]) {
      const now = new Date(iso).getTime(); // no "Z": this computer's own clock
      const next = new Date(now + msUntilTomorrow(now));
      expect([next.getHours(), next.getMinutes(), next.getSeconds()]).toEqual([0, 0, 0]);
      expect(localDate(next.toISOString()) > localDate(new Date(now).toISOString())).toBe(true);
    }
  });

  it("bug: the home page's exam line could say 'dans -1 jours' after midnight", () => {
    // The plan was loaded on Dec 18 (exam that day), the page re-drew on Dec 19.
    // Loaded with Dec 18, the deck still points at the Dec 18 exam...
    const yesterday = nextExam(["2026-12-18", "2027-05-10"], "2026-12-18");
    expect(yesterday).toBe("2026-12-18");
    // ...which is in the past on Dec 19. The fix reloads the plan with the new
    // day (useToday), so the exam becomes the next one:
    expect(nextExam(["2026-12-18", "2027-05-10"], "2026-12-19")).toBe("2027-05-10");
  });

  it("the overview is computed for the day it is given (so a new day gives a new plan)", async () => {
    let t = "2026-12-18T15:00:00.000Z";
    const store = createMockStudyStore(createMemoryStorage(), "u", undefined, () => t);
    const course = await store.createCourse({ name: "Calcul", code: "" });
    await store.setExamDates(course.id, ["2026-12-18"]);
    const deck = await store.createDeck(course.id, "D");
    const [card] = [await store.createCard(deck.id, { front: "a", back: "b" })];
    await store.recordReview(card.id, 3);
    const day1 = await loadOverview(store, [(await store.getCourse(course.id))!], "2026-12-18");
    t = "2026-12-19T15:00:00.000Z";
    const day2 = await loadOverview(store, [(await store.getCourse(course.id))!], "2026-12-19");
    expect(day1.decks[0]).toMatchObject({ exam: "2026-12-18", due: 0 });
    expect(day2.decks[0]).toMatchObject({ exam: null, due: 1 }); // the card is due the next day; the exam is over
  });

  it("once the exam has passed, readiness falls back to 'no exam' cleanly", () => {
    const counts = { nouvelle: 0, fragile: 1, "en-cours": 0, acquise: 1 };
    const r = examReadiness(counts, "2026-12-19", nextExam(["2026-12-18"], "2026-12-19"));
    expect(r).toMatchObject({ daysLeft: null, perDay: null, percent: 50 });
  });

  it("a week boundary: Sunday's session is last week on Monday", () => {
    const at = (y: number, m: number, d: number, h: number) => new Date(y, m - 1, d, h).toISOString();
    const sessions: FocusSession[] = [
      { id: "a", courseId: null, startedAt: at(2026, 12, 20, 23), minutes: 25, completed: true }, // Sunday 11 PM
      { id: "b", courseId: null, startedAt: at(2026, 12, 21, 8), minutes: 5, completed: true }, // Monday
    ];
    expect(minutesThisWeek(sessions, "2026-12-20")).toEqual([{ courseId: null, minutes: 25 }]);
    expect(minutesThisWeek(sessions, "2026-12-21")).toEqual([{ courseId: null, minutes: 5 }]);
    expect(focusStreak(sessions, "2026-12-21")).toEqual({ current: 2, best: 2, today: true });
  });

  it("first run: an empty account gives zeros, never NaN", async () => {
    const store = createMockStudyStore(createMemoryStorage(), "u");
    const overview = await loadOverview(store, [], "2026-12-19");
    expect(overview).toEqual({ decks: [], progress: {}, reviews: [] });
    expect(planToday([])).toEqual({ items: [], total: 0, waiting: 0 });
    expect(focusStreak([], "2026-12-19")).toEqual({ current: 0, best: 0, today: false });
    expect(examReadiness({ nouvelle: 0, fragile: 0, "en-cours": 0, acquise: 0 }, "2026-12-19", "2026-12-20").percent).toBe(0);
  });
});

describe("bug hunt 3: CSV files", () => {
  it("bug: a card on the very FIRST line that starts with # is kept", () => {
    // Before: every "#" line at the top was taken for an Anki setting, so this card vanished.
    const result = parseCardsCsv("# de protons du carbone ?;6\nH2O;eau");
    expect(result.cards).toEqual([
      { front: "# de protons du carbone ?", back: "6" },
      { front: "H2O", back: "eau" },
    ]);
    // Alone in the file, it also picks the right separator (";").
    expect(parseCardsCsv("# de protons ?;6").cards).toEqual([{ front: "# de protons ?", back: "6" }]);
  });

  it("Anki's real settings lines (#key:value) are still skipped", () => {
    const text = "#separator:tab\n#html:true\n#notetype column:1\n#tags column:4\nQ\tR\n";
    expect(parseCardsCsv(text).cards).toEqual([{ front: "Q", back: "R" }]);
  });

  it("2,000 cards import in one go; the 2,001st is reported, not silently lost", () => {
    const text = Array.from({ length: 2001 }, (_, i) => `q${i};r${i}`).join("\n");
    const result = parseCardsCsv(text);
    expect(result.cards).toHaveLength(2000);
    expect(result.error).toMatch(/2000/);
  });

  it("Windows line endings and a blank last line don't make empty cards", () => {
    const result = parseCardsCsv("a;b\r\nc;d\r\n\r\n");
    expect(result).toEqual({ cards: [{ front: "a", back: "b" }, { front: "c", back: "d" }], skipped: 0, error: null });
  });
});
