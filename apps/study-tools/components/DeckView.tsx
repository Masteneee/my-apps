"use client";
// One deck: its cards (with a live preview while you write) and the editor.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { Card, Course, Deck, Review } from "@/lib/study";
import { availableLevels, LEVELS, LEVEL_LABELS } from "@/lib/practice/levels";
import { NO_EXPLANATIONS, type Explanations } from "@/lib/study/types";
import { decodeImportFile, MAX_IMPORT_BYTES, parseCardsCsv } from "@/lib/study/csv";
import { longDate } from "@/lib/study/clock";
import { localDate, newStartedToday, nextExam, planDeck } from "@/lib/study/sm2";
import { deckErrorField } from "@/lib/study/validation";
import { RichText } from "./RichText";
import { buttonPrimary, buttonSecondary, card, input, label, link, tapLink } from "./ui";
import { useStudy } from "./useStudy";
import { SkeletonPage } from "./Skeleton";
import { EmptyPage } from "./EmptyPage";
import { ConfirmRow } from "./ConfirmRow";
import { RenameForm } from "./RenameForm";
import { focusSoon, useAnnounce } from "./useAnnounce";
import { neighbourAfterRemoval } from "@/lib/a11y";

export function DeckView({ deckId }: { deckId: string }) {
  const router = useRouter();
  const { ready, store } = useStudy();
  const [deck, setDeck] = useState<Deck | null | undefined>(undefined);
  const [cards, setCards] = useState<Card[]>([]);
  const [editing, setEditing] = useState<Card | null>(null); // null = writing a new card
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  // Up to three versions of the explanation, all optional.
  const [explain, setExplain] = useState<Explanations>(NO_EXPLANATIONS);
  const [draft, setDraft] = useState<{ front: string; back: string; explain: Explanations } | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Which side made the save fail (empty), so only that field is marked invalid.
  const [badSide, setBadSide] = useState<"front" | "back" | null>(null);
  // A failed deck delete, shown next to its button (not in the card form, where
  // it would mark the card's fields as wrong).
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [course, setCourse] = useState<Course | null>(null);
  const [importText, setImportText] = useState("");
  const [importMessage, setImportMessage] = useState<string | null>(null);
  // True while a save or an import waits for the database. The buttons are
  // disabled meanwhile: with Supabase a save takes a moment, and a second
  // click in that moment used to add the same card (or the whole file) twice.
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  // Reads "Carte ajoutée", "Carte supprimée"... to screen readers (accessibility pass 2).
  const { announce, region } = useAnnounce();

  // Same pattern as CourseView: fetch without touching state, then apply.
  const fetchAll = useCallback(async () => {
    if (!store) return null;
    const found = await store.getDeck(deckId);
    if (!found) return { found, cards: [], reviews: [], course: null };
    const [cards, reviews, course] = await Promise.all([store.listCards(deckId), store.listReviews(deckId), store.getCourse(found.courseId)]);
    return { found, cards, reviews, course };
  }, [store, deckId]);

  const reload = async () => {
    const result = await fetchAll();
    if (!result) return;
    setDeck(result.found);
    setCards(result.cards);
    setReviews(result.reviews);
    setCourse(result.course);
  };

  useEffect(() => {
    let cancelled = false;
    fetchAll()
      .then((result) => {
        if (cancelled || !result) return;
        setDeck(result.found);
        setCards(result.cards);
        setReviews(result.reviews);
        setCourse(result.course);
      })
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [fetchAll]);

  function startEdit(c: Card | null) {
    // "Modifier" on another card would throw away the changes to this one.
    if (editing && c && c.id !== editing.id && (front !== editing.front || back !== editing.back || LEVELS.some((l) => explain[l] !== editing.explain[l]))) {
      setError("Enregistre ou annule d'abord cette carte.");
      focusSoon("front");
      return;
    }
    // "Modifier" while a new card is half written: put it aside, and bring it
    // back when the edit is over.
    const aside = !editing && c ? { front, back, explain } : draft;
    setDraft(c ? aside : null);
    // The form is far above the list: without moving the focus there, a
    // keyboard user pressed "Modifier" and nothing seemed to happen.
    if (c) focusSoon("front");
    setEditing(c);
    const next = c ?? (editing ? draft : null);
    setFront(next?.front ?? "");
    setBack(next?.back ?? "");
    setExplain(next?.explain ?? NO_EXPLANATIONS);
    setError(null);
    setBadSide(null);
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!store || saving) return;
    setError(null);
    setBadSide(null);
    setSaving(true);
    try {
      if (editing) await store.updateCard(editing.id, { front, back, explain });
      else await store.createCard(deckId, { front, back, explain });
      announce(editing ? "Carte enregistrée." : "Carte ajoutée.");
      startEdit(null);
      await reload();
      // Back to the card you were editing, in the list.
      if (editing) focusSoon(`edit-${editing.id}`);
    } catch (e) {
      setError((e as Error).message);
      // The first empty side gets the focus (the error is "Remplis le recto et le verso").
      const side = !front.trim() ? "front" : !back.trim() ? "back" : null;
      setBadSide(side);
      focusSoon(side);
    } finally {
      setSaving(false);
    }
  }

  async function remove(c: Card) {
    if (!store) return;
    // Without this try, a failed delete (no network) did nothing and said nothing.
    // Where the focus goes once this card's buttons are gone: the next card,
    // or the one before, or the form when the list is empty.
    const neighbour = neighbourAfterRemoval(cards.map((x) => x.id), c.id);
    try {
      await store.deleteCard(c.id);
      if (editing?.id === c.id) startEdit(null);
      await reload();
      announce("Carte supprimée.");
      focusSoon(neighbour ? `edit-${neighbour}` : "front");
    } catch (e) {
      setError((e as Error).message);
    }
  }

  // CSV import: preview first, then add.
  const preview = importText ? parseCardsCsv(importText) : null;

  async function readFile(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      setImportMessage("Fichier trop gros (1 Mo maximum).");
      return;
    }
    setImportMessage(null);
    // Read the raw bytes, not file.text(): file.text() always assumes UTF-8,
    // which turned the accents of a French Excel file into "�" (see csv.ts).
    const text = decodeImportFile(new Uint8Array(await file.arrayBuffer()));
    setImportText(text);
    // Said once when the file is read (the count under the box isn't a live
    // region any more: it used to be read again on every key typed in the box).
    const found = parseCardsCsv(text).cards.length;
    announce(`Fichier lu : ${found} carte${found === 1 ? "" : "s"} trouvée${found === 1 ? "" : "s"}.`);
  }

  async function runImport() {
    if (!store || !preview || preview.cards.length === 0 || importing) return;
    setImporting(true);
    try {
      const added = await store.createCards(deckId, preview.cards);
      setImportText("");
      const done = `${added} carte${added === 1 ? "" : "s"} ajoutée${added === 1 ? "" : "s"}.`;
      setImportMessage(done);
      announce(done);
      await reload();
    } catch (e) {
      setImportMessage((e as Error).message);
      announce((e as Error).message);
    } finally {
      setImporting(false);
    }
  }

  if (!ready || deck === undefined) return <SkeletonPage label="Chargement du paquet" />;
  if (deck === null) return <p className={card}>Ce paquet n&apos;existe pas (ou n&apos;est pas à toi). <Link href="/" className={link}>Retour</Link></p>;

  return (
    <div className="space-y-6">
      {region}
      <div>
        <Link href={`/cours/${deck.courseId}`} className={`${link} text-sm`}>← Retour au cours</Link>
        <div className="mt-2 flex items-center justify-between gap-3">
          <h1 className="min-w-0 text-3xl font-bold wrap-anywhere">{deck.name}</h1>
        </div>
        <RenameForm
          title="Renommer le paquet"
          name={deck.name}
          errorField={deckErrorField}
          onSave={async (name) => {
            if (!store) return;
            setDeck(await store.renameDeck(deckId, name));
            announce("Paquet renommé.");
          }}
        />
        {cards.length > 0 && <TodayPlan deckId={deckId} cards={cards} reviews={reviews} examDates={course?.examDates ?? []} />}
      </div>

      <form onSubmit={save} className={`${card} space-y-3`}>
        <h2 className="font-semibold">{editing ? "Modifier la carte" : "Nouvelle carte"}</h2>
        <div>
          <label htmlFor="front" className={label}>Recto (question)</label>
          <textarea id="front" required aria-invalid={badSide === "front" ? true : undefined} aria-describedby={badSide ? "card-error" : undefined} rows={3} maxLength={4000} value={front} onChange={(e) => setFront(e.target.value)} className={`${input} py-2`} placeholder="Que vaut $\int x e^x\,dx$ ?" />
        </div>
        <div>
          <label htmlFor="back" className={label}>Verso (réponse)</label>
          <textarea id="back" required aria-invalid={badSide === "back" ? true : undefined} aria-describedby={badSide ? "card-error" : undefined} rows={3} maxLength={4000} value={back} onChange={(e) => setBack(e.target.value)} className={`${input} py-2`} placeholder="$x e^x - e^x + C$ (par parties : $u = x$, $dv = e^x dx$)" />
        </div>
        {/* Opens by itself when the card you edit already has an explanation. The
            value only changes with the card (key), never while you type. */}
        <details key={editing?.id ?? "new"} open={editing ? availableLevels(editing.explain).length > 0 : undefined} className="rounded-xl border border-line p-3">
          <summary className="cursor-pointer text-sm font-medium">Explication (facultatif)</summary>
          <p className="mt-2 text-xs text-muted">
            Écris une, deux ou trois versions. En révision, tu choisis la version, et « Je n&apos;ai pas compris » ouvre la suivante.
          </p>
          {LEVELS.map((l) => (
            <div key={l} className="mt-3">
              <label htmlFor={`explain-${l}`} className={label}>{LEVEL_LABELS[l]}</label>
              <textarea
                id={`explain-${l}`}
                rows={l === "rapide" ? 2 : 4}
                maxLength={4000}
                value={explain[l]}
                onChange={(e) => setExplain({ ...explain, [l]: e.target.value })}
                className={`${input} py-2`}
              />
            </div>
          ))}
        </details>
        <p className="text-xs text-muted">
          Math : <code>$x^2$</code> dans la ligne, <code>$$\int_0^1 x\,dx$$</code> centré. <code>**gras**</code>, <code>*italique*</code>.
        </p>
        {(front || back) && (
          <div className="rounded-xl border border-dashed border-line p-3 text-sm" aria-label="Aperçu">
            <p className="mb-1 text-xs font-medium text-muted">Aperçu</p>
            <RichText text={front} />
            <hr className="my-2 border-line" />
            <RichText text={back} />
          </div>
        )}
        {error && <p id="card-error" role="alert" className="text-sm text-danger">{error}</p>}
        <button type="submit" disabled={saving} className={buttonPrimary}>{editing ? "Enregistrer" : "Ajouter la carte"}</button>
        {editing && (
          <button
            type="button"
            className={buttonSecondary}
            onClick={() => {
              // "Annuler" disappears: go back to the card you were editing.
              focusSoon(`edit-${editing.id}`);
              startEdit(null);
            }}
          >
            Annuler
          </button>
        )}
      </form>

      <details className={card}>
        <summary className="cursor-pointer font-semibold">Importer des cartes (CSV ou Anki)</summary>
        <div className="mt-3 space-y-3">
          <p className="text-sm text-muted">
            Deux colonnes : recto, verso. Anki : Fichier &gt; Exporter &gt; « Notes en texte brut ».
          </p>
          <label className={label}>
            Fichier
            <input type="file" accept=".csv,.txt,text/csv,text/plain" className="mt-1 block w-full text-sm" onChange={(e) => {
              void readFile(e.target.files?.[0]);
              // Empty the picker, so choosing the SAME file again (after fixing it) still fires onChange.
              e.target.value = "";
            }} />
          </label>
          <label htmlFor="import-text" className={label}>ou colle le texte ici</label>
          <textarea id="import-text" rows={4} value={importText} onChange={(e) => setImportText(e.target.value)} className={`${input} py-2 font-mono text-sm`} placeholder={"Dérivée de $x^2$ ?;$2x$\nCapitale du Québec ?;Québec"} />
          {preview && (
            <p className="text-sm">
              {preview.cards.length} carte{preview.cards.length === 1 ? "" : "s"} trouvée{preview.cards.length === 1 ? "" : "s"}
              {preview.skipped > 0 && `, ${preview.skipped} ligne${preview.skipped === 1 ? "" : "s"} ignorée${preview.skipped === 1 ? "" : "s"}`}.
              {preview.error && <span className="block text-muted">{preview.error}</span>}
            </p>
          )}
          {preview && preview.cards.length > 0 && (
            <div className="rounded-xl border border-dashed border-line p-3 text-sm">
              <p className="mb-1 text-xs font-medium text-muted">Première carte</p>
              <RichText text={preview.cards[0].front} />
              <hr className="my-2 border-line" />
              <RichText text={preview.cards[0].back} />
            </div>
          )}
          <button type="button" className={buttonPrimary} disabled={!preview || preview.cards.length === 0 || importing} onClick={runImport}>
            Ajouter {preview?.cards.length ?? 0} carte{preview?.cards.length === 1 ? "" : "s"}
          </button>
          {importMessage && <p className="text-sm text-muted">{importMessage}</p>}
        </div>
      </details>

      {cards.length === 0 && (
        <EmptyPage picture="cards" title="Aucune carte pour l'instant">
          Écris ta première question dans le formulaire plus haut, ou importe un fichier CSV.
        </EmptyPage>
      )}
      <ul className="space-y-3">
        {cards.map((c) => (
          <li key={c.id} className={card}>
            {/* id: the buttons below point to it (aria-describedby), so a screen
                reader says WHICH card "Modifier" is for, not "Modifier" ten times. */}
            <div id={`front-${c.id}`} className="text-ink"><RichText text={c.front} /></div>
            <div className="mt-2 border-t border-line pt-2 text-muted"><RichText text={c.back} /></div>
            {/* 44px tall links with more room between them, so a thumb doesn't
                hit "Supprimer" by mistake. -mb-3 gives back the extra height. */}
            <div className="-mb-3 mt-1 flex flex-wrap gap-x-6 text-sm has-[[role=group]]:mb-0">
              <button id={`edit-${c.id}`} type="button" className={tapLink} aria-describedby={`front-${c.id}`} onClick={() => startEdit(c)}>Modifier</button>
              <ConfirmRow
                openLabel="Supprimer"
                describedBy={`front-${c.id}`}
                question="Supprimer cette carte et ses réponses ?"
                keepLabel="Garder la carte"
                onConfirm={() => remove(c)}
              />
            </div>
          </li>
        ))}
      </ul>

      <ConfirmRow
        openLabel="Supprimer ce paquet"
        question={<>Supprimer le paquet « {deck.name} » {cards.length === 0 ? "" : cards.length === 1 ? " et sa carte" : ` et ses ${cards.length} cartes`} ?</>}
        keepLabel="Garder le paquet"
        onConfirm={async () => {
          try {
            await store?.deleteDeck(deck.id);
            router.push(`/cours/${deck.courseId}`);
          } catch (e) {
            setDeleteError((e as Error).message);
          }
        }}
      />
      {deleteError && <p role="alert" className="text-sm text-danger">{deleteError}</p>}
    </div>
  );
}

