// The ring on each course card: how much of the course you've learned.
// Pure SVG, no library. A circle's outline is drawn with a dash as long as
// the share learned, and a gap for the rest (strokeDasharray).
// The words next to it ("12 / 40 acquises") say the same thing for screen
// readers and for anyone who doesn't read rings, so the SVG is aria-hidden.

import { describeProgress, learnedShare, type Progress } from "@/lib/study/progress";

const R = 15; // radius in SVG units; the drawing is 36 x 36
const AROUND = 2 * Math.PI * R; // the circle's length

export function ProgressRing({ progress }: { progress: Progress }) {
  const share = learnedShare(progress);
  return (
    <span className="flex items-center gap-2.5">
      <svg viewBox="0 0 36 36" className="size-9 shrink-0 -rotate-90" aria-hidden="true">
        {/* The track: the whole circle, faint. */}
        <circle cx="18" cy="18" r={R} fill="none" stroke="var(--line)" strokeWidth="4" />
        {/* The learned part, in highlighter yellow under a blue edge, like a
            word you've marked in your notes. Starts at the top (the -rotate-90). */}
        {share > 0 && (
          <circle
            cx="18"
            cy="18"
            r={R}
            fill="none"
            stroke="var(--accent)"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={`${share * AROUND} ${AROUND}`}
            className="ring-fill"
          />
        )}
      </svg>
      <span className="text-sm text-muted tabular-nums">{describeProgress(progress)}</span>
    </span>
  );
}
