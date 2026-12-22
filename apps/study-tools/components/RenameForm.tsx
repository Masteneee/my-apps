"use client";
// The small « Renommer » link under a course's or a deck's title. It opens a
// form right there; saving changes the name only, never the cards.
// Same focus rules as ConfirmRow: opening goes to the name box, Escape or
// « Annuler » closes it, and closing puts the focus back on the link.

import { useId, useState } from "react";
import { buttonPrimary, buttonSecondary, card, input, label, link } from "./ui";
import { focusSoon } from "./useAnnounce";

export function RenameForm(props: {
  /** Read by screen readers, e.g. "Renommer le cours". */
  title: string;
  name: string;
  /** Only courses have a code ("201-NYB-05"). Leave it out for a deck: no code box. */
  code?: string;
  /** Saves the new name. It throws an Error (in French) when that fails. */
  onSave: (name: string, code: string) => Promise<void>;
  /** Which box an error is about, or null when it's no box's fault (no network). */
  errorField: (message: string) => "name" | "code" | null;
}) {
  const [open, setOpen] = useState(false);
  // True once the form has been opened: the link then takes the focus back when
  // it reappears (autoFocus below), but not when the page first loads.
  const [wasOpen, setWasOpen] = useState(false);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const id = useId(); // makes the ids below unique on the page
  const errorOn = error ? props.errorField(error) : null;

  function start() {
    // Always start from the saved name, not from what an earlier « Annuler » left.
    setName(props.name);
    setCode(props.code ?? "");
    setError(null);
    setOpen(true);
    setWasOpen(true);
  }

  // Escape and « Annuler ». Not while saving: the change is already on its way,
  // so closing then would look like it was cancelled.
  function cancel() {
    if (!saving) setOpen(false);
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return; // a second press while the first one is still saving
    setError(null);
    setSaving(true);
    try {
      await props.onSave(name, code);
      setOpen(false);
    } catch (e) {
      const message = (e as Error).message;
      setError(message);
      const field = props.errorField(message);
      if (field) focusSoon(`${id}-${field}`);
    } finally {
      setSaving(false);
    }
  }

  if (!open) {
    return (
      <button type="button" autoFocus={wasOpen} aria-label={props.title} className={`${link} inline-flex min-h-11 items-center text-sm`} onClick={start}>
        Renommer
      </button>
    );
  }

  // The error is read with its box (see CoursesView, the "Ajouter un cours" form).
  const invalid = (field: "name" | "code") => ({
    "aria-invalid": errorOn === field ? true : undefined,
    "aria-describedby": errorOn === field ? `${id}-error` : undefined,
  });

  return (
    <form
      onSubmit={save}
      aria-label={props.title}
      className={`${card} mt-3 space-y-3`}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          cancel();
        }
      }}
    >
      <div>
        <label htmlFor={`${id}-name`} className={label}>Nom</label>
        <input id={`${id}-name`} required autoFocus maxLength={80} value={name} onChange={(e) => setName(e.target.value)} className={input} {...invalid("name")} />
      </div>
      {props.code !== undefined && (
        <div>
          <label htmlFor={`${id}-code`} className={label}>Code <span className="font-normal text-muted">(facultatif)</span></label>
          <input id={`${id}-code`} maxLength={20} value={code} onChange={(e) => setCode(e.target.value)} className={input} {...invalid("code")} />
        </div>
      )}
      {/* role="alert" only when no box is to blame: a focused box already reads this. */}
      {error && <p id={`${id}-error`} role={errorOn ? undefined : "alert"} className="text-sm text-danger">{error}</p>}
      <button type="submit" aria-disabled={saving} className={buttonPrimary}>Enregistrer</button>
      <button type="button" aria-disabled={saving} className={buttonSecondary} onClick={cancel}>Annuler</button>
    </form>
  );
}
