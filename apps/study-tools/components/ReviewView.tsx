"use client";
// Review mode: one card at a time. Space/Enter flips, 1-4 grades.
// The session logic is pure (lib/study/review.ts) and so is the schedule
// (lib/study/sm2.ts); this file only shows them.
// By default only the cards due today (+ up to 20 new ones);
// "all" reviews every card of the deck.
// A "mixed" review takes several decks of one course and shuffles
// their cards together (interleaving), instead of one deck at a time.

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Card, Grade, Review, StudyStore } from "@/lib/study";
import { answer, currentCard, GRADE_LABELS, isFinished, keyAction, mixedQueue, sameAnswer, startSession, type Session } from "@/lib/study/review";
import { localDate, NEW_CARD, newStartedToday, nextExam, nextState, planDeck, stateFromReviews, type CardState } from "@/lib/study/sm2";
import { availableLevels } from "@/lib/practice/levels";
import { CardExplanation } from "./CardExplanation";
import { CardNote } from "./CardNote";
import { RichText } from "./RichText";
import { buttonPrimary, buttonSecondary, card, input, link, tapLink } from "./ui";
import { useStudy } from "./useStudy";
import { SkeletonPage } from "./Skeleton";
import { focusSoon } from "./useAnnounce";
import { quietTaps, tooSoon } from "./tapGuard";

const GRADES: Grade[] = [1, 2, 3, 4];

/** One deck, or several decks of one course mixed together. */
export type ReviewSource =
  | { kind: "deck"; deckId: string }
  // cardIds (the mistake notebook): only these cards, all of them, whatever their schedule.
  | { kind: "mixed"; courseId: string; deckIds: string[]; cardIds?: string[] };

/**
 * What the page needs to know about what it reviews: a name, where "back"
 * goes, and the course (the explanation level is remembered per course).
 */
type Target = { name: string; backHref: string; againHref: string; courseId: string; againLabel?: string };

