// Cards are written in a small Markdown + LaTeX:
//   **gras**, *italique*, `code`, line breaks, $x^2$ (math in a line) and
//   $$\int_0^1 x\,dx$$ (math on its own line). \$ writes a real dollar sign.
//
// SECURITY: we never turn card text into HTML ourselves. This file splits the
// text into pieces ("tokens"); components/RichText.tsx shows text pieces as
// plain React text (so "<script>" just shows those characters), and only the
// math pieces go through KaTeX (renderMath in ./math.ts), which escapes everything and, with
// trust: false, refuses links and other risky commands. See renderMath().

export type Token =
  | { kind: "text"; value: string }
  | { kind: "bold"; value: string }
  | { kind: "italic"; value: string }
  | { kind: "code"; value: string }
  | { kind: "break" }
  | { kind: "math"; tex: string; display: boolean };

const DOLLAR = "\u0000"; // a stand-in for "\$" while we look for real $ signs

/** Splits card text into tokens. Pure: easy to test (rich-text.test.ts). */
export function tokenize(source: string): Token[] {
  // Bug hunt 4: a real null character (invisible, it can come from a broken file)
  // was mistaken for our stand-in and shown as "$". It means nothing in a card: drop it.
  const text = source.replace(/\u0000/g, "").replace(/\\\$/g, DOLLAR);
  const tokens: Token[] = [];
  // $$...$$ first (so it isn't read as two empty $...$), then $...$.
  const mathPattern = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g;
  let last = 0;
  for (const match of text.matchAll(mathPattern)) {
    const start = match.index ?? 0;
    pushInline(tokens, text.slice(last, start));
    const display = match[1] !== undefined;
    tokens.push({ kind: "math", tex: (display ? match[1] : match[2]).trim().replaceAll(DOLLAR, "\\$"), display });
    last = start + match[0].length;
  }
  pushInline(tokens, text.slice(last));
  return tokens;
}

// The non-math parts: **bold**, *italic*, `code` and line breaks.
function pushInline(tokens: Token[], part: string) {
  if (!part) return;
  const inlinePattern = /\*\*(.+?)\*\*|\*(.+?)\*|`(.+?)`|\n/g;
  let last = 0;
  for (const match of part.matchAll(inlinePattern)) {
    const start = match.index ?? 0;
    pushText(tokens, part.slice(last, start));
    if (match[0] === "\n") tokens.push({ kind: "break" });
    else if (match[1] !== undefined) tokens.push({ kind: "bold", value: restore(match[1]) });
    else if (match[2] !== undefined) tokens.push({ kind: "italic", value: restore(match[2]) });
    else tokens.push({ kind: "code", value: restore(match[3]) });
    last = start + match[0].length;
  }
  pushText(tokens, part.slice(last));
}

function pushText(tokens: Token[], value: string) {
  if (value) tokens.push({ kind: "text", value: restore(value) });
}

const restore = (value: string) => value.replaceAll(DOLLAR, "$");

// renderMath() (LaTeX -> HTML with KaTeX) lives in ./math.ts. Speed pass (Dec 2026):
// KaTeX is big (about 75 KB gzipped), so this file no longer imports it. Pages
// that only need tokenize() don't download KaTeX at all.
