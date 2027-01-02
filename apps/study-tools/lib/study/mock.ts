// The demo store: everything for one account lives in this browser's
// localStorage, under a key with that account's id. Mirrors the database
// rules: you only ever see your own data, and deleting a course deletes
// what's inside it.

import type { KeyValueStorage } from "../auth/mock";
import { planRestore } from "./backup";
import { NO_EXPLANATIONS } from "./types";
import type { Card, Course, Deck, Review, StudyStore } from "./types";
import type { FocusSession } from "./focus";
import { MAX_SLOTS, sortSlots, type StudySlot } from "./slots";
import { checkCard, checkCourse, checkDeckName, checkExamDates, checkFocusSession, checkSlot } from "./validation";

type Data = { courses: Course[]; decks: Deck[]; cards: Card[]; reviews: Review[]; focus: FocusSession[]; slots: StudySlot[] };
const empty = (): Data => ({ courses: [], decks: [], cards: [], reviews: [], focus: [], slots: [] });

export const dataKey = (userId: string) => `study-tools:data:${userId}`;

export const STORAGE_FULL =
  "Le stockage de ce navigateur est plein (mode démo, environ 5 Mo). Rien n'a été enregistré. Supprime un vieux paquet, ou passe à un compte Supabase pour tout garder.";

/** True for the "storage is full" error. Its name differs between browsers (old Firefox: NS_ERROR_DOM_QUOTA_REACHED). */
export function isQuotaError(e: unknown): boolean {
  return e instanceof Error && (e.name === "QuotaExceededError" || e.name === "NS_ERROR_DOM_QUOTA_REACHED");
}

