"use client";
// Review mode: one card at a time. Space/Enter flips, 1-4 grades.
// The session logic is pure (lib/study/review.ts) and so is the schedule
// (lib/study/sm2.ts); this file only shows them.
// Stage 2: by default only the cards due today (+ up to 20 new ones);
// "all" reviews every card of the deck.

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Card, Deck, Grade, Review } from "@/lib/study";
import { answer, currentCard, GRADE_LABELS, isFinished, keyAction, sameAnswer, startSession, type Session } from "@/lib/study/review";
import { localDate, NEW_CARD, newStartedToday, nextExam, nextState, planDeck, stateFromReviews, type CardState } from "@/lib/study/sm2";
import { RichText } from "./RichText";
import { buttonPrimary, card, input, link } from "./ui";
import { useStudy } from "./useStudy";

const GRADES: Grade[] = [1, 2, 3, 4];

export function ReviewView({ deckId, all = false, max = null }: { deckId: string; all?: boolean; max?: number | null }) {
  const { ready, store } = useStudy();
  const [deck, setDeck] = useState<Deck | null | undefined>(undefined);
  const [cards, setCards] = useState<Map<string, Card>>(new Map());
  const [session, setSession] = useState<Session | null>(null);
  const [flipped, setFlipped] = useState(false);
  // 5.1: what you typed before flipping (optional), shown next to the answer.
  const [attempt, setAttempt] = useState("");
  const [error, setError] = useState<string | null>(null);
  // Each card's SM-2 state, updated as you answer (a card answered twice in
  // one session builds on its first answer).
  const [states, setStates] = useState<Map<string, CardState>>(new Map());

  useEffect(() => {
    if (!store) return;
    (async () => {
      const found = await store.getDeck(deckId);
      setDeck(found);
      if (!found) return;
      const [list, reviews, course] = await Promise.all([store.listCards(deckId), store.listReviews(deckId), store.getCourse(found.courseId)]);
      setCards(new Map(list.map((c) => [c.id, c])));
      setStates(statesFrom(list, reviews));
      const today = localDate(new Date().toISOString());
      const plan = planDeck(list.map((c) => c.id), reviews, today, nextExam(course?.examDates ?? [], today), newStartedToday(reviews, today));
      // Due cards first (most overdue first), then new ones; shuffled inside each group.
      const queue = all ? startSession(list.map((c) => c.id)).queue : [...startSession(plan.dueIds).queue, ...startSession(plan.newIds).queue];
      // ?max=N (from the home screen's plan): due cards come first, so cutting the end only leaves new cards for later.
      setSession({ ...startSession([]), queue: max ? queue.slice(0, max) : queue });
    })().catch((e: Error) => setError(e.message));
  }, [store, deckId, all, max]);

  function grade(g: Grade) {
    if (!session || !store) return;
    const id = currentCard(session);
    if (!id) return;
    const next = nextState(states.get(id) ?? NEW_CARD, g, localDate(new Date().toISOString()));
    setStates(new Map(states).set(id, next));
    // Saved in the background: the next card shows right away.
    store.recordReview(id, g, { intervalDays: next.intervalDays, ease: next.ease }).catch((e: Error) => setError(e.message));
    setSession(answer(session, g));
    setFlipped(false);
    setAttempt("");
  }

  // Keyboard shortcuts. The listener is re-attached when the state changes,
  // so it always sees the current card.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (!session || isFinished(session)) return;
      // Typing in the answer box: Space is a space, not "flip".
      if (event.target instanceof HTMLElement && event.target.closest("input, textarea")) return;
      const action = keyAction(event.key, flipped);
      if (!action) return;
      event.preventDefault(); // Space would otherwise scroll the page
      if (action.kind === "flip") setFlipped(true);
      else grade(action.grade);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!ready || deck === undefined || (deck && !session)) return <p className="text-muted">Chargement...</p>;
  if (deck === null || !session) return <p className={card}>Ce paquet n&apos;existe pas. <Link href="/" className={link}>Retour</Link></p>;

  const back = <Link href={`/paquet/${deck.id}`} className={`${link} text-sm`}>← {deck.name}</Link>;

  if (isFinished(session)) {
    const nothingToDo = session.seen === 0;
    return (
      <div className="space-y-4">
        {back}
        <div className={card}>
          {nothingToDo ? (
            <>
              <h1 className="text-xl font-semibold">Rien à réviser aujourd&apos;hui</h1>
              <p className="mt-2 text-muted">Tes cartes reviendront quand il sera temps de les revoir. C&apos;est ça, la répétition espacée.</p>
            </>
          ) : (
            <>
              <h1 className="text-xl font-semibold">Terminé !</h1>
              <p className="mt-2 text-muted">{session.seen} réponses.</p>
              <ul className="mt-3 space-y-1 text-sm">
                {GRADES.map((g) => <li key={g}>{GRADE_LABELS[g]} : {session.counts[g]}</li>)}
              </ul>
            </>
          )}
        </div>
        {all ? (
          <button type="button" className={buttonPrimary} onClick={() => setSession(startSession([...cards.keys()]))}>Recommencer</button>
        ) : (
          <Link href={`/paquet/${deck.id}/reviser?tout=1`} className={buttonPrimary}>Tout revoir quand même</Link>
        )}
      </div>
    );
  }

  const shown = cards.get(currentCard(session)!);
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        {back}
        <span className="text-sm text-muted">{session.queue.length} restante{session.queue.length === 1 ? "" : "s"}</span>
      </div>
      <div className={`${card} min-h-48 text-lg`} aria-live="polite">
        {shown && <RichText text={shown.front} />}
        {flipped && shown && (
          <div className="mt-4 space-y-3 border-t border-line pt-4">
            {attempt.trim() && (
              <p className="text-base">
                <span className="text-sm text-muted">Ta réponse : </span>
                {attempt}
                {sameAnswer(attempt, shown.back) && <span className="ml-2 text-sm font-semibold">· Même réponse que la carte</span>}
              </p>
            )}
            <RichText text={shown.back} />
          </div>
        )}
      </div>
      {!flipped ? (
        // 5.1: commit to an answer first (in your head, or typed), then flip.
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            setFlipped(true);
          }}
        >
          <label htmlFor="attempt" className="sr-only">Ta réponse (facultatif)</label>
          <input
            id="attempt"
            value={attempt}
            onChange={(e) => setAttempt(e.target.value)}
            autoComplete="off"
            placeholder="Ta réponse (facultatif)"
            className={`${input} mt-0`}
          />
          <button type="submit" className={buttonPrimary}>
            J&apos;ai ma réponse <span className="ml-2 text-xs opacity-70">(Entrée)</span>
          </button>
        </form>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {GRADES.map((g) => (
            <button key={g} type="button" onClick={() => grade(g)} className="min-h-12 rounded-xl border border-line px-3 font-medium hover:bg-accent-soft">
              {GRADE_LABELS[g]} <span className="text-xs text-muted">({g})</span>
            </button>
          ))}
        </div>
      )}
      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}

function statesFrom(cards: Card[], reviews: Review[]): Map<string, CardState> {
  const byCard = new Map<string, Review[]>();
  for (const r of reviews) byCard.set(r.cardId, [...(byCard.get(r.cardId) ?? []), r]);
  return new Map(cards.map((c) => [c.id, stateFromReviews(byCard.get(c.id) ?? [])]));
}
