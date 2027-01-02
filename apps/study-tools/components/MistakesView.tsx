"use client";
// The mistake notebook ("carnet d'erreurs"): every card of a course you got
// wrong and haven't learned since, the shakiest first. Reading your own
// mistakes again before an exam is one of the cheapest ways to gain points.
// Which cards and in what order: mistakeNotebook() in lib/study/mastery.ts.
// "Refaire ces cartes" reviews just these cards (?cartes= in the address).

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Course, DeckWithCount } from "@/lib/study";
import { mistakeNotebook, type Mistake } from "@/lib/study/mastery";
import { RichText } from "./RichText";
import { buttonPrimary, card, link, tapLink } from "./ui";
import { useStudy } from "./useStudy";
import { longDate } from "@/lib/study/clock";
import { localDate } from "@/lib/study/sm2";
import { SkeletonPage } from "./Skeleton";
import { EmptyPage } from "./EmptyPage";

/** The most cards one "Refaire" session takes (the address would get too long). */
const MAX_REDO = 50;

const shortDate = (iso: string) => longDate(localDate(iso), { day: "numeric", month: "long" });

export function MistakesView({ courseId }: { courseId: string }) {
  const { ready, store } = useStudy();
  const [data, setData] = useState<{ course: Course; decks: DeckWithCount[]; mistakes: Mistake[] } | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  // Answers stay hidden at first: try to remember before you look.
  const [shown, setShown] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!store) return;
    let cancelled = false;
    (async () => {
      const course = await store.getCourse(courseId);
      if (!course) return null;
      const decks = await store.listDecks(courseId);
      const loaded = await Promise.all(
        decks.map(async (d) => {
          const [cards, reviews] = await Promise.all([store.listCards(d.id), store.listReviews(d.id)]);
          return { deckId: d.id, cards, reviews };
        }),
      );
      return { course, decks, mistakes: mistakeNotebook(loaded) };
    })()
      .then((result) => !cancelled && setData(result))
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [store, courseId]);

  if (error) return <p role="alert" className={`${card} text-danger`}>{error}</p>;
  if (!ready || data === undefined) return <SkeletonPage label="Chargement du carnet" />;
  if (data === null) return <p className={card}>Ce cours n&apos;existe pas (ou n&apos;est pas à toi). <Link href="/" className={link}>Retour</Link></p>;

  const { course, decks, mistakes } = data;
  const deckName = new Map(decks.map((d) => [d.id, d.name]));
  const redo = mistakes.slice(0, MAX_REDO).map((m) => m.card.id);
  const toggle = (id: string) =>
    setShown((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="space-y-6">
      <div>
        <Link href={`/cours/${course.id}`} className={`${link} text-sm`}>← {course.name}</Link>
        <h1 className="mt-2 text-3xl font-bold">Carnet d&apos;erreurs</h1>
        <p className="mt-1 text-muted">
          Les cartes qui te résistent. Une carte quitte le carnet quand tu la réussis deux jours différents.
        </p>
      </div>

      {mistakes.length === 0 ? (
        <EmptyPage picture="cards" title="Carnet vide" className={card}>
          Aucune erreur en cours dans ce cours. Quand tu réponds « À revoir » ou « Difficile », la carte arrive ici.
        </EmptyPage>
      ) : (
        <>
          <Link href={`/cours/${course.id}/reviser?cartes=${redo.join(",")}`} className={buttonPrimary}>
            Refaire {redo.length === 1 ? "cette carte" : `ces ${redo.length} cartes`}
          </Link>
          <ol className="space-y-3">
            {mistakes.map((m) => (
              <li key={m.card.id} className={`${card} notebook-tab grid grid-cols-[3rem_1fr] gap-3`}>
                <span className="miss-count text-2xl" aria-label={`${m.misses} fois à revoir, ${m.hard} fois difficile`}>
                  ×{m.misses + m.hard}
                </span>
                <div className="min-w-0">
                  <p className="text-xs text-muted">
                    {deckName.get(m.deckId)} · dernière erreur le {shortDate(m.lastMiss)}
                    {m.state === "fragile" ? "" : " · en train de rentrer"}
                  </p>
                  <div className="ruled mt-1">
                    <RichText text={m.card.front} />
                  </div>
                  {shown.has(m.card.id) ? (
                    <div className="ruled mt-2 border-t border-dashed border-line pt-2">
                      <RichText text={m.card.back} />
                    </div>
                  ) : null}
                  <button type="button" className={`${tapLink} -mb-2 text-sm`} onClick={() => toggle(m.card.id)} aria-expanded={shown.has(m.card.id)}>
                    {shown.has(m.card.id) ? "Cacher la réponse" : "Voir la réponse"}
                  </button>
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
}
