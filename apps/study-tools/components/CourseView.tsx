"use client";
// One course: its decks, add a deck, rename or delete the course.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { Course, DeckWithCount } from "@/lib/study";
import { formatDuration, minutesThisWeek, weekStart } from "@/lib/study/focus";
import { daysBetween, localDate, nextExam } from "@/lib/study/sm2";
import { deckMastery, mistakeNotebook, type DeckMastery } from "@/lib/study/mastery";
import { sumCounts } from "@/lib/study/readiness";
import { courseErrorField } from "@/lib/study/validation";
import type { Review } from "@/lib/study";
import { ExamReadiness } from "./ExamReadiness";
import { MasteryLegend, MasteryStrip } from "./MasteryMap";
import { buttonPrimary, buttonSecondaryInline, card, input, label, link, tapLink } from "./ui";
import { useStudy } from "./useStudy";
import { SkeletonPage } from "./Skeleton";
import { EmptyPage } from "./EmptyPage";
import { ConfirmRow } from "./ConfirmRow";
import { RenameForm } from "./RenameForm";
import { focusSoon, useAnnounce } from "./useAnnounce";
import { quietTaps, tooSoon } from "./tapGuard";
import { longDate } from "@/lib/study/clock";

export function CourseView({ courseId }: { courseId: string }) {
  const router = useRouter();
  const { ready, store } = useStudy();
  const [course, setCourse] = useState<Course | null | undefined>(undefined);
  const [decks, setDecks] = useState<DeckWithCount[]>([]);
  const [deckName, setDeckName] = useState("");
  const [error, setError] = useState<string | null>(null);
  // The new-deck form's own error, kept apart so only THAT field is marked invalid.
  const [deckError, setDeckError] = useState<string | null>(null);
  const [examDate, setExamDate] = useState("");
  const [examError, setExamError] = useState<string | null>(null);
  const [focusMinutes, setFocusMinutes] = useState<number | null>(null);
  // The mastery map: each deck's squares, and how many cards are in the mistake notebook.
  const [mastery, setMastery] = useState<Map<string, DeckMastery>>(new Map());
  const [mistakes, setMistakes] = useState(0);
  // Every answer of the course, for the review calendar.
  const [reviews, setReviews] = useState<Review[]>([]);
  // True while a new deck is being saved: a second click meanwhile made two decks.
  const [adding, setAdding] = useState(false);
  // Reads "Paquet créé", "Date ajoutée"... to screen readers (accessibility pass 2).
  const { announce, region } = useAnnounce();

  // Reads the course and its decks without touching the state, so both the
  // first load (effect) and later reloads (after a click) can use it.
  const fetchAll = useCallback(async () => {
    if (!store) return null;
    const found = await store.getCourse(courseId);
    if (!found) return { found, decks: [], focus: 0, mastery: new Map<string, DeckMastery>(), mistakes: 0, reviews: [] as Review[] };
    // This week's focus minutes for this course (from Monday).
    const today = localDate(new Date().toISOString());
    const sessions = await store.listFocusSessions(new Date(`${weekStart(today)}T00:00:00`).toISOString());
    const mine = minutesThisWeek(sessions, today).find((w) => w.courseId === courseId);
    const decks = await store.listDecks(courseId);
    // Every card and answer of the course, for the map and the notebook.
    const loaded = await Promise.all(
      decks.map(async (d) => {
        const [cards, reviews] = await Promise.all([store.listCards(d.id), store.listReviews(d.id)]);
        return { deckId: d.id, cards, reviews };
      }),
    );
    const mastery = new Map(loaded.map((d) => [d.deckId, deckMastery(d.cards, d.reviews)]));
    return {
      found,
      decks,
      focus: mine?.minutes ?? 0,
      mastery,
      mistakes: mistakeNotebook(loaded).length,
      reviews: loaded.flatMap((d) => d.reviews),
    };
  }, [store, courseId]);

  const apply = (result: Awaited<ReturnType<typeof fetchAll>>) => {
    if (!result) return;
    setCourse(result.found);
    setDecks(result.decks);
    setFocusMinutes(result.focus);
    setMastery(result.mastery);
    setMistakes(result.mistakes);
    setReviews(result.reviews);
  };
  const reload = async () => apply(await fetchAll());

  useEffect(() => {
    let cancelled = false;
    fetchAll()
      .then((result) => {
        if (cancelled || !result) return;
        setCourse(result.found);
        setDecks(result.decks);
        setFocusMinutes(result.focus);
        setMastery(result.mastery);
        setMistakes(result.mistakes);
        setReviews(result.reviews);
      })
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [fetchAll]);

  async function addDeck(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!store || adding) return;
    setDeckError(null);
    setAdding(true);
    try {
      await store.createDeck(courseId, deckName);
      announce(`Paquet « ${deckName.trim()} » créé.`);
      setDeckName("");
      await reload();
    } catch (e) {
      setDeckError((e as Error).message);
      // The only field of this form: put the focus back in it, so it can be fixed.
      focusSoon("deck-name");
    } finally {
      setAdding(false);
    }
  }

  // Exam dates. The review scheduler makes sure every card gets one
  // last look before the next exam (see dueDate in lib/study/sm2.ts).
  async function saveExamDates(dates: string[], done: string) {
    if (!store) return;
    setExamError(null);
    try {
      setCourse(await store.setExamDates(courseId, dates));
      setExamDate("");
      announce(done);
    } catch (e) {
      setExamError((e as Error).message);
      focusSoon("exam-date");
    }
  }

  async function deleteCourse() {
    if (!store) return;
    // Without this try, a failed delete (no network) did nothing and said nothing.
    try {
      await store.deleteCourse(courseId);
      router.push("/");
    } catch (e) {
      setError((e as Error).message);
    }
  }

  if (!ready || course === undefined) return <SkeletonPage label="Chargement du cours" />;
  if (course === null) return <p className={card}>Ce cours n&apos;existe pas (ou n&apos;est pas à toi). <Link href="/" className={link}>Retour</Link></p>;

  return (
    <div className="space-y-6">
      {region}
      <div>
        <Link href="/" className={`${link} text-sm`}>← Mes cours</Link>
        <h1 className="mt-2 text-3xl font-bold wrap-anywhere">{course.name}</h1>
        {course.code && <p className="text-muted">{course.code}</p>}
        <RenameForm
          title="Renommer le cours"
          name={course.name}
          code={course.code}
          errorField={courseErrorField}
          onSave={async (name, code) => {
            if (!store) return;
            setCourse(await store.updateCourse(courseId, { name, code }));
            announce("Cours renommé.");
          }}
        />
      </div>

      {/* The decks come first: "Réviser" is what you open this page for. The
          exam dates and the stats follow. (Moved in the page itself, not with
          CSS, so the Tab key follows the same order as the eyes.) */}
      {decks.length === 0 ? (
        <EmptyPage picture="cards" title="Pas encore de paquet" className={card}>
          Un paquet = un chapitre ou un thème, par exemple « Intégration par parties ». Crée le premier plus bas.
        </EmptyPage>
      ) : (
        <section className="space-y-3" aria-labelledby="decks-title">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="decks-title" className="font-semibold">Carte de maîtrise</h2>
            <MasteryLegend />
          </div>
          {mistakes > 0 && (
            <Link href={`/cours/${course.id}/erreurs`} className="notebook-tab block">
              <span className="font-semibold">Carnet d&apos;erreurs</span>{" "}
              <span className="text-muted">
                {mistakes} carte{mistakes === 1 ? "" : "s"} qui te résiste{mistakes === 1 ? "" : "nt"} →
              </span>
            </Link>
          )}
        <ul className="space-y-3">
          {decks.map((deck) => (
            <li key={deck.id} className={`${card} flex items-center justify-between gap-3`}>
              <Link href={`/paquet/${deck.id}`} className="min-w-0 flex-1">
                <span className="block font-semibold wrap-anywhere">{deck.name}</span>
                <span className="text-sm text-muted">{deck.cardCount} carte{deck.cardCount === 1 ? "" : "s"}</span>
                {mastery.get(deck.id) && deck.cardCount > 0 && <MasteryStrip mastery={mastery.get(deck.id)!} />}
              </Link>
              {deck.cardCount > 0 && (
                <Link href={`/paquet/${deck.id}/reviser`} className="rounded-xl bg-accent px-4 py-3 text-sm font-medium text-accent-ink">
                  Réviser
                </Link>
              )}
            </li>
          ))}
        </ul>
        </section>
      )}

      <ExamDates
        dates={course.examDates}
        value={examDate}
        onChange={setExamDate}
        onAdd={() => examDate && saveExamDates([...course.examDates, examDate], `Examen du ${longDate(examDate)} ajouté.`)}
        onRemove={(d) => {
          if (tooSoon()) return; // a double tap would remove the next date too
          quietTaps();
          // The "Retirer" button disappears with its date: the focus goes to the date box.
          focusSoon("exam-date");
          return saveExamDates(course.examDates.filter((x) => x !== d), `Examen du ${longDate(d)} retiré.`);
        }}
        error={examError}
      />

      <ExamReadiness
        counts={sumCounts([...mastery.values()].map((m) => m.counts))}
        reviews={reviews}
        today={localDate(new Date().toISOString())}
        exam={nextExam(course.examDates, localDate(new Date().toISOString()))}
      />

      <section className={`${card} flex items-center justify-between gap-3`} aria-label="Concentration">
        <p className="text-sm">
          {focusMinutes ? (
            <><span className="font-semibold">{formatDuration(focusMinutes)}</span> de concentration cette semaine</>
          ) : (
            <span className="text-muted">Pas encore de session cette semaine.</span>
          )}
        </p>
        <Link href={`/concentration?cours=${course.id}`} className={`${buttonSecondaryInline} px-4 text-sm`}>
          Juste 5 minutes
        </Link>
      </section>

      <MixedReview courseId={course.id} decks={decks.filter((d) => d.cardCount > 0)} />

      <form onSubmit={addDeck} className={`${card} space-y-3`}>
        <label htmlFor="deck-name" className={label}>Nouveau paquet</label>
        {/* aria-invalid + aria-describedby: the error is read with the field, not just shown under it. */}
        <input
          id="deck-name"
          required
          maxLength={80}
          value={deckName}
          onChange={(e) => setDeckName(e.target.value)}
          placeholder="Intégration par parties"
          className={input}
          aria-invalid={deckError ? true : undefined}
          aria-describedby={deckError ? "deck-error" : undefined}
        />
        {/* No role="alert": the focus goes back to the box, which reads this
            through aria-describedby (with both, it was read twice). */}
        {deckError && <p id="deck-error" className="text-sm text-danger">{deckError}</p>}
        <button type="submit" disabled={adding} className={buttonPrimary}>Créer le paquet</button>
      </form>

      {/* Delete asks first, inside the page; the safe choice comes first.
          ConfirmRow also handles the focus and Escape (accessibility pass 2). */}
      <ConfirmRow
        openLabel="Supprimer ce cours"
        question={<>Supprimer « {course.name} » avec tous ses paquets et cartes ? C&apos;est définitif.</>}
        keepLabel="Garder le cours"
        onConfirm={deleteCourse}
      />
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
}

function ExamDates(props: {
  dates: string[];
  value: string;
  onChange: (v: string) => void;
  onAdd: () => void;
  onRemove: (d: string) => void;
  error: string | null;
}) {
  const today = localDate(new Date().toISOString());
  const next = nextExam(props.dates, today);
  const days = next ? daysBetween(today, next) : null;
  return (
    <section className={`${card} space-y-3`} aria-labelledby="exams-title">
      <h2 id="exams-title" className="font-semibold">Examens</h2>
      {next && days !== null ? (
        <p className="text-accent">
          {days === 0 ? "Examen aujourd'hui. Bonne chance !" : `Examen dans ${days} jour${days === 1 ? "" : "s"} (${longDate(next)}).`}{" "}
          <span className="text-muted">Plus l&apos;examen approche, plus les cartes reviennent souvent, jusqu&apos;à la veille.</span>
        </p>
      ) : (
        <p className="text-sm text-muted">Ajoute la date de ton examen : les cartes seront planifiées pour que tu les revoies toutes avant.</p>
      )}
      {props.dates.length > 0 && (
        <ul className="space-y-1 text-sm">
          {props.dates.map((d) => (
            <li key={d} className="flex items-center justify-between gap-3">
              <span className={d < today ? "text-muted line-through" : ""}>{longDate(d)}</span>
              <button type="button" className={`${tapLink} text-muted`} onClick={() => props.onRemove(d)} aria-label={`Retirer l'examen du ${longDate(d)}`}>Retirer</button>
            </li>
          ))}
        </ul>
      )}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          props.onAdd();
        }}
      >
        <label htmlFor="exam-date" className="sr-only">Date d&apos;examen</label>
        <input
          id="exam-date"
          type="date"
          aria-invalid={props.error ? true : undefined}
          aria-describedby={props.error ? "exam-error" : undefined}
          value={props.value} onChange={(e) => props.onChange(e.target.value)} className={`${input} mt-0 min-w-0 flex-1`} />
        <button type="submit" className={buttonSecondaryInline}>Ajouter</button>
      </form>
      {/* No role="alert": the focus goes to the date box, which reads this (see deck-error). */}
      {props.error && <p id="exam-error" className="text-sm text-danger">{props.error}</p>}
    </section>
  );
}

