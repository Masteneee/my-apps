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
  try {
    return renderWithKatex(tex, display);
  } catch {
    // Bug hunt 4: throwOnError: false only covers LaTeX typos. Math nested very
    // deep (800 "x^{" in a row) makes KaTeX run out of stack, a different error
    // that crashed the whole page. Show the source in red instead, like a typo,
    // with every character escaped so no HTML from the card can run.
    return `<span class="katex-error" title="Formule trop complexe" style="color:#cc0000">${escapeHtml(tex)}</span>`;
  }
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function renderWithKatex(tex: string, display: boolean): string {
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
