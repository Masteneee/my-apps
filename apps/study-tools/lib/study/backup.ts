// A copy of everything you put in Révise, as one file you keep: courses, decks,
// cards, answers, study slots and focus time. In demo mode your data lives
// only in this browser, so clearing the browser would erase it all.
//
// Three steps, each a plain function:
//   makeBackup(store)   reads the store    -> a Backup
//   parseBackup(text)   reads a file       -> a Backup, every value checked
//   planRestore(...)    turns a Backup into new rows, with NEW ids
//
// Bringing a file back only ever ADDS: nothing you have now is changed or
// erased. A course whose name is already taken comes back as "Chimie (copie)".

import type { FocusSession } from "./focus";
import { MAX_SLOTS, type StudySlot } from "./slots";
import { MAX_EASE, MIN_EASE } from "./sm2";
import type { Card, CardInput, Course, Deck, Grade, Review, StudyStore } from "./types";
import { checkCard, checkCourse, checkDeckName, checkExamDates, checkFocusSession, checkSlot, LIMITS, MAX_EXAM_DATES } from "./validation";

export const MAX_BACKUP_BYTES = 20_000_000;

type SavedReview = Pick<Review, "grade" | "reviewedAt" | "intervalDays" | "ease">;
type SavedCard = Required<CardInput> & { reviews: SavedReview[] };
type SavedSlot = Omit<StudySlot, "id" | "courseId">;
type SavedFocus = Omit<FocusSession, "id" | "courseId">;
type SavedCourse = {
  name: string;
  code: string;
  examDates: string[];
  decks: { name: string; cards: SavedCard[] }[];
  slots: SavedSlot[];
  focus: SavedFocus[];
};
export type Backup = {
  app: "revise";
  version: 1;
  courses: SavedCourse[];
  // Slots and focus time with no course.
  slots: SavedSlot[];
  focus: SavedFocus[];
};

// ---------- Saving ----------

export async function makeBackup(store: StudyStore): Promise<Backup> {
  const [courses, allSlots, allFocus] = await Promise.all([
    store.listCourses(),
    store.listSlots(),
    store.listFocusSessions("1970-01-01T00:00:00.000Z"),
  ]);
  const slotsOf = (id: string | null) => allSlots.filter((s) => s.courseId === id).map(({ weekday, start, minutes, place }) => ({ weekday, start, minutes, place }));
  const focusOf = (id: string | null) => allFocus.filter((f) => f.courseId === id).map(({ startedAt, minutes, completed }) => ({ startedAt, minutes, completed }));

  const saved: SavedCourse[] = [];
  for (const course of courses) {
    const decks: SavedCourse["decks"] = [];
    for (const deck of await store.listDecks(course.id)) {
      const [cards, reviews] = await Promise.all([store.listCards(deck.id), store.listReviews(deck.id)]);
      const byCard = new Map<string, SavedReview[]>(cards.map((c) => [c.id, []]));
      for (const { cardId, grade, reviewedAt, intervalDays, ease } of reviews) byCard.get(cardId)?.push({ grade, reviewedAt, intervalDays, ease });
      decks.push({ name: deck.name, cards: cards.map((c) => ({ front: c.front, back: c.back, explain: c.explain, reviews: byCard.get(c.id)! })) });
    }
    saved.push({ name: course.name, code: course.code, examDates: course.examDates, decks, slots: slotsOf(course.id), focus: focusOf(course.id) });
  }
  return { app: "revise", version: 1, courses: saved, slots: slotsOf(null), focus: focusOf(null) };
}

// ---------- Reading a file ----------

export const NOT_A_BACKUP = "Ce fichier n'est pas une sauvegarde de Révise.";

// A file can contain anything (edited by hand, cut in half...), so nothing in
// it is trusted: these two give a safe value whatever they receive.
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
// (\u0000 is an invisible character that the real database refuses.)
const text = (value: unknown): string => (typeof value === "string" ? value.replaceAll("\u0000", "") : "");

/**
 * Checks every value with the same rules as the forms. A bad card or answer
 * is left out and counted; a file that isn't a backup at all gives an error.
 */
