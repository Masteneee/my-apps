"use client";
// "Écrire une note": after the flip, explain to yourself why you missed the
// card. Putting it in your own words is what makes it stick.
//
// The note is the "Rapide" version of the card's explanation, so there's
// nothing new in the database: it shows up under "Voir l'explication", and
// you can edit it on the deck's page too.

import { useState } from "react";
import type { Card, StudyStore } from "@/lib/study";
import { LIMITS } from "@/lib/study/validation";
import { buttonPrimary, buttonSecondary, input, label, tapLink } from "./ui";
import { focusSoon } from "./useAnnounce";

export function CardNote({ store, shown, open, setOpen, onSaved }: {
  store: StudyStore;
  shown: Card;
  /** Kept by the review page, which hides the grades while you write. */
  open: boolean;
  setOpen: (open: boolean) => void;
  onSaved: (card: Card) => void;
}) {
  const [text, setText] = useState(shown.explain.rapide);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function close() {
    setOpen(false);
    focusSoon("note-open");
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      // Read the card again first: if you changed it in another tab, only the
      // note is replaced, not the rest.
      const now = (await store.listCards(shown.deckId)).find((c) => c.id === shown.id);
      if (!now) throw new Error("Cette carte n'existe plus.");
      onSaved(await store.updateCard(now.id, { front: now.front, back: now.back, explain: { ...now.explain, rapide: text } }));
      close();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button
        id="note-open"
        type="button"
        className={`${tapLink} text-sm`}
        onClick={() => {
          setText(shown.explain.rapide);
          setOpen(true);
          focusSoon("note");
        }}
      >
        {shown.explain.rapide ? "Modifier ma note" : "Écrire une note"}
      </button>
    );
  }
  return (
    <form onSubmit={save} className="space-y-2">
      <label htmlFor="note" className={label}>Pourquoi c&apos;est ça, dans tes mots</label>
      <textarea id="note" rows={3} maxLength={LIMITS.cardSide} value={text} onChange={(e) => setText(e.target.value)} className={`${input} py-2`} />
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className={buttonSecondary} onClick={close}>Annuler</button>
        <button type="submit" disabled={busy} className={buttonPrimary}>Enregistrer</button>
      </div>
    </form>
  );
}
