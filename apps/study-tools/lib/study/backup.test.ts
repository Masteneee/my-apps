import { describe, expect, it } from "vitest";
import { createMemoryStorage } from "../auth/mock";
import { countBackup, makeBackup, NOT_A_BACKUP, parseBackup, type Backup } from "./backup";
import { cardMastery } from "./mastery";
import { createMockStudyStore } from "./mock";
import type { StudyStore } from "./types";

const NOW = Date.UTC(2027, 0, 11, 15);

function newStore(user = "u") {
  let id = 0;
  const clock = { now: NOW - 9 * 86_400_000 };
  const store = createMockStudyStore(createMemoryStorage(), user, () => `${user}${++id}`, () => new Date(clock.now++).toISOString());
  return { store, clock };
}

async function filled() {
  const { store, clock } = newStore("old");
  const course = await store.createCourse({ name: "Chimie", code: "202-NYB" });
  await store.setExamDates(course.id, ["2027-05-20"]);
  const deck = await store.createDeck(course.id, "Moles");
  const a = await store.createCard(deck.id, { front: "$x$ ; \"é\"\nligne 2", back: "1", explain: { rapide: "ma note" } });
  await store.createCard(deck.id, { front: "2e", back: "2" });
  await store.createSlot({ courseId: course.id, weekday: 2, start: "16:00", minutes: 60, place: "Bibliothèque" });
  await store.createSlot({ courseId: null, weekday: 3, start: "18:00", minutes: 30, place: "" });
  await store.recordFocusSession({ courseId: course.id, startedAt: new Date(clock.now).toISOString(), minutes: 25, completed: true });
  await store.recordFocusSession({ courseId: null, startedAt: new Date(clock.now + 1).toISOString(), minutes: 5, completed: false });
  await store.recordReview(a.id, 3, { intervalDays: 1, ease: 2.5 });
  clock.now += 86_400_000;
  await store.recordReview(a.id, 4, { intervalDays: 6, ease: 2.6 });
  return store;
}

const reread = (b: Backup) => {
  const result = parseBackup(JSON.stringify(b), NOW);
  if (!result.ok) throw new Error(result.error);
  return result;
};

describe("backup: there and back", () => {
  it("an empty account gets everything back, in the same order, with the progress", async () => {
    const saved = await makeBackup(await filled());
    const { value, skipped } = reread(saved);
    expect(skipped).toBe(0);
    expect(countBackup(value)).toEqual({ courses: 1, cards: 2 });

    const { store } = newStore("new");
    await store.restoreBackup(value);
    expect(await makeBackup(store)).toEqual(saved); // the best check: save again, get the same file

    const [course] = await store.listCourses();
    const [deck] = await store.listDecks(course.id);
    expect(cardMastery(await store.listReviews(deck.id))).toBe("acquise");
  });

  it("adds a copy next to what you have, and never counts your hours or slots twice", async () => {
    const store: StudyStore = await filled();
    const saved = await makeBackup(store);
    await store.restoreBackup(saved);
    await store.restoreBackup(saved);
    expect((await store.listCourses()).map((c) => c.name)).toEqual(["Chimie", "Chimie (copie 2)", "Chimie (copie)"]);
    expect(await store.listFocusSessions("1970-01-01T00:00:00.000Z")).toHaveLength(2);
    expect(await store.listSlots()).toHaveLength(2);
  });

  it("a copy's name stays under the limit", async () => {
    const { store } = newStore();
    await store.createCourse({ name: "x".repeat(80), code: "" });
    await store.restoreBackup(await makeBackup(store));
    expect((await store.listCourses()).every((c) => c.name.length <= 80)).toBe(true);
  });
});

describe("backup: files that aren't right", () => {
  it("refuses what isn't a backup", () => {
    for (const raw of ["", "null", "[]", "42", "{}", "recto;verso", '{"app":"revise"}', '{"app":"autre","courses":[]}']) {
      expect(parseBackup(raw, NOW), raw).toEqual({ ok: false, error: NOT_A_BACKUP });
    }
    expect(parseBackup('{"app":"revise","version":2,"courses":[]}', NOW).ok).toBe(false);
  });

  it("leaves out broken parts and counts them", () => {
    const file = {
      app: "revise", version: 1, slots: null, focus: [{ startedAt: "hier", minutes: 25 }],
      courses: [
        { name: "  ", decks: [] },
        {
          name: "Bon", code: 12, examDates: ["2027-02-31", "2027-05-20"],
          decks: [{ name: "D", cards: [
            { front: "q" },
            { front: "q", back: "r", explain: null, reviews: [
              { grade: 9, reviewedAt: "2027-01-02T12:00:00Z" },
              { grade: 3, reviewedAt: "2031-01-02T12:00:00Z" }, // the future
              { grade: 3, reviewedAt: "2027-01-02T12:00:00Z", ease: 99, intervalDays: "x" },
            ] },
          ] }],
        },
      ],
    };
    const result = parseBackup(JSON.stringify(file), NOW);
    if (!result.ok) throw new Error(result.error);
    expect(result.skipped).toBe(6);
    const [course] = result.value.courses;
    expect(course).toMatchObject({ name: "Bon", code: "", examDates: ["2027-05-20"] });
    expect(course.decks[0].cards).toHaveLength(1);
    expect(course.decks[0].cards[0].reviews).toEqual([{ grade: 3, reviewedAt: "2027-01-02T12:00:00.000Z", ease: null, intervalDays: null }]);
  });
});

describe("undo in a review", () => {
  it("deleteReview takes back one answer only", async () => {
    const { store } = newStore();
    const course = await store.createCourse({ name: "C", code: "" });
    const deck = await store.createDeck(course.id, "D");
    const card = await store.createCard(deck.id, { front: "q", back: "r" });
    await store.recordReview(card.id, 3);
    const wrongTap = await store.recordReview(card.id, 1);
    await store.deleteReview(wrongTap);
    expect((await store.listReviews(deck.id)).map((r) => r.grade)).toEqual([3]);
  });
});
