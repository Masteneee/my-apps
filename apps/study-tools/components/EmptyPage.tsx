// What a page shows when there's nothing in it yet: a small drawing, a title,
// and one sentence on what to do next. A blank page with "Aucun cours" says
// "nothing works"; this says "here's where to start".
//
// The drawings are inline SVG in the notebook style: graphite lines
// (currentColor), one stroke of highlighter (var(--mark)) and blue ink
// (var(--accent)). They follow dark mode by themselves, no image files.

type Picture = "notebook" | "cards" | "clock";

const pictures: Record<Picture, React.ReactNode> = {
  // An open notebook with the red margin and one highlighted line.
  notebook: (
    <>
      <rect x="10" y="8" width="60" height="48" rx="4" fill="var(--card)" stroke="currentColor" strokeWidth="2" />
      <path d="M40 8v48" stroke="currentColor" strokeWidth="2" />
      <path d="M17 8v48" stroke="var(--margin)" strokeWidth="1.5" />
      <path d="M22 22h12M22 30h10M46 22h16M46 30h12M46 38h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity=".35" />
      <path d="M44 30h16" stroke="var(--mark)" strokeWidth="6" strokeLinecap="round" />
      <path d="M46 30h12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity=".35" />
    </>
  ),
  // Two flashcards, one tilted behind the other, with a blue question mark.
  cards: (
    <>
      <rect x="22" y="10" width="40" height="28" rx="4" fill="var(--card)" stroke="currentColor" strokeWidth="2" opacity=".45" transform="rotate(-8 42 24)" />
      <rect x="16" y="22" width="44" height="30" rx="4" fill="var(--card)" stroke="currentColor" strokeWidth="2" />
      <path d="M33 32a5 5 0 1 1 7 4.6c-1.3.6-2 1.4-2 2.8" fill="none" stroke="var(--accent)" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="38" cy="45" r="1.6" fill="var(--accent)" />
    </>
  ),
  // A kitchen-style timer: the focus page with no session yet.
  clock: (
    <>
      <circle cx="40" cy="34" r="20" fill="var(--card)" stroke="currentColor" strokeWidth="2" />
      <path d="M40 34V22M40 34l8 5" stroke="var(--accent)" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M36 10h8" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M22 58h36" stroke="var(--mark)" strokeWidth="5" strokeLinecap="round" />
    </>
  ),
};

export function EmptyPage({
  picture,
  title,
  children,
  className = "",
}: {
  picture: Picture;
  title: string;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex flex-col items-center px-4 py-6 text-center ${className}`}>
      <svg viewBox="0 0 80 64" className="h-16 w-20 text-muted" aria-hidden="true">
        {pictures[picture]}
      </svg>
      <p className="mt-3 font-display text-lg font-semibold">{title}</p>
      {children && <p className="mt-1 max-w-sm text-sm text-muted">{children}</p>}
    </div>
  );
}
