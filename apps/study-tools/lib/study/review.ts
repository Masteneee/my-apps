// A review session, as pure functions (tested in study.test.ts).
// Go through the queue once; a card marked "À revoir" (1) comes back at the
// end of the line, so you see it again before finishing. Which cards go in
// the queue (due today, or all of them) is decided by sm2.ts.

import type { Grade } from "./types";

export type Session = {
  queue: string[]; // card ids still to see, the first one is on screen
  seen: number; // answers given so far (a card seen twice counts twice)
  counts: Record<Grade, number>;
};

export const GRADE_LABELS: Record<Grade, string> = { 1: "À revoir", 2: "Difficile", 3: "Bien", 4: "Facile" };

/** Fisher-Yates shuffle. `random` is passed in so tests get the same order every time. */
export function shuffle<T>(items: T[], random: () => number = Math.random): T[] {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    // Pick a random spot from 0 to i (the part not shuffled yet) and swap it to i.
    // Going from the end down means every order is equally likely.
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function startSession(cardIds: string[], random?: () => number): Session {
  return { queue: shuffle(cardIds, random), seen: 0, counts: { 1: 0, 2: 0, 3: 0, 4: 0 } };
}

export function currentCard(session: Session): string | null {
  return session.queue[0] ?? null;
}

/** Answers the card on screen. Returns a NEW session (the old one is unchanged). */
export function answer(session: Session, grade: Grade): Session {
  const [card, ...rest] = session.queue;
  if (card === undefined) return session;
  return {
    queue: grade === 1 ? [...rest, card] : rest,
    seen: session.seen + 1,
    counts: { ...session.counts, [grade]: session.counts[grade] + 1 },
  };
}

export const isFinished = (session: Session) => session.queue.length === 0;

/**
 * Keyboard shortcuts: Space or Enter flips the card; 1 to 4 grade it (only
 * once flipped, so you can't grade without looking at the answer).
 */
export type KeyAction = { kind: "flip" } | { kind: "grade"; grade: Grade } | null;

/**
 * Where the key was pressed, as the page sees it.
 * - withModifier: Ctrl, Cmd (Meta) or Alt was held. Ctrl+1 / Cmd+1 / Alt+1
 *   switch browser tabs: they must never grade the card (and the page must
 *   not block them with preventDefault).
 * - onLinkOrButton: the keyboard focus is on a link or a button (e.g. Tab to
 *   "← Retour" then Enter). Enter and Space belong to THAT element then:
 *   they open the link or press the button, they don't flip the card.
 */
export type KeyContext = { withModifier?: boolean; onLinkOrButton?: boolean };

export function keyAction(key: string, flipped: boolean, context: KeyContext = {}): KeyAction {
  if (context.withModifier) return null;
  if (!flipped) return (key === " " || key === "Enter") && !context.onLinkOrButton ? { kind: "flip" } : null;
  if (key === "1" || key === "2" || key === "3" || key === "4") return { kind: "grade", grade: Number(key) as Grade };
  return null;
}

// ---------- Answer before you flip ----------
// Trying to remember BEFORE seeing the answer is what makes flashcards work
// (the "testing effect"). Typing is optional: "J'ai ma réponse" is enough.
// You still grade yourself; this only gives a friendly hint when what you
// typed is exactly the card's answer.

/** Text reduced to its letters and digits: no accents, case, Markdown or $ signs. */
export function normalizeAnswer(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // the accents, split off by NFD
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** True if the typed answer is the same as the back of the card (ignoring accents, case, punctuation). */
export function sameAnswer(typed: string, back: string): boolean {
  const a = normalizeAnswer(typed);
  return a !== "" && a === normalizeAnswer(back);
}

// ---------- Mixed review ----------

/**
 * Today's queue for one or several decks: every deck's due cards shuffled
 * TOGETHER, then every deck's new cards shuffled together. Mixing chapters
 * ("interleaving") makes you first recognise which kind of question it is,
 * which is exactly what an exam asks.
 */
export function mixedQueue(plans: { dueIds: string[]; newIds: string[] }[], random?: () => number): string[] {
  return [...shuffle(plans.flatMap((p) => p.dueIds), random), ...shuffle(plans.flatMap((p) => p.newIds), random)];
}
