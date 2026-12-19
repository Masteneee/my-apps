"use client";
// Says things out loud to screen readers ("Carte ajoutée", "Minuterie terminée")
// without moving the focus (accessibility pass 2, Dec 2026).
//
// Why a hook with a region that is ALWAYS on the page: a role="status" box that
// appears at the same moment as its text is often not read at all (the screen
// reader only watches boxes that already exist). So the box is drawn empty from
// the start, and announce() only changes its text.

import { useCallback, useState } from "react";
import { freshMessage } from "@/lib/a11y";

export function useAnnounce() {
  const [message, setMessage] = useState("");
  // freshMessage: the same sentence twice in a row is still read twice.
  const announce = useCallback((text: string) => setMessage((prev) => freshMessage(prev, text)), []);
  // sr-only: invisible on screen, the sentence is already shown elsewhere.
  const region = (
    <p role="status" className="sr-only">
      {message}
    </p>
  );
  return { announce, region };
}

/**
 * Moves the keyboard focus to an element (by id, or the element itself) just
 * after React has drawn the change. Used when the button you pressed
 * disappears (a confirm row closes, an item is deleted): without it the focus
 * falls to the top of the page and you lose your place.
 */
export function focusSoon(target: string | HTMLElement | null | undefined) {
  requestAnimationFrame(() => {
    const el = typeof target === "string" ? document.getElementById(target) : target;
    el?.focus();
  });
}
