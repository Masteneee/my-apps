// Shows card text: Markdown pieces as normal React text, math with KaTeX.
// See lib/study/rich-text.ts for why this is safe.
import { renderMath, tokenize } from "@/lib/study/rich-text";

export function RichText({ text }: { text: string }) {
  return (
    <span className="break-words">
      {tokenize(text).map((token, i) => {
        switch (token.kind) {
          case "text":
            return <span key={i}>{token.value}</span>;
          case "bold":
            return <strong key={i}>{token.value}</strong>;
          case "italic":
            return <em key={i}>{token.value}</em>;
          case "code":
            return <code key={i} className="rounded bg-accent-soft px-1 text-[0.9em]">{token.value}</code>;
          case "break":
            return <br key={i} />;
          case "math":
            // The ONLY place we insert HTML: KaTeX's output, which escapes
            // everything and refuses links (trust: false).
            return token.display ? (
              <span key={i} className="my-2 block overflow-x-auto" dangerouslySetInnerHTML={{ __html: renderMath(token.tex, true) }} />
            ) : (
              <span key={i} dangerouslySetInnerHTML={{ __html: renderMath(token.tex, false) }} />
            );
        }
      })}
    </span>
  );
}
