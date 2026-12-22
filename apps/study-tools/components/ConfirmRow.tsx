"use client";
// "Supprimer ce paquet ?" asked inside the page, with the safe choice first.
// Accessibility pass 2 (Dec 2026): it used to lose the keyboard focus when it
// closed. Now:
// - opening it puts the focus on the safe button (autoFocus);
// - Escape closes it, like a dialog;
// - closing it ("Garder") puts the focus back on the link that opened it.

import { useId, useState } from "react";
import { buttonSecondary, card, tapLink } from "./ui";
import { focusSoon } from "./useAnnounce";

export function ConfirmRow(props: {
  /** The small link that opens the question, e.g. "Supprimer ce cours". */
  openLabel: string;
  question: React.ReactNode;
  keepLabel: string;
  onConfirm: () => void | Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  // An id, not a ref: while the question is open the link isn't on the page,
  // so a ref would be empty at the moment we want to focus it again.
  const openerId = useId();
  const questionId = useId();

  function close() {
    setOpen(false);
    focusSoon(openerId);
  }

  if (!open) {
    return (
      <button id={openerId} type="button" className={`${tapLink} text-sm text-muted`} onClick={() => setOpen(true)}>
        {props.openLabel}
      </button>
    );
  }
  return (
    // role="group" + aria-labelledby: the question is read when the focus lands on "Garder".
    <div
      className={`${card} space-y-3`}
      role="group"
      aria-labelledby={questionId}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          close();
        }
      }}
    >
      <p id={questionId}>{props.question}</p>
      <button type="button" className={buttonSecondary} onClick={close} autoFocus>{props.keepLabel}</button>
      <button type="button" className={`${buttonSecondary} text-danger`} onClick={() => void props.onConfirm()}>Supprimer</button>
    </div>
  );
}
