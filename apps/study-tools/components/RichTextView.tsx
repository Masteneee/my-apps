// Draws card text from its tokens: Markdown pieces as normal React text, math
// with the `renderMath` it's given. See lib/study/rich-text.ts for why this is safe.
//
// Speed pass (Dec 2026): this used to be RichText.tsx and imported KaTeX
// itself. Now the caller passes `renderMath`, so the browser version
// (RichText.tsx) can load KaTeX later, and the server version
// (RichTextStatic.tsx) can use it right away without sending it to the browser.
import { tokenize } from "@/lib/study/rich-text";

type RenderMath = (tex: string, display: boolean) => string;

/** `renderMath` is null while KaTeX is still downloading: math shows as its LaTeX source until then. */
export function RichTextView({ text, renderMath }: { text: string; renderMath: RenderMath | null }) {
  const tokens = tokenize(text);
  // A ")", "." or " ?" right after short math is drawn WITH the math and may not
  // wrap, or it ends up alone on the next line. Long math must stay free to wrap.
  const tail = (i: number): string => {
    const [math, next] = [tokens[i], tokens[i + 1]];
    if (!renderMath || math?.kind !== "math" || math.display || math.tex.length > 30 || next?.kind !== "text") return "";
    return next.value.match(/^[ \u00a0]?[).,;:?!]+/)?.[0] ?? "";
  };
  return (
    <span className="break-words">
      {tokens.map((token, i) => {
        switch (token.kind) {
          case "text":
            return <span key={i}>{token.value.slice(tail(i - 1).length)}</span>;
          case "bold":
            return <strong key={i}>{token.value}</strong>;
          case "italic":
            return <em key={i}>{token.value}</em>;
          case "code":
            return <code key={i} className="rounded bg-accent-soft px-1 text-[0.9em]">{token.value}</code>;
          case "break":
            return <br key={i} />;
          case "math":
            // KaTeX not here yet (rare: it starts downloading as soon as the
            // page runs). Show the LaTeX as plain React text, which is safe.
            if (!renderMath) {
              return (
                <code key={i} className={token.display ? "my-2 block text-muted" : "text-muted"}>
                  {token.tex}
                </code>
              );
            }
            // The ONLY place we insert HTML: KaTeX's output, which escapes
            // everything and refuses links (trust: false).
            return token.display ? (
              <span key={i} className="my-2 block overflow-x-auto" dangerouslySetInnerHTML={{ __html: renderMath(token.tex, true) }} />
            ) : (
              <span key={i} className={tail(i) ? "whitespace-nowrap" : undefined}>
                <span dangerouslySetInnerHTML={{ __html: renderMath(token.tex, false) }} />
                {tail(i)}
              </span>
            );
        }
      })}
    </span>
  );
}
