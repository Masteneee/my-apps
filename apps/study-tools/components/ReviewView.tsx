"use client";
// Review mode: one card at a time. Space/Enter flips, 1-4 grades.
// The session logic is pure (lib/study/review.ts); this file only shows it.

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Card, Deck, Grade } from "@/lib/study";
import { answer, currentCard, GRADE_LABELS, isFinished, keyAction, startSession, type Session } from "@/lib/study/review";
import { RichText } from "./RichText";
import { buttonPrimary, card, link } from "./ui";
import { useStudy } from "./useStudy";

const GRADES: Grade[] = [1, 2, 3, 4];

export function ReviewView({ deckId }: { deckId: string }) {
  const { ready, store } = useStudy();
  const [deck, setDeck] = useState<Deck | null | undefined>(undefined);
  const [cards, setCards] = useState<Map<string, Card>>(new Map());
  const [session, setSession] = useState<Session | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!store) return;
    (async () => {
      const found = await store.getDeck(deckId);
      setDeck(found);
      if (!found) return;
      const list = await store.listCards(deckId);
      setCards(new Map(list.map((c) => [c.id, c])));
      setSession(startSession(list.map((c) => c.id)));
    })().catch((e: Error) => setError(e.message));
  }, [store, deckId]);

  function grade(g: Grade) {
    if (!session || !store) return;
    const id = currentCard(session);
    if (!id) return;
    // Saved in the background: the next card shows right away.
    store.recordReview(id, g).catch((e: Error) => setError(e.message));
    setSession(answer(session, g));
    setFlipped(false);
  }

  // Keyboard shortcuts. The listener is re-attached when the state changes,
  // so it always sees the current card.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (!session || isFinished(session)) return;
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
    return (
      <div className="space-y-4">
        {back}
        <div className={card}>
          <h1 className="text-xl font-semibold">Terminé !</h1>
          <p className="mt-2 text-muted">{session.seen} réponses.</p>
          <ul className="mt-3 space-y-1 text-sm">
            {GRADES.map((g) => <li key={g}>{GRADE_LABELS[g]} : {session.counts[g]}</li>)}
          </ul>
        </div>
        <button type="button" className={buttonPrimary} onClick={() => setSession(startSession([...cards.keys()]))}>Recommencer</button>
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
          <div className="mt-4 border-t border-line pt-4">
            <RichText text={shown.back} />
          </div>
        )}
      </div>
      {!flipped ? (
        <button type="button" className={buttonPrimary} onClick={() => setFlipped(true)}>
          Voir la réponse <span className="ml-2 text-xs opacity-70">(Espace)</span>
        </button>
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
