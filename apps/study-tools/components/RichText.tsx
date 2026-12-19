"use client";
// Shows card text in the browser: Markdown pieces as normal React text, math
// with KaTeX. See lib/study/rich-text.ts for why this is safe.
//
// Speed pass (Dec 2026): KaTeX is no longer part of the page's first download.
// useMath() fetches it in the background (see components/useMath.ts).
import { RichTextView } from "./RichTextView";
import { useMath } from "./useMath";

export function RichText({ text }: { text: string }) {
  return <RichTextView text={text} renderMath={useMath()} />;
}