export function parseBackup(raw: string, nowMs: number = Date.now()): { ok: true; value: Backup; skipped: number } | { ok: false; error: string } {
  let file: Record<string, unknown>;
  try {
    file = JSON.parse(raw);
  } catch {
    return { ok: false, error: NOT_A_BACKUP };
  }
  if (!file || file.app !== "revise" || !Array.isArray(file.courses)) return { ok: false, error: NOT_A_BACKUP };
  if (file.version !== 1) return { ok: false, error: "Cette sauvegarde vient d'une version plus récente de Révise." };

  let skipped = 0;
  // Keeps the good items of a list, counts the others. `check` gives null for a bad one.
  const keep = <T>(value: unknown, check: (x: Record<string, unknown>) => T | null): T[] =>
    list(value).flatMap((x) => {
      const good = x && typeof x === "object" ? check(x as Record<string, unknown>) : null;
      if (good === null) skipped += 1;
      return good === null ? [] : [good];
    });

  const review = (r: Record<string, unknown>): SavedReview | null => {
    const at = Date.parse(text(r.reviewedAt));
    if (![1, 2, 3, 4].includes(r.grade as number) || Number.isNaN(at) || at > nowMs + 5 * 60_000) return null;
    const between = (x: unknown, min: number, max: number) => (typeof x === "number" && x >= min && x <= max ? x : null);
    return { grade: r.grade as Grade, reviewedAt: new Date(at).toISOString(), intervalDays: between(r.intervalDays, 0, 3650), ease: between(r.ease, MIN_EASE, MAX_EASE) };
  };
  const card = (c: Record<string, unknown>): SavedCard | null => {
    const e = (c.explain ?? {}) as Record<string, unknown>;
    const checked = checkCard({ front: text(c.front), back: text(c.back), explain: { rapide: text(e.rapide), standard: text(e.standard), detaille: text(e.detaille) } });
    return checked.ok ? { ...checked.value, reviews: keep(c.reviews, review) } : null;
  };
  const slot = (s: Record<string, unknown>): SavedSlot | null => {
    const checked = checkSlot({ courseId: null, weekday: s.weekday as number, start: text(s.start), minutes: s.minutes as number, place: text(s.place) });
    if (!checked.ok) return null;
    const { weekday, start, minutes, place } = checked.value;
    return { weekday, start, minutes, place };
  };
  const focus = (f: Record<string, unknown>): SavedFocus | null => {
    const checked = checkFocusSession({ courseId: null, startedAt: text(f.startedAt), minutes: f.minutes as number, completed: f.completed === true }, nowMs);
    if (!checked.ok) return null;
    const { startedAt, minutes, completed } = checked.value;
    return { startedAt, minutes, completed };
  };
  const deck = (d: Record<string, unknown>) => {
    const name = checkDeckName(text(d.name));
    return name.ok ? { name: name.value, cards: keep(d.cards, card) } : null;
  };
  const course = (c: Record<string, unknown>): SavedCourse | null => {
    const checked = checkCourse({ name: text(c.name), code: text(c.code) });
    if (!checked.ok) return null;
    // One by one, so a bad date doesn't take the good ones with it.
    const dates = [...new Set(list(c.examDates).map(text).filter((d) => checkExamDates([d]).ok))].sort().slice(0, MAX_EXAM_DATES);
    skipped += list(c.examDates).length - dates.length;
    return { ...checked.value, examDates: dates, decks: keep(c.decks, deck), slots: keep(c.slots, slot), focus: keep(c.focus, focus) };
  };

  const value: Backup = { app: "revise", version: 1, courses: keep(file.courses, course), slots: keep(file.slots, slot), focus: keep(file.focus, focus) };
  return { ok: true, value, skipped };
}

/** What's inside, to show before adding it. */
export function countBackup(backup: Backup): { courses: number; cards: number } {
  return { courses: backup.courses.length, cards: backup.courses.reduce((sum, c) => sum + c.decks.reduce((n, d) => n + d.cards.length, 0), 0) };
}

// ---------- Bringing it back ----------

/** New rows to add. Both stores use this; each then saves them its own way. */
export type RestoreRows = { courses: Course[]; decks: Deck[]; cards: Card[]; reviews: Review[]; focus: FocusSession[]; slots: StudySlot[] };

/** "Chimie" -> "Chimie (copie)" if it's taken, then "Chimie (copie 2)"... */
function freeName(name: string, taken: Set<string>): string {
  let result = name;
  for (let i = 1; taken.has(result); i++) {
    const end = i === 1 ? " (copie)" : ` (copie ${i})`;
    result = name.slice(0, LIMITS.courseName - end.length).trimEnd() + end;
  }
  taken.add(result);
  return result;
}

export function planRestore(
  backup: Backup,
  existing: { courses: Course[]; focus: FocusSession[]; slots: StudySlot[] },
  makeId: () => string,
  nowMs: number,
): RestoreRows {
  const rows: RestoreRows = { courses: [], decks: [], cards: [], reviews: [], focus: [], slots: [] };
  const taken = new Set(existing.courses.map((c) => c.name));
  // Time studied is counted once: bringing a file back twice must not double your hours.
  const knownFocus = new Set(existing.focus.map((f) => Date.parse(f.startedAt)));
  const slotKey = (s: SavedSlot) => `${s.weekday} ${s.start}`;
  const knownSlots = new Set(existing.slots.map(slotKey));
  // One millisecond apart, so the cards keep their order (lists are sorted by createdAt).
  let time = nowMs;
  const next = () => new Date(time++).toISOString();

  const addTimes = (courseId: string | null, focus: SavedFocus[], slots: SavedSlot[]) => {
    for (const f of focus) {
      if (knownFocus.has(Date.parse(f.startedAt))) continue;
      knownFocus.add(Date.parse(f.startedAt));
      rows.focus.push({ id: makeId(), courseId, ...f });
    }
    for (const s of slots) {
      if (knownSlots.has(slotKey(s)) || existing.slots.length + rows.slots.length >= MAX_SLOTS) continue;
      knownSlots.add(slotKey(s));
      rows.slots.push({ id: makeId(), courseId, ...s });
    }
  };

  for (const c of backup.courses) {
    const courseId = makeId();
    rows.courses.push({ id: courseId, name: freeName(c.name, taken), code: c.code, examDates: c.examDates, createdAt: next() });
    for (const d of c.decks) {
      const deckId = makeId();
      rows.decks.push({ id: deckId, courseId, name: d.name, createdAt: next() });
      for (const { reviews, ...sides } of d.cards) {
        const cardId = makeId();
        const at = next();
        rows.cards.push({ id: cardId, deckId, ...sides, explain: { rapide: "", standard: "", detaille: "", ...sides.explain }, createdAt: at, updatedAt: at });
        for (const r of reviews) rows.reviews.push({ id: makeId(), cardId, ...r });
      }
    }
    addTimes(courseId, c.focus, c.slots);
  }
  addTimes(null, backup.focus, backup.slots);
  return rows;
}
