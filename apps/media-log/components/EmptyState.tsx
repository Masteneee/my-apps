// What a page shows when there's nothing on it yet (no logs, no lists...).
// An empty page is often the FIRST thing a new person sees, so instead of a
// grey "Nothing yet." it gets a small drawing, a title, one line on what
// will appear here, and the button that fills it.
//
// The drawings are simple SVG lines in the theme's colours (currentColor =
// the text colour of the parent), with one touch of velvet red each.

import Link from "next/link";

export type EmptyPicture = "shelf" | "ticket" | "seats" | "reel";

type Props = {
  picture: EmptyPicture;
  title: string;
  /** One or two short sentences under the title. */
  children?: React.ReactNode;
  /** The button that fills this page, like { href: "/search", label: "Find a title" }. */
  action?: { href: string; label: string };
  className?: string;
};

export function EmptyState({ picture, title, children, action, className = "mt-10" }: Props) {
  return (
    <section className={`${className} rounded-lg border border-dashed border-line-strong px-6 py-10 text-center`}>
      <div className="mx-auto w-28 text-faint" aria-hidden="true">
        {PICTURES[picture]}
      </div>
      <h2 className="mt-4 text-2xl">{title}</h2>
      {children && <div className="mx-auto mt-2 max-w-sm text-muted">{children}</div>}
      {action && (
        <Link
          href={action.href}
          className="mt-5 inline-block rounded-md bg-accent px-4 py-2 font-medium text-accent-ink hover:bg-accent-hover"
        >
          {action.label}
        </Link>
      )}
    </section>
  );
}

// Shared line style: 2px, rounded ends, no fill.
const line = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const red = { fill: "none", stroke: "var(--accent)", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

const PICTURES: Record<EmptyPicture, React.ReactNode> = {
  // Three empty poster frames on a shelf; the middle one waits with a "+".
  shelf: (
    <svg viewBox="0 0 120 80">
      <rect x="10" y="14" width="28" height="42" rx="3" {...line} strokeDasharray="4 4" />
      <rect x="46" y="10" width="28" height="46" rx="3" {...red} />
      <path d="M60 27v12M54 33h12" {...red} />
      <rect x="82" y="14" width="28" height="42" rx="3" {...line} strokeDasharray="4 4" />
      <path d="M4 62h112M10 62v8M110 62v8" {...line} />
    </svg>
  ),
  // A ticket stub with its notches and tear line: the diary's entries.
  ticket: (
    <svg viewBox="0 0 120 80">
      <path
        d="M14 18h92v14a8 8 0 0 0 0 16v14H14V48a8 8 0 0 0 0-16Z"
        {...line}
        transform="rotate(-6 60 40)"
      />
      <path d="M84 20v40" {...red} strokeDasharray="3 4" transform="rotate(-6 60 40)" />
      <path d="M28 34h40M28 44h26" {...line} transform="rotate(-6 60 40)" />
    </svg>
  ),
  // A row of cinema seats, all empty but one folded down in red.
  seats: (
    <svg viewBox="0 0 120 80">
      {[8, 36, 64].map((x) => (
        <g key={x}>
          <path d={`M${x + 3} 52V30a6 6 0 0 1 6-6h10a6 6 0 0 1 6 6v22`} {...line} />
          <path d={`M${x} 52h28M${x + 4} 52v10M${x + 24} 52v10`} {...line} />
        </g>
      ))}
      <path d="M95 52V30a6 6 0 0 1 6-6h10a6 6 0 0 1 6 6v22" {...red} />
      <path d="M92 52h28M96 52v10M116 52v10" {...red} />
    </svg>
  ),
  // A film reel, not turning yet.
  reel: (
    <svg viewBox="0 0 120 80">
      <circle cx="50" cy="40" r="28" {...line} />
      <circle cx="50" cy="40" r="5" {...red} />
      {[0, 72, 144, 216, 288].map((angle) => {
        const r = (angle * Math.PI) / 180;
        return <circle key={angle} cx={50 + 16 * Math.cos(r)} cy={40 + 16 * Math.sin(r)} r="6" {...line} />;
      })}
      <path d="M78 40h34M88 36v8M100 36v8" {...line} />
    </svg>
  ),
};
