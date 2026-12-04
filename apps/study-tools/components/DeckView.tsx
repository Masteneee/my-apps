"use client";
// One deck: its cards (with a live preview while you write) and the editor.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { Card, Deck } from "@/lib/study";
import { RichText } from "./RichText";
import { buttonPrimary, buttonSecondary, card, input, label, link } from "./ui";
import { useStudy } from "./useStudy";

export function DeckView({ deckId }: { deckId: string }) {
  const router = useRouter();
  const { ready, store } = useStudy();
  const [deck, setDeck] = useState<Deck | null | undefined>(undefined);
  const [cards, setCards] = useState<Card[]>([]);
  const [editing, setEditing] = useState<Card | null>(null); // null = writing a new card
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Same pattern as CourseView: fetch without touching state, then apply.
  const fetchAll = useCallback(async () => {
    if (!store) return null;
    const found = await store.getDeck(deckId);
    return { found, cards: found ? await store.listCards(deckId) : [] };
  }, [store, deckId]);

  const reload = async () => {
    const result = await fetchAll();
    if (!result) return;
    setDeck(result.found);
    setCards(result.cards);
  };

  useEffect(() => {
    let cancelled = false;
    fetchAll()
      .then((result) => {
        if (cancelled || !result) return;
        setDeck(result.found);
        setCards(result.cards);
      })
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [fetchAll]);

  function startEdit(c: Card | null) {
    setEditing(c);
    setFront(c?.front ?? "");
    setBack(c?.back ?? "");
    setError(null);
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!store) return;
    setError(null);
    try {
      if (editing) await store.updateCard(editing.id, { front, back });
      else await store.createCard(deckId, { front, back });
      startEdit(null);
      await reload();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function remove(c: Card) {
    if (!store) return;
    await store.deleteCard(c.id);
    if (editing?.id === c.id) startEdit(null);
    await reload();
  }

  if (!ready || deck === undefined) return <p className="text-muted">Chargement...</p>;
  if (deck === null) return <p className={card}>Ce paquet n&apos;existe pas (ou n&apos;est pas à toi). <Link href="/" className={link}>Retour</Link></p>;

  return (
    <div className="space-y-6">
      <div>
        <Link href={`/cours/${deck.courseId}`} className={`${link} text-sm`}>← Retour au cours</Link>
        <div className="mt-2 flex items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold">{deck.name}</h1>
          {cards.length > 0 && (
            <Link href={`/paquet/${deck.id}/reviser`} className="rounded-xl bg-accent px-4 py-3 text-sm font-medium text-accent-ink">
              Réviser ({cards.length})
            </Link>
          )}
        </div>
      </div>

      <form onSubmit={save} className={`${card} space-y-3`}>
        <h2 className="font-semibold">{editing ? "Modifier la carte" : "Nouvelle carte"}</h2>
        <div>
          <label htmlFor="front" className={label}>Recto (question)</label>
          <textarea id="front" required rows={3} maxLength={4000} value={front} onChange={(e) => setFront(e.target.value)} className={`${input} py-2`} placeholder="Que vaut $\int x e^x\,dx$ ?" />
        </div>
        <div>
          <label htmlFor="back" className={label}>Verso (réponse)</label>
          <textarea id="back" required rows={3} maxLength={4000} value={back} onChange={(e) => setBack(e.target.value)} className={`${input} py-2`} placeholder="$x e^x - e^x + C$ (par parties : $u = x$, $dv = e^x dx$)" />
        </div>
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
        {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        <button type="submit" className={buttonPrimary}>{editing ? "Enregistrer" : "Ajouter la carte"}</button>
        {editing && <button type="button" className={buttonSecondary} onClick={() => startEdit(null)}>Annuler</button>}
      </form>

      <ul className="space-y-3">
        {cards.map((c) => (
          <li key={c.id} className={card}>
            <div className="text-ink"><RichText text={c.front} /></div>
            <div className="mt-2 border-t border-line pt-2 text-muted"><RichText text={c.back} /></div>
            <div className="mt-3 flex gap-4 text-sm">
              <button type="button" className={link} onClick={() => startEdit(c)}>Modifier</button>
              <button type="button" className={`${link} text-muted`} onClick={() => remove(c)}>Supprimer</button>
            </div>
          </li>
        ))}
      </ul>

      {confirmDelete ? (
        <div className={`${card} space-y-3`}>
          <p>Supprimer le paquet « {deck.name} » et ses {cards.length} cartes ?</p>
          <button type="button" className={buttonSecondary} onClick={() => setConfirmDelete(false)} autoFocus>Garder le paquet</button>
          <button
            type="button"
            className={`${buttonSecondary} text-red-600 dark:text-red-400`}
            onClick={async () => {
              await store?.deleteDeck(deck.id);
              router.push(`/cours/${deck.courseId}`);
            }}
          >
            Supprimer
          </button>
        </div>
      ) : (
        <button type="button" className={`${link} text-sm text-muted`} onClick={() => setConfirmDelete(true)}>Supprimer ce paquet</button>
      )}
    </div>
  );
}
