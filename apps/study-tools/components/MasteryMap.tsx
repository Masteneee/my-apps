// The mastery map: one small square per card, like squares on graph paper,
// coloured by how well you know it (lib/study/mastery.ts decides).
// Colour is never the only clue: the legend names each colour, and each row
// has a text version for screen readers ("3 fragiles, 12 acquises...").

import { describeMastery, MASTERY_LABELS, MASTERY_ORDER, type DeckMastery, type Mastery } from "@/lib/study/mastery";

/** The look of each state. The classes live in globals.css (.sq-...). */
const SQUARE: Record<Mastery, string> = {
  nouvelle: "sq sq-nouvelle",
  fragile: "sq sq-fragile",
  "en-cours": "sq sq-en-cours",
  acquise: "sq sq-acquise",
};

/** More squares than this and the row says "+N" instead of drawing them all. */
const MAX_SQUARES = 120;

export function MasteryStrip({ mastery }: { mastery: DeckMastery }) {
  const shown = mastery.cards.slice(0, MAX_SQUARES);
  const hidden = mastery.cards.length - shown.length;
  return (
    <span className="mt-2 block">
      <span className="sr-only">{describeMastery(mastery.counts)}</span>
      <span className="flex flex-wrap items-center gap-[3px]" aria-hidden="true">
        {shown.map((c) => (
          <span key={c.id} className={SQUARE[c.state]} />
        ))}
        {hidden > 0 && <span className="ml-1 text-xs text-muted">+{hidden}</span>}
      </span>
    </span>
  );
}

export function MasteryLegend() {
  return (
    <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
      {MASTERY_ORDER.map((m) => (
        <li key={m} className="flex items-center gap-1">
          <span className={SQUARE[m]} aria-hidden="true" />
          {MASTERY_LABELS[m]}
        </li>
      ))}
    </ul>
  );
}
