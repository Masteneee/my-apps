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
//   <button data-return-focus={mediaResultKey(media)} onClick={(e) => { focusBack.remember(e.currentTarget); open(); }}>
//   on Cancel: focusBack.toTrigger();          // back to that same button
//   on Save:   focusBack.toId("saved-message"); // somewhere that still exists
//
// remember() notes the button's KEY (the value of data-return-focus, a stable
// id like "movie:tmdb:550"). Review fix: it used to note the button's position
// among all such buttons, but the lists DO change while the form is open
// (picks reload, Explore shows fewer rows again, year filters re-filter), so
// "the 7th button" was often a different title's "Log it".
// If the same title is on the page twice (a pick row AND an Explore row), we
// also note which copy it was.

import { useCallback, useEffect, useMemo, useRef } from "react";

type Wanted = { kind: "trigger"; fallbackId?: string } | { kind: "id"; id: string };

/** All [data-return-focus] buttons with this key. CSS.escape: keys hold ":" and other characters CSS treats as special. */
function buttonsWithKey(key: string): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>(`[data-return-focus="${CSS.escape(key)}"]`));
}

export function useReturnFocus() {
  const remembered = useRef<{ key: string; copy: number } | null>(null);
  const wanted = useRef<Wanted | null>(null);

  // No dependency list: runs after every render, and only acts when a focus
  // move is waiting. Refs (not state) so asking for it doesn't redraw anything.
  useEffect(() => {
    const want = wanted.current;
    if (!want) return;
    wanted.current = null;
    let target: HTMLElement | null = null;
    if (want.kind === "trigger") {
      const mark = remembered.current;
      if (mark) {
        const same = buttonsWithKey(mark.key);
        target = same[mark.copy] ?? same[0] ?? null; // that copy, or any copy of that title
      }
      if (!target && want.fallbackId) target = document.getElementById(want.fallbackId);
    } else {
      target = document.getElementById(want.id);
    }
    // preventScroll: false on purpose, so the focused thing scrolls into view.
    target?.focus();
  });

  const remember = useCallback((element: Element) => {
    const key = element.getAttribute("data-return-focus");
    // No key (a bare data-return-focus): nothing stable to find it by, so the fallback is used.
    remembered.current = key ? { key, copy: buttonsWithKey(key).indexOf(element as HTMLElement) } : null;
  }, []);
  const toTrigger = useCallback((fallbackId?: string) => {
    wanted.current = { kind: "trigger", fallbackId };
  }, []);
  const toId = useCallback((id: string) => {
    wanted.current = { kind: "id", id };
  }, []);

  return useMemo(() => ({ remember, toTrigger, toId }), [remember, toTrigger, toId]);
}