// "Today": what SM-2 says is due, plus up to 20 new cards (more if the exam is close, see newLimit in sm2.ts).
function TodayPlan({ deckId, cards, reviews, examDates }: { deckId: string; cards: Card[]; reviews: Review[]; examDates: string[] }) {
  const today = localDate(new Date().toISOString());
  const exam = nextExam(examDates, today);
  const plan = planDeck(cards.map((c) => c.id), reviews, today, exam, newStartedToday(reviews, today));
  const toDo = plan.dueIds.length + plan.newIds.length;
  const nextText = plan.nextDue
    ? longDate(plan.nextDue)
    : null;
  return (
    <div className={`${card} mt-4 space-y-3`}>
      <p>
        {toDo > 0 ? (
          <>
            <strong>{toDo} carte{toDo === 1 ? "" : "s"} aujourd&apos;hui</strong>
            <span className="text-muted"> · {plan.dueIds.length} à revoir, {plan.newIds.length} nouvelle{plan.newIds.length === 1 ? "" : "s"}</span>
          </>
        ) : (
          <>
            <strong>Rien à réviser aujourd&apos;hui.</strong>
            {nextText && <span className="text-muted"> Prochaine carte : {nextText}.</span>}
          </>
        )}
      </p>
      <p className="text-sm text-muted">
        {plan.learned} à revoir plus tard
        {plan.newLeft > 0 && ` · ${plan.newLeft} nouvelle${plan.newLeft === 1 ? "" : "s"} pour les prochains jours`}
        {/* Says what an exam date changes (dueDate in lib/study/sm2.ts: a card
            never waits more than half the days left before the exam). */}
        {exam && " · examen prévu : les cartes reviennent plus souvent quand il approche"}
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        {toDo > 0 && (
          <Link href={`/paquet/${deckId}/reviser`} className={buttonPrimary}>Réviser ({toDo})</Link>
        )}
        <Link href={`/paquet/${deckId}/reviser?tout=1`} className={buttonSecondary}>Tout revoir ({cards.length})</Link>
      </div>
    </div>
  );
}