/**
 * Review several decks of this course mixed together. Shown only
 * when there are at least 2 decks with cards. All checked by default.
 */
function MixedReview({ courseId, decks }: { courseId: string; decks: DeckWithCount[] }) {
  const [off, setOff] = useState<Set<string>>(new Set());
  if (decks.length < 2) return null;
  const chosen = decks.filter((d) => !off.has(d.id));
  const toggle = (id: string) => setOff((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });
  return (
    <section className={`${card} space-y-3`} aria-labelledby="mixed-title">
      <h2 id="mixed-title" className="font-semibold">Révision mélangée</h2>
      <p className="text-sm text-muted">Les cartes de plusieurs chapitres, mêlées. Plus dur sur le coup, mais c&apos;est comme à l&apos;examen : il faut d&apos;abord reconnaître de quel chapitre vient la question.</p>
      <ul className="space-y-1">
        {decks.map((d) => (
          <li key={d.id}>
            <label className="flex min-h-10 items-center gap-3">
              <input type="checkbox" className="size-5 accent-[var(--accent)]" checked={!off.has(d.id)} onChange={() => toggle(d.id)} />
              <span>{d.name}</span>
            </label>
          </li>
        ))}
      </ul>
      {chosen.length >= 2 ? (
        <Link href={`/cours/${courseId}/reviser?paquets=${chosen.map((d) => d.id).join(",")}`} className={buttonPrimary}>
          Réviser {chosen.length} paquets mélangés
        </Link>
      ) : (
        <p className="text-sm text-muted">Coche au moins 2 paquets.</p>
      )}
    </section>
  );
}
