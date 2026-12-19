"use client";
// Puts keyboard focus back where it belongs after a screen swaps one view for
// another (Accessibility pass 2, Dec 2026).
//
// The problem: "Log it" replaces the results with the log form. The button you
// pressed disappears, so the browser drops focus to the top of the page, and a
// keyboard or screen reader user has to Tab all the way back down.
//
// How to use it:
//   const focusBack = useReturnFocus();
//   <button data-return-focus onClick={(e) => { focusBack.remember(e.currentTarget); open(); }}>
//   on Cancel: focusBack.toTrigger();          // back to that same button
//   on Save:   focusBack.toId("saved-message"); // somewhere that still exists
//
// remember() notes the button's position among all [data-return-focus]
// buttons on the page. When the list comes back, the same position is the
// same button (the list didn't change while the form was open).

import { useCallback, useEffect, useMemo, useRef } from "react";

const SELECTOR = "[data-return-focus]";

type Wanted = { kind: "trigger"; fallbackId?: string } | { kind: "id"; id: string };

export function useReturnFocus() {
  const position = useRef(-1);
  const wanted = useRef<Wanted | null>(null);

  // No dependency list: runs after every render, and only acts when a focus
  // move is waiting. Refs (not state) so asking for it doesn't redraw anything.
  useEffect(() => {
    const want = wanted.current;
    if (!want) return;
    wanted.current = null;
    let target: HTMLElement | null = null;
    if (want.kind === "trigger") {
      target = document.querySelectorAll<HTMLElement>(SELECTOR)[position.current] ?? null;
      if (!target && want.fallbackId) target = document.getElementById(want.fallbackId);
    } else {
      target = document.getElementById(want.id);
    }
    // preventScroll: false on purpose, so the focused thing scrolls into view.
    target?.focus();
  });

  const remember = useCallback((element: Element) => {
    position.current = Array.from(document.querySelectorAll(SELECTOR)).indexOf(element);
  }, []);
  const toTrigger = useCallback((fallbackId?: string) => {
    wanted.current = { kind: "trigger", fallbackId };
  }, []);
  const toId = useCallback((id: string) => {
    wanted.current = { kind: "id", id };
  }, []);

  return useMemo(() => ({ remember, toTrigger, toId }), [remember, toTrigger, toId]);
}
