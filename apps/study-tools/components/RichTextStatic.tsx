// RichText for SERVER components (no "use client"): KaTeX runs on the server,
// so the browser gets finished HTML and none of KaTeX's JavaScript.
// Used by app/exercices/page.tsx. Client components use RichText.tsx instead.
import { renderMath } from "@/lib/study/math";
import { RichTextView } from "./RichTextView";

export function RichTextStatic({ text }: { text: string }) {
  return <RichTextView text={text} renderMath={renderMath} />;
}
