"use client";
// The explanation of one of YOUR cards, shown after the flip.
// Same rules as the practice solutions (lib/practice/levels.ts):
// - the labels describe the explanation, never the reader;
// - "Je n'ai pas compris" opens the next, more detailed version you wrote,
//   with no comment and no penalty (your SM-2 grade is not touched);
// - the last choice is remembered per course, only in this browser, and
//   nothing counts how often someone asks for more detail.
// Only the versions you actually wrote are offered.

import { useEffect, useRef, useState } from "react";
import type { Level } from "@/lib/practice";
import { availableLevels, cleanLevel, DEFAULT_LEVEL, LEVEL_LABELS, levelKey, moreDetailIn, pickLevel } from "@/lib/practice/levels";
import type { Explanations } from "@/lib/study/types";
import { RichText } from "./RichText";
import { buttonSecondary } from "./ui";
import { focusSoon } from "./useAnnounce";

export function CardExplanation({ explain, courseId }: { explain: Explanations; courseId: string }) {
  const available = availableLevels(explain);
  const key = levelKey(`course:${courseId}`);
  // Read once, when the explanation opens. It only opens on a click, so the
  // server never renders this part and `window` always exists here.
  const [level, setLevel] = useState<Level | null>(() => {
    let saved: Level = DEFAULT_LEVEL;
    try {
      saved = cleanLevel(window.localStorage.getItem(key));
    } catch {
      // storage blocked: the default is fine
    }
    return pickLevel(saved, available);
  });

  // Accessibility pass 2: the explanation takes the focus when it opens
  // ("Voir l'explication" disappears), and again after "Je n'ai pas compris"
  // swaps the text, so a screen reader reads the new version. (Not after a
  // click on a version button: there the focus stays on the button.)
  const textRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    textRef.current?.focus();
  }, []);

  if (!level) return null; // no explanation written for this card

  function choose(next: Level) {
    setLevel(next);
    try {
      window.localStorage.setItem(key, next);
    } catch {
      // not saved, still works for this card
    }
  }

  const more = moreDetailIn(level, available);
  return (
    <section className="space-y-3 border-t border-line pt-4 text-base" aria-label="Explication">
      {available.length > 1 && (
        <div className="flex gap-1 rounded-xl border border-line p-1" role="group" aria-label="Version de l'explication">
          {available.map((l) => (
            <button
              key={l}
              type="button"
              aria-pressed={l === level}
              onClick={() => choose(l)}
              className={`min-h-10 flex-1 rounded-lg px-2 text-sm font-medium ${l === level ? "bg-accent text-accent-ink" : "text-ink hover:bg-accent-soft"}`}
            >
              {LEVEL_LABELS[l]}
            </button>
          ))}
        </div>
      )}
      <div ref={textRef} tabIndex={-1} className="leading-relaxed"><RichText text={explain[level]} /></div>
      {more && (
        <button
          type="button"
          className={buttonSecondary}
          onClick={() => {
            choose(more);
            focusSoon(textRef.current);
          }}
        >
          Je n&apos;ai pas compris
        </button>
      )}
    </section>
  );
}
