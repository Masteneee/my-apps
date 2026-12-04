// The shapes of study data, and the "contract" every store follows.
// Same idea as lib/auth: pages talk to `StudyStore`, and either the demo
// store (this browser) or the Supabase store answers.
//
// Nested data: a course holds decks, a deck holds cards, and each review
// remembers how a card went (Stage 2 uses those reviews for spaced repetition).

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

export type Card = {
  id: string;
  deckId: string;
  front: string; // Markdown + LaTeX: "Dérivée de $\sin x$ ?"
  back: string;
  createdAt: string;
  updatedAt: string;
};

/** 1 = à revoir, 2 = difficile, 3 = bien, 4 = facile (same scale Stage 2's SM-2 will use). */
export type Grade = 1 | 2 | 3 | 4;

export type Review = { id: string; cardId: string; grade: Grade; reviewedAt: string };

export type CourseInput = { name: string; code: string };
export type CardInput = { front: string; back: string };

export interface StudyStore {
  listCourses(): Promise<Course[]>;
  getCourse(id: string): Promise<Course | null>;
  createCourse(input: CourseInput): Promise<Course>;
  updateCourse(id: string, input: CourseInput): Promise<Course>;
  /** Also deletes its decks, cards and reviews. */
  deleteCourse(id: string): Promise<void>;

  listDecks(courseId: string): Promise<DeckWithCount[]>;
  getDeck(id: string): Promise<Deck | null>;
  createDeck(courseId: string, name: string): Promise<Deck>;
  renameDeck(id: string, name: string): Promise<Deck>;
  deleteDeck(id: string): Promise<void>;

  listCards(deckId: string): Promise<Card[]>;
  createCard(deckId: string, input: CardInput): Promise<Card>;
  updateCard(id: string, input: CardInput): Promise<Card>;
  deleteCard(id: string): Promise<void>;

  recordReview(cardId: string, grade: Grade): Promise<void>;
}
