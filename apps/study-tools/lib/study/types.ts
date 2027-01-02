// The shapes of study data, and the "contract" every store follows.
// Same idea as lib/auth: pages talk to `StudyStore`, and either the demo
// store (this browser) or the Supabase store answers.
//
// Nested data: a course holds decks, a deck holds cards, and each review
// remembers how a card went (sm2.ts uses those reviews for spaced repetition).

import type { Level } from "../practice/types";
import type { Backup } from "./backup";

export type Course = {
  id: string;
  name: string; // "Calcul intégral"
  code: string; // "201-NYB-05", can be ""
  examDates: string[]; // "2026-12-18" (used by the exam mode in sm2.ts)
  createdAt: string;
};

export type Deck = {
  id: string;
  courseId: string;
  name: string;
  createdAt: string;
};

export type DeckWithCount = Deck & { cardCount: number };

/**
 * A card's optional explanation, in up to three versions, from the
 * shortest to the most detailed. "" = not written. Same levels as the
 * exercise solutions (lib/practice/levels.ts).
 */
export type Explanations = Record<Level, string>;
export const NO_EXPLANATIONS: Explanations = { rapide: "", standard: "", detaille: "" };

export type Card = {
  id: string;
  deckId: string;
  front: string; // Markdown + LaTeX: "Dérivée de $\sin x$ ?"
  back: string;
  explain: Explanations;
  createdAt: string;
  updatedAt: string;
};

/** 1 = à revoir, 2 = difficile, 3 = bien, 4 = facile (mapped to SM-2 in sm2.ts). */
export type Grade = 1 | 2 | 3 | 4;

export type Review = {
  id: string;
  cardId: string;
  grade: Grade;
  reviewedAt: string;
  // What SM-2 decided after this answer. Kept for curiosity and
  // debugging; the schedule itself is always recomputed from the grades.
  intervalDays?: number | null;
  ease?: number | null;
};

export type { FocusSession, FocusSessionInput } from "./focus";
import type { FocusSession, FocusSessionInput } from "./focus";
export type { StudySlot, StudySlotInput } from "./slots";
import type { StudySlot, StudySlotInput } from "./slots";

export type CourseInput = { name: string; code: string };
export type CardInput = { front: string; back: string; explain?: Partial<Explanations> };

export interface StudyStore {
  listCourses(): Promise<Course[]>;
  getCourse(id: string): Promise<Course | null>;
  createCourse(input: CourseInput): Promise<Course>;
  updateCourse(id: string, input: CourseInput): Promise<Course>;
  /** Up to 20 exam dates, "YYYY-MM-DD". */
  setExamDates(id: string, dates: string[]): Promise<Course>;
  /** Also deletes its decks, cards and reviews. */
  deleteCourse(id: string): Promise<void>;

  listDecks(courseId: string): Promise<DeckWithCount[]>;
  getDeck(id: string): Promise<Deck | null>;
  createDeck(courseId: string, name: string): Promise<Deck>;
  renameDeck(id: string, name: string): Promise<Deck>;
  deleteDeck(id: string): Promise<void>;

  listCards(deckId: string): Promise<Card[]>;
  createCard(deckId: string, input: CardInput): Promise<Card>;
  /** CSV import: adds many cards at once, returns how many were added. */
  createCards(deckId: string, inputs: CardInput[]): Promise<number>;
  updateCard(id: string, input: CardInput): Promise<Card>;
  deleteCard(id: string): Promise<void>;

  /** Saves one answer and returns its id, so it can be taken back (deleteReview). */
  recordReview(cardId: string, grade: Grade, schedule?: { intervalDays: number; ease: number }): Promise<string>;
  /** "Annuler" in a review: forgets one answer. */
  deleteReview(id: string): Promise<void>;
  /** Every answer ever given to the cards of this deck (for scheduling). */
  listReviews(deckId: string): Promise<Review[]>;

  /** Weekly study slots, Monday first. At most 30. */
  listSlots(): Promise<StudySlot[]>;
  createSlot(input: StudySlotInput): Promise<StudySlot>;
  deleteSlot(id: string): Promise<void>;

  /** A finished focus session (the timer). */
  recordFocusSession(input: FocusSessionInput): Promise<void>;
  /** Sessions that started on or after `sinceIso`, newest first. */
  listFocusSessions(sinceIso: string): Promise<FocusSession[]>;

  /** Adds everything from a backup file, next to what you already have (see backup.ts). If it fails halfway, what was added is removed. */
  restoreBackup(backup: Backup): Promise<void>;
}
