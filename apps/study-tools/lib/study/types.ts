// The shapes of study data, and the "contract" every store follows.
// Same idea as lib/auth: pages talk to `StudyStore`, and either the demo
// store (this browser) or the Supabase store answers.
//
// Nested data: a course holds decks, a deck holds cards, and each review
// remembers how a card went (Stage 2 uses those reviews for spaced repetition).

import type { Level } from "../practice/types";

export type Course = {
  id: string;
  name: string; // "Calcul intégral"
  code: string; // "201-NYB-05", can be ""
  examDates: string[]; // "2026-12-18" (used by the exam mode in Stage 2)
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
 * PLAN 5.7: a card's optional explanation, in up to three versions, from the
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
  // What SM-2 decided after this answer (Stage 2). Kept for curiosity and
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
  /** Stage 2: up to 20 exam dates, "YYYY-MM-DD". */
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
  /** Stage 2 import: adds many cards at once, returns how many were added. */
  createCards(deckId: string, inputs: CardInput[]): Promise<number>;
  updateCard(id: string, input: CardInput): Promise<Card>;
  deleteCard(id: string): Promise<void>;

  recordReview(cardId: string, grade: Grade, schedule?: { intervalDays: number; ease: number }): Promise<void>;
  /** Every answer ever given to the cards of this deck (Stage 2 scheduling). */
  listReviews(deckId: string): Promise<Review[]>;

  /** Stage 3: a finished focus session (the timer). */
  /** PLAN 5.5: weekly study slots, Monday first. At most 30. */
  listSlots(): Promise<StudySlot[]>;
  createSlot(input: StudySlotInput): Promise<StudySlot>;
  deleteSlot(id: string): Promise<void>;

  recordFocusSession(input: FocusSessionInput): Promise<void>;
  /** Sessions that started on or after `sinceIso`, newest first. */
  listFocusSessions(sinceIso: string): Promise<FocusSession[]>;
}