export function createMockStudyStore(
  storage: KeyValueStorage,
  userId: string,
  makeId: () => string = () => crypto.randomUUID(),
  now: () => string = () => new Date().toISOString(),
): StudyStore {
  function load(): Data {
    try {
      const data = JSON.parse(storage.getItem(dataKey(userId)) ?? "null");
      if (data && Array.isArray(data.courses)) {
        // Bug hunt 4: keep only the lists that really are lists. Before, a list
        // set to null (data edited by hand) crashed every page with
        // "Cannot read properties of null". A missing or broken list starts empty.
        const clean = empty();
        for (const key of Object.keys(clean) as (keyof Data)[]) if (Array.isArray(data[key])) clean[key] = data[key];
        return clean;
      }
    } catch {
      // broken JSON: start empty instead of crashing
    }
    return empty();
  }
  function save(data: Data) {
    try {
      storage.setItem(dataKey(userId), JSON.stringify(data));
    } catch (e) {
      // The browser keeps about 5 MB per site. A year of reviews in demo mode
      // can reach it, and the browser's own error ("The quota has been
      // exceeded.") is in English and doesn't say what to do. setItem saves
      // all or nothing, so the old data is still there.
      if (isQuotaError(e)) throw new Error(STORAGE_FULL);
      throw e;
    }
  }

  function mustFind<T extends { id: string }>(list: T[], id: string, what: string): T {
    const item = list.find((x) => x.id === id);
    if (!item) throw new Error(`${what} introuvable.`);
    return item;
  }

  return {
    async listCourses() {
      return load().courses.slice().sort((a, b) => a.name.localeCompare(b.name, "fr"));
    },
    async getCourse(id) {
      return load().courses.find((c) => c.id === id) ?? null;
    },
    async createCourse(input) {
      const checked = checkCourse(input);
      if (!checked.ok) throw new Error(checked.error);
      const data = load();
      const course: Course = { id: makeId(), ...checked.value, examDates: [], createdAt: now() };
      data.courses.push(course);
      save(data);
      return course;
    },
    async updateCourse(id, input) {
      const checked = checkCourse(input);
      if (!checked.ok) throw new Error(checked.error);
      const data = load();
      const course = mustFind(data.courses, id, "Cours");
      Object.assign(course, checked.value);
      save(data);
      return course;
    },
    async setExamDates(id, dates) {
      const checked = checkExamDates(dates);
      if (!checked.ok) throw new Error(checked.error);
      const data = load();
      const course = mustFind(data.courses, id, "Cours");
      course.examDates = checked.value;
      save(data);
      return course;
    },
    async deleteCourse(id) {
      const data = load();
      const deckIds = new Set(data.decks.filter((d) => d.courseId === id).map((d) => d.id));
      const cardIds = new Set(data.cards.filter((c) => deckIds.has(c.deckId)).map((c) => c.id));
      save({
        courses: data.courses.filter((c) => c.id !== id),
        decks: data.decks.filter((d) => !deckIds.has(d.id)),
        cards: data.cards.filter((c) => !cardIds.has(c.id)),
        reviews: data.reviews.filter((r) => !cardIds.has(r.cardId)),
        focus: data.focus.filter((f) => f.courseId !== id), // like "on delete cascade"
        slots: data.slots.filter((x) => x.courseId !== id),
      });
    },

    async listDecks(courseId) {
      const data = load();
      return data.decks
        .filter((d) => d.courseId === courseId)
        .sort((a, b) => a.name.localeCompare(b.name, "fr"))
        .map((d) => ({ ...d, cardCount: data.cards.filter((c) => c.deckId === d.id).length }));
    },
    async getDeck(id) {
      return load().decks.find((d) => d.id === id) ?? null;
    },
    async createDeck(courseId, rawName) {
      const name = checkDeckName(rawName);
      if (!name.ok) throw new Error(name.error);
      const data = load();
      mustFind(data.courses, courseId, "Cours"); // like the database: only in YOUR course
      const deck: Deck = { id: makeId(), courseId, name: name.value, createdAt: now() };
      data.decks.push(deck);
      save(data);
      return deck;
    },
    async renameDeck(id, rawName) {
      const name = checkDeckName(rawName);
      if (!name.ok) throw new Error(name.error);
      const data = load();
      const deck = mustFind(data.decks, id, "Paquet");
      deck.name = name.value;
      save(data);
      return deck;
    },
    async deleteDeck(id) {
      const data = load();
      const cardIds = new Set(data.cards.filter((c) => c.deckId === id).map((c) => c.id));
      save({
        ...data,
        decks: data.decks.filter((d) => d.id !== id),
        cards: data.cards.filter((c) => !cardIds.has(c.id)),
        reviews: data.reviews.filter((r) => !cardIds.has(r.cardId)),
      });
    },

    async listCards(deckId) {
      return load()
        .cards.filter((c) => c.deckId === deckId)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        // Cards saved before explanations existed don't have them yet.
        .map((c) => ({ ...c, explain: { ...NO_EXPLANATIONS, ...c.explain } }));
    },
    async createCard(deckId, input) {
      const checked = checkCard(input);
      if (!checked.ok) throw new Error(checked.error);
      const data = load();
      mustFind(data.decks, deckId, "Paquet");
      const time = now();
      const card: Card = { id: makeId(), deckId, ...checked.value, createdAt: time, updatedAt: time };
      data.cards.push(card);
      save(data);
      return card;
    },
    async createCards(deckId, inputs) {
      const data = load();
      mustFind(data.decks, deckId, "Paquet");
      const time = now();
      let added = 0;
      for (const input of inputs) {
        const checked = checkCard(input);
        if (!checked.ok) continue;
        data.cards.push({ id: makeId(), deckId, ...checked.value, createdAt: time, updatedAt: time });
        added += 1;
      }
      save(data);
      return added;
    },
    async updateCard(id, input) {
      const checked = checkCard(input);
      if (!checked.ok) throw new Error(checked.error);
      const data = load();
      const card = mustFind(data.cards, id, "Carte");
      Object.assign(card, checked.value, { updatedAt: now() });
      save(data);
      return card;
    },
    async deleteCard(id) {
      const data = load();
      save({ ...data, cards: data.cards.filter((c) => c.id !== id), reviews: data.reviews.filter((r) => r.cardId !== id) });
    },

    async recordReview(cardId, grade, schedule) {
      const data = load();
      mustFind(data.cards, cardId, "Carte");
      const id = makeId();
      data.reviews.push({ id, cardId, grade, reviewedAt: now(), intervalDays: schedule?.intervalDays ?? null, ease: schedule?.ease ?? null });
      save(data);
      return id;
    },
    async deleteReview(id) {
      const data = load();
      save({ ...data, reviews: data.reviews.filter((r) => r.id !== id) });
    },
    async listReviews(deckId) {
      const data = load();
      const cardIds = new Set(data.cards.filter((c) => c.deckId === deckId).map((c) => c.id));
      return data.reviews.filter((r) => cardIds.has(r.cardId));
    },

    async listSlots() {
      return sortSlots(load().slots);
    },
    async createSlot(input) {
      const checked = checkSlot(input);
      if (!checked.ok) throw new Error(checked.error);
      const data = load();
      if (checked.value.courseId !== null) mustFind(data.courses, checked.value.courseId, "Cours");
      if (data.slots.length >= MAX_SLOTS) throw new Error(`Au plus ${MAX_SLOTS} plages d'étude.`);
      const slot = { id: makeId(), ...checked.value };
      data.slots.push(slot);
      save(data);
      return slot;
    },
    async deleteSlot(id) {
      const data = load();
      data.slots = data.slots.filter((x) => x.id !== id);
      save(data);
    },

    async recordFocusSession(input) {
      const checked = checkFocusSession(input, Date.parse(now()));
      if (!checked.ok) throw new Error(checked.error);
      const data = load();
      if (checked.value.courseId !== null) mustFind(data.courses, checked.value.courseId, "Cours");
      data.focus.push({ id: makeId(), ...checked.value });
      save(data);
    },
    async listFocusSessions(sinceIso) {
      return load()
        .focus.filter((f) => f.startedAt >= sinceIso)
        .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    },

    async restoreBackup(backup) {
      const data = load();
      const rows = planRestore(backup, data, makeId, Date.parse(now()));
      for (const key of Object.keys(rows) as (keyof Data)[]) (data[key] as unknown[]) = [...data[key], ...rows[key]];
      save(data); // one write: if the storage is full, nothing was added
    },
  };
}
