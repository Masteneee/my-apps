// LaTeX -> HTML with KaTeX, split out of rich-text.ts in the speed pass
// (Dec 2026). KaTeX is about 75 KB of gzipped JavaScript, so the browser
// loads this file on its own, after the page shows (see components/useMath.ts).
// The server and the tests import it normally.

import katex from "katex";

/**
 * LaTeX -> HTML with KaTeX. Safe to put in the page because:
 * - trust: false  -> \href, \url, \includegraphics, \htmlClass... are refused
 * - KaTeX escapes every character it doesn't understand
 * - throwOnError: false -> a typo shows red LaTeX instead of crashing the card
 * - maxSize / maxExpand -> a huge or looping macro can't freeze the browser
 */
export function renderMath(tex: string, display: boolean): string {
  return katex.renderToString(tex, {
    displayMode: display,
    throwOnError: false,
    trust: false,
    strict: "ignore",
    maxSize: 20,
    maxExpand: 500,
    output: "htmlAndMathml", // MathML is what screen readers read aloud
  });
}
