// A small, friendly "nothing here yet" inside a card: a little drawing, one
// line, and the link that fills it. Used where a card has no habits or no
// friends yet, so a new person sees what to do instead of a grey sentence.

import Link from "next/link";
import { link } from "./ui";

type Props = {
  picture: "sprout" | "cups";
  children: React.ReactNode;
  action?: { href: string; label: string };
};

export function EmptyNote({ picture, children, action }: Props) {
  return (
    <div className="mt-3 flex items-center gap-4 rounded-xl bg-accent-soft/60 p-3">
      <svg viewBox="0 0 48 48" aria-hidden="true" className="size-12 shrink-0 text-accent">
        {picture === "sprout" ? (
          // A sprout in a pot: a habit that hasn't grown yet.
          <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 30h20l-3 12H17Z" />
            <path d="M24 30V18" />
            <path d="M24 22c-6 0-9-4-9-8 5 0 9 3 9 8ZM24 19c0-5 4-9 10-9 0 5-4 9-10 9Z" />
          </g>
        ) : (
          // Two cups side by side: a friend to share streaks with.
          <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 20h14v10a6 6 0 0 1-6 6h-2a6 6 0 0 1-6-6ZM20 23h2a3 3 0 0 1 0 6h-2" />
            <path d="M26 20h14v10a6 6 0 0 1-6 6h-2a6 6 0 0 1-6-6ZM40 23h2a3 3 0 0 1 0 6h-2" />
            <path d="M11 15c0-2 2-2 2-4M31 15c0-2 2-2 2-4" />
          </g>
        )}
      </svg>
      <div className="text-sm">
        <p className="text-ink">{children}</p>
        {action && (
          <Link href={action.href} className={`mt-1 inline-block ${link}`}>
            {action.label}
          </Link>
        )}
      </div>
    </div>
  );
}