export function ReviewView({ source, all = false, max = null }: { source: ReviewSource; all?: boolean; max?: number | null }) {
  const { ready, store } = useStudy();
  const [target, setTarget] = useState<Target | null | undefined>(undefined);
  const [cards, setCards] = useState<Map<string, Card>>(new Map());
  const [session, setSession] = useState<Session | null>(null);
  const [flipped, setFlipped] = useState(false);
  // What you typed before flipping (optional), shown next to the answer.
  const [attempt, setAttempt] = useState("");
  // The card's explanation (if you wrote one) opens on demand after the flip.
  const [showExplain, setShowExplain] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Each card's SM-2 state, updated as you answer (a card answered twice in
  // one session builds on its first answer).
  const [states, setStates] = useState<Map<string, CardState>>(new Map());
  // How things were before your last answer, for "Annuler" (one step back).
  // `saved` is the answer's id once the store has it, or null if saving failed.
  const [before, setBefore] = useState<{ session: Session; states: Map<string, CardState>; saved: Promise<string | null> } | null>(null);

  // Writing a note: the grades wait, or tapping one would throw the note away.
  const [noting, setNoting] = useState(false);

  // The source as text, so the effect below only re-runs when it really changes
  // (a new array of deck ids on every render would otherwise restart it).
  const sourceKey = JSON.stringify(source);

  useEffect(() => {
    if (!store) return;
    (async () => {
      const loaded = await loadSource(store, JSON.parse(sourceKey) as ReviewSource);
      setTarget(loaded?.target ?? null);
      if (!loaded) return;
      const list = loaded.decks.flatMap((d) => d.cards);
      setCards(new Map(list.map((c) => [c.id, c])));
      setStates(statesFrom(list, loaded.decks.flatMap((d) => d.reviews)));
      const today = localDate(new Date().toISOString());
      const exam = nextExam(loaded.examDates, today);
      // Each deck plans its own day (so each keeps its own daily limit of new cards),
      // then the due cards of every deck are shuffled together, then the new ones.
      const plans = loaded.decks.map((d) => planDeck(d.cards.map((c) => c.id), d.reviews, today, exam, newStartedToday(d.reviews, today)));
      const queue = all || loaded.onlyChosen
        ? startSession(list.map((c) => c.id)).queue
        : mixedQueue(plans);
      // ?max=N (from the home screen's plan): due cards come first, so cutting the end only leaves new cards for later.
      setBefore(null); // "Annuler" must not bring back a card from the last session
      setSession({ ...startSession([]), queue: max ? queue.slice(0, max) : queue });
    })().catch((e: Error) => setError(e.message));
  }, [store, sourceKey, all, max]);

  function grade(g: Grade) {
    if (!session || !store || noting) return;
    const id = currentCard(session);
    if (!id) return;
    const next = nextState(states.get(id) ?? NEW_CARD, g, localDate(new Date().toISOString()));
    // A NEW Map, not states.set(...) on the old one: React only re-draws when
    // the value is a different object.
    setStates(new Map(states).set(id, next));
    // Saved in the background: the next card shows right away.
    const saved = store.recordReview(id, g, { intervalDays: next.intervalDays, ease: next.ease }).catch((e: Error) => {
      setError(e.message);
      return null;
    });
    setBefore({ session, states, saved });
    const after = answer(session, g);
    setSession(after);
    setFlipped(false);
    setAttempt("");
    setShowExplain(false);
    // The grade buttons disappear: the focus goes to "J'ai ma réponse", so
    // Space or Enter still flips the next card and a screen reader doesn't
    // fall back to the top of the page. (Not the answer box: on a phone that
    // would pop the keyboard up on every card.)
    // Review fix: after the LAST card there's no "J'ai ma réponse" any more
    // (the finished screen replaces it), so the focus goes to its title.
    focusSoon(isFinished(after) ? "review-done" : "flip-button");
  }

  /** A wrong tap: back to the card you just graded, and forget that answer. */
  function undo() {
    if (!before || !store) return;
    quietTaps();
    setSession(before.session);
    setStates(before.states);
    setBefore(null);
    setAttempt("");
    setShowExplain(false);
    setFlipped(true); // you've already seen the answer: only the grade was wrong
    focusSoon("grades");
    // The answer may still be on its way to the store: wait for its id, then delete it.
    before.saved.then((id) => (id ? store.deleteReview(id) : undefined)).catch((e: Error) => setError(e.message));
  }

  function flip() {
    quietTaps();
    setFlipped(true);
    // The answer form disappears: the focus goes to the grade buttons' group
    // (the card itself reads the answer out, it's a live region).
    focusSoon("grades");
  }

  // Keyboard shortcuts. The listener is re-attached when the state changes,
  // so it always sees the current card.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (!session || isFinished(session)) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      // Typing in the answer box: Space is a space, not "flip".
      if (target?.closest("input, textarea, select, [contenteditable]")) return;
      // The rest of the decision is a pure function (tested in study.test.ts).
      const action = keyAction(event.key, flipped, {
        withModifier: event.ctrlKey || event.metaKey || event.altKey,
        onLinkOrButton: Boolean(target?.closest("a, button")),
      });
      if (!action) return;
      event.preventDefault(); // Space would otherwise scroll the page
      if (action.kind === "flip") flip();
      else grade(action.grade);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }); // no dependency list on purpose: this runs after EVERY render

  if (!ready || target === undefined || (target && !session)) return <SkeletonPage label="Chargement des cartes" />;
  if (target === null || !session) return <p className={card}>Ces cartes n&apos;existent pas (ou ne sont pas à toi). <Link href="/" className={link}>Retour</Link></p>;

  const undoButton = before && (
    <button type="button" className={`${tapLink} text-sm`} onClick={undo}>Annuler ma dernière réponse</button>
  );
  const back = <Link href={target.backHref} className={`${link} text-sm`}>← {target.name}</Link>;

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
              {/* pop: a small bounce when the session ends (off with reduce motion). */}
              {/* id + tabIndex -1: grading the last card sends the focus here. */}
              <h1 id="review-done" tabIndex={-1} className="pop text-2xl font-bold">Terminé !</h1>
              <p className="mt-2 text-muted">
                <span className="mark text-ink tabular-nums">{session.seen} réponse{session.seen === 1 ? "" : "s"}</span> aujourd&apos;hui.
              </p>
              <ul className="mt-3 space-y-1 text-sm">
                {GRADES.map((g) => <li key={g}>{GRADE_LABELS[g]} : {session.counts[g]}</li>)}
              </ul>
            </>
          )}
        </div>
        {all ? (
          <button type="button" className={buttonPrimary} onClick={() => {
            setBefore(null);
            setSession(startSession([...cards.keys()]));
          }}>Recommencer</button>
        ) : (
          <Link href={target.againHref} className={buttonPrimary}>{target.againLabel ?? "Tout revoir quand même"}</Link>
        )}
        {undoButton}
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      </div>
    );
  }

  const shown = cards.get(currentCard(session)!);
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        {back}
        <span className="text-sm text-muted tabular-nums">{session.queue.length} restante{session.queue.length === 1 ? "" : "s"}</span>
      </div>
      {/* The card has two faces stacked in one spot; data-flipped turns it
          over (the 3D turn and the reduce-motion swap are in globals.css).
          key on the inner part: each new card starts face up, without turning
          back first (the outer part stays, so aria-live still reads new cards). */}
      <div className="flip" data-flipped={flipped} aria-live="polite">
        <div className="flip-inner" key={session.seen}>
          {/* Front: the question, and a nudge to answer before looking. */}
          <div className={`${card} flip-face flip-front flex min-h-48 flex-col text-lg`} aria-hidden={flipped}>
            {shown && <RichText text={shown.front} />}
            <p className="mt-auto pt-4 text-sm text-muted">Devine d&apos;abord, puis retourne la carte.</p>
          </div>
          {/* Back: the question again (small, so you keep the context), then
              the answer. Only drawn once flipped, so the answer can't be read early. */}
          {flipped && shown && (
            <div className={`${card} flip-face flip-back min-h-48 text-lg`}>
              {/* aria-hidden: screen readers already heard the question on the
                  front, so on the flip they hear only the answer. */}
              <div className="text-base text-muted" aria-hidden="true">
                <RichText text={shown.front} />
              </div>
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
              {/* key: a new card starts again from your remembered level. */}
              {/* aria-live="off": the card above announces itself, but a long
                  explanation shouldn't be read out in full the moment it opens. */}
              {showExplain && (
                <div aria-live="off">
                  <CardExplanation key={shown.id} explain={shown.explain} courseId={target.courseId} />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      {flipped && shown && !showExplain && availableLevels(shown.explain).length > 0 && (
        <button type="button" className={buttonSecondary} onClick={() => setShowExplain(true)}>Voir l&apos;explication</button>
      )}
      {!flipped ? (
        // Commit to an answer first (in your head, or typed), then flip.
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            flip();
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
          <button id="flip-button" type="submit" className={buttonPrimary}>
            J&apos;ai ma réponse <span className="ml-2 text-xs opacity-70">(Entrée)</span>
          </button>
        </form>
      ) : noting ? null : (
        // A named group that can take the focus (tabIndex -1, not in the Tab
        // order): "Comment ça s'est passé ?" is read, then Tab goes to the buttons.
        <div id="grades" role="group" aria-label="Comment ça s'est passé ? (touches 1 à 4)" tabIndex={-1} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {GRADES.map((g) => (
            // A hint of colour on two of the four: red for "À revoir" (the card
            // comes back soon) and blue for "Bien" (the usual answer). The word
            // is still there, so colour is never the only clue.
            <button key={g} type="button" onClick={() => !tooSoon() && grade(g)} className={`min-h-12 rounded-xl border px-3 font-medium motion-safe:transition hover:bg-accent-soft ${g === 1 ? "border-danger text-danger" : g === 3 ? "border-accent bg-accent-soft" : "border-line"}`}>
              {GRADE_LABELS[g]} <span className="text-xs text-muted">({g})</span>
            </button>
          ))}
        </div>
      )}
      {flipped && shown ? (
        <CardNote
          key={shown.id}
          store={store!}
          shown={shown}
          open={noting}
          setOpen={setNoting}
          onSaved={(updated) => {
            setCards(new Map(cards).set(updated.id, updated));
            setShowExplain(false); // closed, so the explanation re-opens with the new text
          }}
        />
      ) : undoButton}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
}

function statesFrom(cards: Card[], reviews: Review[]): Map<string, CardState> {
  const byCard = new Map<string, Review[]>();
  for (const r of reviews) byCard.set(r.cardId, [...(byCard.get(r.cardId) ?? []), r]);
  return new Map(cards.map((c) => [c.id, stateFromReviews(byCard.get(c.id) ?? [])]));
}

/** Loads the decks to review, or null if they don't exist (or aren't yours). */
async function loadSource(store: StudyStore, source: ReviewSource) {
  const loadDeck = async (deckId: string) => {
    const [cards, reviews] = await Promise.all([store.listCards(deckId), store.listReviews(deckId)]);
    return { cards, reviews };
  };
  if (source.kind === "deck") {
    const deck = await store.getDeck(source.deckId);
    if (!deck) return null;
    const course = await store.getCourse(deck.courseId);
    return {
      target: { name: deck.name, backHref: `/paquet/${deck.id}`, againHref: `/paquet/${deck.id}/reviser?tout=1`, courseId: deck.courseId },
      examDates: course?.examDates ?? [],
      decks: [await loadDeck(deck.id)],
      onlyChosen: false,
    };
  }
  const course = await store.getCourse(source.courseId);
  if (!course) return null;
  // Only decks of THIS course: an id from another course in the address is ignored.
  const decks = (await store.listDecks(course.id)).filter((d) => source.deckIds.length === 0 || source.deckIds.includes(d.id));
  if (decks.length === 0) return null;
  const query = source.deckIds.length ? `&paquets=${source.deckIds.join(",")}` : "";
  const loaded = await Promise.all(decks.map((d) => loadDeck(d.id)));
  const chosen = source.cardIds?.length ? new Set(source.cardIds) : null;
  if (chosen) {
    // The mistake notebook: keep only the chosen cards (their reviews stay, for the schedule).
    const only = loaded.map((d) => ({ ...d, cards: d.cards.filter((c) => chosen.has(c.id)) }));
    return {
      target: { name: `${course.name} (carnet d'erreurs)`, backHref: `/cours/${course.id}/erreurs`, againHref: `/cours/${course.id}/erreurs`, againLabel: "Retour au carnet", courseId: course.id },
      examDates: course.examDates,
      decks: only,
      onlyChosen: true,
    };
  }
  return {
    target: { name: `${course.name} (mélangé)`, backHref: `/cours/${course.id}`, againHref: `/cours/${course.id}/reviser?tout=1${query}`, courseId: course.id },
    examDates: course.examDates,
    decks: loaded,
    onlyChosen: false,
  };
}
